import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { serializeBlogPost } from "@/lib/blog";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  try {
    const { slug } = await params;
    const post = await prisma.blogPost.findFirst({
      where: { slug: decodeURIComponent(slug), status: "published" },
    });
    if (!post) {
      return NextResponse.json({ success: false, message: "Blog post not found" }, { status: 404 });
    }
    return NextResponse.json({ success: true, data: serializeBlogPost(post) });
  } catch (error) {
    return NextResponse.json(
      { success: false, message: error instanceof Error ? error.message : "Failed to fetch blog post" },
      { status: 500 },
    );
  }
}
