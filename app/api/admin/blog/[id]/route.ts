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

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    await requireAdminPermission("blog");
    const { id } = await params;
    if (!/^\d+$/.test(id)) {
      return NextResponse.json({ success: false, message: "Invalid blog post id" }, { status: 400 });
    }
    const post = await prisma.blogPost.findUnique({
      where: { blogPostId: BigInt(id) },
    });
    if (!post) {
      return NextResponse.json({ success: false, message: "Blog post not found" }, { status: 404 });
    }
    return NextResponse.json({ success: true, data: serializeBlogPost(post) });
  } catch (error) {
    return NextResponse.json(
      { success: false, message: error instanceof Error ? error.message : "Failed to load blog post" },
      { status: errorStatus(error) },
    );
  }
}

export async function PUT(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    await requireAdminPermission("blog");
    const { id } = await params;
    if (!/^\d+$/.test(id)) {
      return NextResponse.json({ success: false, message: "Invalid blog post id" }, { status: 400 });
    }
    const blogPostId = BigInt(id);
    const existing = await prisma.blogPost.findUnique({ where: { blogPostId } });
    if (!existing) {
      return NextResponse.json({ success: false, message: "Blog post not found" }, { status: 404 });
    }

    const body = (await req.json()) as Record<string, unknown>;
    const parsed = validateBlogPayload(body);
    const slug = await ensureUniqueBlogSlug(parsed.rawSlug, blogPostId);

    const updated = await prisma.blogPost.update({
      where: { blogPostId },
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
        publishedAt: parsed.publishedAt ?? existing.publishedAt,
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
      },
    });

    return NextResponse.json({
      success: true,
      message: parsed.status === "published" ? "Blog post published" : "Blog post updated",
      data: serializeBlogPost(updated),
    });
  } catch (error) {
    return NextResponse.json(
      { success: false, message: error instanceof Error ? error.message : "Failed to update blog post" },
      { status: errorStatus(error) },
    );
  }
}

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    await requireAdminPermission("blog");
    const { id } = await params;
    if (!/^\d+$/.test(id)) {
      return NextResponse.json({ success: false, message: "Invalid blog post id" }, { status: 400 });
    }
    const blogPostId = BigInt(id);
    const existing = await prisma.blogPost.findUnique({ where: { blogPostId } });
    if (!existing) {
      return NextResponse.json({ success: false, message: "Blog post not found" }, { status: 404 });
    }

    const body = (await req.json()) as Record<string, unknown>;
    const status = String(body.status || "").toLowerCase();
    if (!BLOG_STATUSES.has(status)) {
      return NextResponse.json({ success: false, message: "Invalid status" }, { status: 400 });
    }

    const updated = await prisma.blogPost.update({
      where: { blogPostId },
      data: {
        status,
        publishedAt: status === "published" ? existing.publishedAt || new Date() : existing.publishedAt,
      },
    });

    return NextResponse.json({
      success: true,
      message: `Blog post moved to ${status}`,
      data: serializeBlogPost(updated),
    });
  } catch (error) {
    return NextResponse.json(
      { success: false, message: error instanceof Error ? error.message : "Failed to update status" },
      { status: errorStatus(error) },
    );
  }
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    await requireAdminPermission("blog");
    const { id } = await params;
    if (!/^\d+$/.test(id)) {
      return NextResponse.json({ success: false, message: "Invalid blog post id" }, { status: 400 });
    }
    await prisma.blogPost.delete({ where: { blogPostId: BigInt(id) } });
    return NextResponse.json({ success: true, message: "Blog post deleted" });
  } catch (error) {
    return NextResponse.json(
      { success: false, message: error instanceof Error ? error.message : "Failed to delete blog post" },
      { status: errorStatus(error) },
    );
  }
}
