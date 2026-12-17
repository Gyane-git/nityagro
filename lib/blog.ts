import { sanitizeRichOrPlainInput } from "@/lib/htmlSanitizer";
import { cleanSeoText, cleanSeoUrl, parseSchemaJson, slugify } from "@/lib/seoHelpers";
import { prisma } from "@/lib/prisma";

export const BLOG_STATUSES = new Set(["draft", "published", "archived"]);

export function serializeBlogPost(post: {
  blogPostId: bigint;
  title: string;
  slug: string;
  excerpt: string | null;
  content: string;
  coverImage: string | null;
  coverImageAlt: string | null;
  category: string | null;
  tags: string | null;
  authorName: string | null;
  status: string;
  publishedAt: Date | null;
  seoTitle: string | null;
  seoDescription: string | null;
  focusKeyword: string | null;
  canonicalUrl: string | null;
  openGraphTitle: string | null;
  openGraphDescription: string | null;
  openGraphImage: string | null;
  noIndex: boolean;
  noFollow: boolean;
  schemaJson: string | null;
  userId: bigint | null;
  createdAt: Date;
  updatedAt: Date;
}) {
  return {
    id: post.blogPostId.toString(),
    blogPostId: post.blogPostId.toString(),
    title: post.title,
    slug: post.slug,
    excerpt: post.excerpt || "",
    content: post.content,
    coverImage: post.coverImage || "",
    coverImageAlt: post.coverImageAlt || "",
    category: post.category || "",
    tags: post.tags || "",
    authorName: post.authorName || "",
    status: post.status,
    publishedAt: post.publishedAt ? post.publishedAt.toISOString() : null,
    seoTitle: post.seoTitle || "",
    seoDescription: post.seoDescription || "",
    focusKeyword: post.focusKeyword || "",
    canonicalUrl: post.canonicalUrl || "",
    openGraphTitle: post.openGraphTitle || "",
    openGraphDescription: post.openGraphDescription || "",
    openGraphImage: post.openGraphImage || "",
    noIndex: Boolean(post.noIndex),
    noFollow: Boolean(post.noFollow),
    schemaJson: post.schemaJson || "",
    userId: post.userId ? post.userId.toString() : null,
    createdAt: post.createdAt.toISOString(),
    updatedAt: post.updatedAt.toISOString(),
  };
}

export async function ensureUniqueBlogSlug(rawSlug: string, excludeId?: bigint) {
  const base = slugify(rawSlug) || `post-${Date.now()}`;
  let candidate = base;
  let counter = 1;

  while (true) {
    const existing = await prisma.blogPost.findUnique({
      where: { slug: candidate },
      select: { blogPostId: true },
    });
    if (!existing || (excludeId !== undefined && existing.blogPostId === excludeId)) {
      return candidate;
    }
    counter += 1;
    candidate = `${base.slice(0, 175)}-${counter}`;
  }
}

export function validateBlogPayload(body: Record<string, unknown>) {
  const title = String(body.title ?? "").trim();
  if (title.length < 3) {
    throw new Error("Blog title must be at least 3 characters.");
  }
  if (title.length > 255) {
    throw new Error("Blog title must be 255 characters or fewer.");
  }

  const content = sanitizeRichOrPlainInput(String(body.content ?? "")) || "";
  if (content.trim().length < 5) {
    throw new Error("Blog content is required.");
  }

  const status = String(body.status || "draft").toLowerCase();
  if (!BLOG_STATUSES.has(status)) {
    throw new Error("Status must be draft, published, or archived.");
  }

  const publishedAtRaw = String(body.publishedAt ?? "").trim();
  let publishedAt: Date | null = null;
  if (publishedAtRaw) {
    const parsed = new Date(publishedAtRaw);
    if (Number.isNaN(parsed.getTime())) {
      throw new Error("Invalid published date.");
    }
    publishedAt = parsed;
  } else if (status === "published") {
    publishedAt = new Date();
  }

  return {
    title,
    rawSlug: String(body.slug ?? "").trim() || title,
    excerpt: cleanSeoText(body.excerpt, 2000),
    content,
    coverImage: cleanSeoUrl(body.coverImage, true),
    coverImageAlt: cleanSeoText(body.coverImageAlt, 500),
    category: cleanSeoText(body.category, 120),
    tags: cleanSeoText(body.tags, 1000),
    authorName: cleanSeoText(body.authorName, 150),
    status,
    publishedAt,
    seoTitle: cleanSeoText(body.seoTitle, 255),
    seoDescription: cleanSeoText(body.seoDescription, 2000),
    focusKeyword: cleanSeoText(body.focusKeyword, 255),
    canonicalUrl: cleanSeoUrl(body.canonicalUrl, true),
    openGraphTitle: cleanSeoText(body.openGraphTitle, 255),
    openGraphDescription: cleanSeoText(body.openGraphDescription, 2000),
    openGraphImage: cleanSeoUrl(body.openGraphImage, true),
    noIndex: Boolean(body.noIndex),
    noFollow: Boolean(body.noFollow),
    schemaJson: parseSchemaJson(body.schemaJson),
  };
}
