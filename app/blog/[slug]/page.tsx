import Link from "next/link";
import { notFound } from "next/navigation";
import { unstable_noStore as noStore } from "next/cache";
import { prisma } from "@/lib/prisma";
import RichTextContent from "@/components/RichTextContent";
import JsonLd from "@/components/seo/JsonLd";
import { buildArticleJsonLd, buildBreadcrumbJsonLd } from "@/lib/seoHelpers";

export const dynamic = "force-dynamic";
export const revalidate = 0;

function formatDate(date: Date | null) {
  if (!date) return "";
  return new Intl.DateTimeFormat("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  }).format(date);
}

export default async function BlogDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  noStore();
  const { slug } = await params;
  const decodedSlug = decodeURIComponent(slug);

  const post = await prisma.blogPost.findFirst({
    where: { slug: decodedSlug, status: "published" },
  });

  if (!post) {
    notFound();
  }

  const relatedPosts = await prisma.blogPost.findMany({
    where: {
      status: "published",
      blogPostId: { not: post.blogPostId },
      ...(post.category ? { category: post.category } : {}),
    },
    orderBy: [{ publishedAt: "desc" }, { createdAt: "desc" }],
    take: 3,
    select: {
      blogPostId: true,
      title: true,
      slug: true,
      coverImage: true,
      coverImageAlt: true,
      publishedAt: true,
      createdAt: true,
    },
  });

  const tags = String(post.tags || "")
    .split(",")
    .map((t) => t.trim())
    .filter(Boolean);

  let articleSchema: Record<string, unknown> = buildArticleJsonLd({
    title: post.title,
    description: post.seoDescription || post.excerpt || post.content,
    url: `/blog/${post.slug}`,
    image: post.openGraphImage || post.coverImage,
    publishedAt: post.publishedAt || post.createdAt,
    updatedAt: post.updatedAt,
    authorName: post.authorName,
  });

  if (post.schemaJson) {
    try {
      const parsed = JSON.parse(post.schemaJson);
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        articleSchema = parsed as Record<string, unknown>;
      }
    } catch {
      // fall back to auto-generated BlogPosting schema
    }
  }

  const breadcrumbSchema = buildBreadcrumbJsonLd([
    { name: "Home", url: "/" },
    { name: "Blog", url: "/blog" },
    { name: post.title, url: `/blog/${post.slug}` },
  ]);

  const publishedDate = formatDate(post.publishedAt || post.createdAt);

  return (
    <main className="min-h-screen bg-white">
      <JsonLd data={[articleSchema, breadcrumbSchema]} />

      <article className="max-w-4xl mx-auto px-4 sm:px-6 py-8 md:py-12">
        <nav className="flex flex-wrap items-center gap-1.5 text-xs text-gray-500 mb-6">
          <Link href="/" className="hover:text-[#00462C]">
            Home
          </Link>
          <span>›</span>
          <Link href="/blog" className="hover:text-[#00462C]">
            Blog
          </Link>
          <span>›</span>
          <span className="font-semibold text-gray-800 line-clamp-1">{post.title}</span>
        </nav>

        <header className="space-y-4">
          {post.category ? (
            <Link
              href={`/blog?category=${encodeURIComponent(post.category)}`}
              className="inline-block rounded-full bg-[#E8F5EE] px-3 py-1 text-xs font-semibold text-[#00462C]"
            >
              {post.category}
            </Link>
          ) : null}

          <h1
            className="text-2xl sm:text-4xl font-bold text-[#00462C] leading-tight"
            style={{ fontFamily: "'Georgia', serif" }}
          >
            {post.title}
          </h1>

          <div className="flex flex-wrap items-center gap-3 text-xs sm:text-sm text-gray-500">
            <span>By {post.authorName || "Nityagro Editorial Team"}</span>
            {publishedDate ? (
              <>
                <span>•</span>
                <time dateTime={(post.publishedAt || post.createdAt).toISOString()}>
                  {publishedDate}
                </time>
              </>
            ) : null}
          </div>

          {post.excerpt ? (
            <p className="text-base text-gray-600 leading-relaxed border-l-4 border-[#D4A853] pl-4 py-1">
              {post.excerpt}
            </p>
          ) : null}
        </header>

        {post.coverImage ? (
          <div className="my-8 overflow-hidden rounded-2xl border border-gray-200 bg-gray-50">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={post.coverImage}
              alt={post.coverImageAlt || post.title}
              className="w-full max-h-[480px] object-cover"
            />
          </div>
        ) : null}

        <div className="mt-8">
          <RichTextContent
            content={post.content}
            className="text-base text-gray-800 leading-7"
          />
        </div>

        {tags.length > 0 ? (
          <div className="mt-10 pt-6 border-t border-gray-200 flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold uppercase tracking-wide text-gray-500 mr-1">
              Tags:
            </span>
            {tags.map((tag) => (
              <Link
                key={tag}
                href={`/blog?q=${encodeURIComponent(tag)}`}
                className="rounded-full bg-gray-100 px-3 py-1 text-xs font-medium text-gray-700 hover:bg-[#E8F5EE] hover:text-[#00462C]"
              >
                #{tag}
              </Link>
            ))}
          </div>
        ) : null}

        {relatedPosts.length > 0 ? (
          <section className="mt-14 pt-10 border-t border-gray-200">
            <h2 className="text-xl font-bold text-[#00462C] mb-5">Related Articles</h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
              {relatedPosts.map((rel) => (
                <Link
                  key={rel.blogPostId.toString()}
                  href={`/blog/${rel.slug}`}
                  className="group rounded-xl border border-gray-200 overflow-hidden bg-white hover:shadow-md transition-shadow"
                >
                  {rel.coverImage ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={rel.coverImage}
                      alt={rel.coverImageAlt || rel.title}
                      className="w-full h-36 object-cover"
                    />
                  ) : (
                    <div className="w-full h-36 bg-[#F3EFE4]" />
                  )}
                  <div className="p-4">
                    <h3 className="text-sm font-semibold text-gray-900 group-hover:text-[#00462C] line-clamp-2">
                      {rel.title}
                    </h3>
                    <p className="text-xs text-gray-400 mt-2">
                      {formatDate(rel.publishedAt || rel.createdAt)}
                    </p>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        ) : null}
      </article>
    </main>
  );
}
