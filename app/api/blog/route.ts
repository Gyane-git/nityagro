import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { serializeBlogPost } from "@/lib/blog";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const category = String(searchParams.get("category") || "").trim();
    const search = String(searchParams.get("search") || "").trim();
    const limit = Math.min(50, Math.max(0, Number(searchParams.get("limit") || 0)));

    const where: Record<string, unknown> = {
      status: "published",
    };
    if (category && category !== "all") {
      where.category = category;
    }
    if (search) {
      where.OR = [
        { title: { contains: search } },
        { excerpt: { contains: search } },
        { tags: { contains: search } },
      ];
    }

    const posts = await prisma.blogPost.findMany({
      where,
      orderBy: [{ publishedAt: "desc" }, { createdAt: "desc" }],
      ...(limit > 0 ? { take: limit } : {}),
    });

    return NextResponse.json({
      success: true,
      data: posts.map(serializeBlogPost),
    });
  } catch (error) {
    return NextResponse.json(
      { success: false, message: error instanceof Error ? error.message : "Failed to fetch blog posts" },
      { status: 500 },
    );
  }
}
