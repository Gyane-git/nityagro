import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdminPermission } from "@/lib/auth";
import {
  BLOG_STATUSES,
  ensureUniqueBlogSlug,
  serializeBlogPost,
  validateBlogPayload,
} from "@/lib/blog";

function errorStatus(error: unknown) {
  const message = error instanceof Error ? error.message : "";
  if (message === "UNAUTHORIZED") return 401;
  if (message === "FORBIDDEN") return 403;
  return 400;
}

export async function GET(req: Request) {
  try {
    await requireAdminPermission("blog");
    const { searchParams } = new URL(req.url);
    const status = String(searchParams.get("status") || "all").toLowerCase();
    const search = String(searchParams.get("search") || "").trim();

    const where: Record<string, unknown> = {};
    if (status !== "all" && BLOG_STATUSES.has(status)) {
      where.status = status;
    }
    if (search) {
      where.OR = [
        { title: { contains: search } },
        { slug: { contains: search } },
        { category: { contains: search } },
        { tags: { contains: search } },
      ];
    }

    const posts = await prisma.blogPost.findMany({
      where,
      orderBy: [{ updatedAt: "desc" }],
    });

    return NextResponse.json({
      success: true,
      data: posts.map(serializeBlogPost),
    });
  } catch (error) {
    return NextResponse.json(
      { success: false, message: error instanceof Error ? error.message : "Failed to load blog posts" },
      { status: errorStatus(error) },
    );
  }
}

export async function POST(req: Request) {
  try {
    const admin = await requireAdminPermission("blog");
    const body = (await req.json()) as Record<string, unknown>;
    const parsed = validateBlogPayload(body);
    const slug = await ensureUniqueBlogSlug(parsed.rawSlug);

    const created = await prisma.blogPost.create({
      data: {
        title: parsed.title,
        slug,
        excerpt: parsed.excerpt,
        content: parsed.content,
        coverImage: parsed.coverImage,
        coverImageAlt: parsed.coverImageAlt,
        category: parsed.category,
        tags: parsed.tags,
        authorName: parsed.authorName,
        status: parsed.status,
        publishedAt: parsed.publishedAt,
        seoTitle: parsed.seoTitle,
        seoDescription: parsed.seoDescription,
        focusKeyword: parsed.focusKeyword,
        canonicalUrl: parsed.canonicalUrl,
        openGraphTitle: parsed.openGraphTitle,
        openGraphDescription: parsed.openGraphDescription,
        openGraphImage: parsed.openGraphImage,
        noIndex: parsed.noIndex,
        noFollow: parsed.noFollow,
        schemaJson: parsed.schemaJson,
        userId: BigInt(admin.sub),
      },
    });

    return NextResponse.json(
      {
        success: true,
        message: parsed.status === "published" ? "Blog post published" : "Blog post created",
        data: serializeBlogPost(created),
      },
      { status: 201 },
    );
  } catch (error) {
    return NextResponse.json(
      { success: false, message: error instanceof Error ? error.message : "Failed to create blog post" },
      { status: errorStatus(error) },
    );
  }
}
