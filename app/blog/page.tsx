import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { unstable_noStore as noStore } from "next/cache";
import RichTextContent from "@/components/RichTextContent";
import JsonLd from "@/components/seo/JsonLd";
import { stripHtmlToText } from "@/lib/htmlSanitizer";
import { buildBreadcrumbJsonLd, buildCollectionPageJsonLd } from "@/lib/seoHelpers";

export const dynamic = "force-dynamic";
export const revalidate = 0;

function formatDate(date: Date | null) {
  if (!date) return "";
  return new Intl.DateTimeFormat("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  }).format(date);
}

export default async function BlogIndexPage({
  searchParams,
}: {
  searchParams: Promise<{ category?: string; q?: string }>;
}) {
  noStore();
  const resolved = await searchParams;
  const activeCategory = String(resolved?.category || "").trim();
  const query = String(resolved?.q || "").trim();

  const allPublished = await prisma.blogPost.findMany({
    where: { status: "published" },
    orderBy: [{ publishedAt: "desc" }, { createdAt: "desc" }],
    select: {
      blogPostId: true,
      title: true,
      slug: true,
      excerpt: true,
      content: true,
      coverImage: true,
      coverImageAlt: true,
      category: true,
      tags: true,
      authorName: true,
      publishedAt: true,
      createdAt: true,
    },
  });

  const categories = Array.from(
    new Set(
      allPublished
        .map((post) => String(post.category || "").trim())
        .filter(Boolean),
    ),
  );

  const lowerQ = query.toLowerCase();
  const filteredPosts = allPublished.filter((post) => {
    if (activeCategory && post.category !== activeCategory) return false;
    if (lowerQ) {
      const hay = [post.title, post.excerpt, post.category, post.tags]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      if (!hay.includes(lowerQ)) return false;
    }
    return true;
  });

  const featuredPost = !activeCategory && !query
    ? filteredPosts.find((post) => Boolean(post.coverImage))
    : undefined;
  const remainingPosts = featuredPost
    ? filteredPosts.filter((post) => post.blogPostId !== featuredPost.blogPostId)
    : filteredPosts;

  const collectionJsonLd = buildCollectionPageJsonLd({
    name: "Nityagro Blog",
    description: "Stories, recipes, sourcing insights, and wellness guides from Nityagro.",
    url: "/blog",
    items: filteredPosts.map((post) => ({
      name: post.title,
      url: `/blog/${post.slug}`,
    })),
  });

  const breadcrumbJsonLd = buildBreadcrumbJsonLd([
    { name: "Home", url: "/" },
    { name: "Blog", url: "/blog" },
  ]);

  return (
    <main className="min-h-screen bg-[#FAF8F4]">
      <JsonLd data={[collectionJsonLd, breadcrumbJsonLd]} />

      <section className="bg-[#F9F5EC] border-b border-[#E8DFC8] px-4 sm:px-6 py-12 md:py-16 text-center">
        <div className="max-w-3xl mx-auto">
          <span className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-[#FDE9B0] text-[#B07D10] text-xs font-bold tracking-widest uppercase mb-5">
            Nityagro Journal
          </span>
          <h1
            className="text-3xl sm:text-4xl md:text-5xl font-bold text-[#00462C] leading-tight"
            style={{ fontFamily: "'Georgia', serif" }}
          >
            Stories, Recipes &amp; Traditional Food Wisdom
          </h1>
          <p className="mt-4 text-sm sm:text-base text-gray-600 max-w-2xl mx-auto leading-relaxed">
            Explore wood-pressed oil guides, farm-to-kitchen stories, and wholesome Nepali food insights.
          </p>

          <form
            action="/blog"
            method="GET"
            className="mt-7 max-w-xl mx-auto flex flex-col sm:flex-row gap-2.5"
          >
            {activeCategory ? (
              <input type="hidden" name="category" value={activeCategory} />
            ) : null}
            <input
              type="text"
              name="q"
              defaultValue={query}
              placeholder="Search articles, recipes, ingredients..."
              className="flex-1 rounded-full border border-gray-300 bg-white px-5 py-3 text-sm text-gray-900 outline-none focus:border-[#00462C]"
            />
            <button
              type="submit"
              className="rounded-full bg-[#00462C] px-6 py-3 text-sm font-semibold text-white hover:bg-[#0b5a3b] transition-colors"
            >
              Search
            </button>
          </form>
        </div>
      </section>

      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-10">
        {featuredPost ? (
          <Link
            href={`/blog/${featuredPost.slug}`}
            className="group mb-10 grid overflow-hidden rounded-3xl border border-[#E8DFC8] bg-white shadow-sm transition hover:shadow-lg md:grid-cols-[1.15fr_0.85fr]"
          >
            <div className="relative min-h-64 overflow-hidden bg-[#F3EFE4] sm:min-h-80 md:min-h-[420px]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={featuredPost.coverImage!}
                alt={featuredPost.coverImageAlt || featuredPost.title}
                className="absolute inset-0 h-full w-full object-cover transition duration-500 group-hover:scale-[1.03]"
              />
              <span className="absolute left-5 top-5 rounded-full bg-white/95 px-3 py-1.5 text-xs font-bold uppercase tracking-wider text-[#00462C] shadow-sm">Featured story</span>
            </div>
            <div className="flex flex-col justify-center p-6 sm:p-9 md:p-12">
              <span className="text-xs font-bold uppercase tracking-[0.18em] text-[#B07D10]">{featuredPost.category || "Nityagro Journal"}</span>
              <h2 className="mt-3 text-2xl font-bold leading-tight text-[#00462C] sm:text-3xl md:text-4xl" style={{ fontFamily: "'Georgia', serif" }}>{featuredPost.title}</h2>
              <p className="mt-4 line-clamp-4 text-sm leading-7 text-gray-600 sm:text-base">{stripHtmlToText(featuredPost.excerpt || featuredPost.content).slice(0, 260)}</p>
              <span className="mt-7 inline-flex w-fit items-center rounded-full bg-[#00462C] px-5 py-3 text-sm font-semibold text-white transition group-hover:bg-[#0b5a3b]">Read the story →</span>
            </div>
          </Link>
        ) : null}
        {categories.length > 0 ? (
          <div className="flex flex-wrap items-center gap-2 mb-8">
            <Link
              href={query ? `/blog?q=${encodeURIComponent(query)}` : "/blog"}
              className={`rounded-full px-4 py-1.5 text-xs font-semibold border transition-colors ${
                !activeCategory
                  ? "bg-[#00462C] text-white border-[#00462C]"
                  : "bg-white text-gray-700 border-gray-200 hover:border-[#00462C]"
              }`}
            >
              All Articles
            </Link>
            {categories.map((cat) => {
              const params = new URLSearchParams();
              params.set("category", cat);
              if (query) params.set("q", query);
              const active = activeCategory === cat;
              return (
                <Link
                  key={cat}
                  href={`/blog?${params.toString()}`}
                  className={`rounded-full px-4 py-1.5 text-xs font-semibold border transition-colors ${
                    active
                      ? "bg-[#00462C] text-white border-[#00462C]"
                      : "bg-white text-gray-700 border-gray-200 hover:border-[#00462C]"
                  }`}
                >
                  {cat}
                </Link>
              );
            })}
          </div>
        ) : null}

        {filteredPosts.length === 0 ? (
          <div className="rounded-2xl border border-gray-200 bg-white p-12 text-center">
            <h2 className="text-lg font-semibold text-gray-800">No articles found</h2>
            <p className="text-sm text-gray-500 mt-1">
              {query || activeCategory
                ? "Try clearing your search or selecting a different category."
                : "New stories and recipes from Nityagro are coming soon."}
            </p>
            {query || activeCategory ? (
              <Link
                href="/blog"
                className="inline-block mt-4 rounded-lg bg-[#00462C] px-5 py-2 text-xs font-semibold text-white"
              >
                View All Articles
              </Link>
            ) : null}
          </div>
        ) : (
          <>
          {remainingPosts.length > 0 ? <div className="mb-5 flex items-end justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-[0.16em] text-[#B07D10]">From the journal</p><h2 className="mt-1 text-2xl font-bold text-[#00462C]" style={{ fontFamily: "'Georgia', serif" }}>More stories for you</h2></div><span className="text-sm text-gray-500">{remainingPosts.length} {remainingPosts.length === 1 ? "story" : "stories"}</span></div> : null}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {remainingPosts.map((post) => {
              const summary =
                stripHtmlToText(post.excerpt || "") ||
                stripHtmlToText(post.content).slice(0, 150);
              const displayDate = formatDate(post.publishedAt || post.createdAt);
              return (
                <article
                  key={post.blogPostId.toString()}
                  className="flex flex-col rounded-2xl border border-gray-200 bg-white overflow-hidden shadow-sm hover:shadow-md transition-shadow"
                >
                  <Link href={`/blog/${post.slug}`} className="block bg-gray-100 h-52 overflow-hidden">
                    {post.coverImage ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={post.coverImage}
                        alt={post.coverImageAlt || post.title}
                        className="w-full h-full object-cover hover:scale-105 transition-transform duration-300"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center bg-[#F3EFE4] text-[#00462C] font-semibold text-sm">
                        Nityagro Journal
                      </div>
                    )}
                  </Link>

                  <div className="p-5 flex-1 flex flex-col">
                    <div className="flex items-center justify-between gap-2 text-xs text-gray-500 mb-2">
                      {post.category ? (
                        <span className="rounded-full bg-[#E8F5EE] px-2.5 py-0.5 font-semibold text-[#00462C]">
                          {post.category}
                        </span>
                      ) : (
                        <span />
                      )}
                      {displayDate ? <span>{displayDate}</span> : null}
                    </div>

                    <Link href={`/blog/${post.slug}`}>
                      <h2 className="text-lg font-bold text-gray-900 hover:text-[#00462C] line-clamp-2 leading-snug">
                        {post.title}
                      </h2>
                    </Link>

                    {summary ? (
                      <div className="mt-2.5 text-sm text-gray-600 line-clamp-3 flex-1">
                        <RichTextContent content={summary} className="text-sm text-gray-600 leading-relaxed" />
                      </div>
                    ) : (
                      <div className="flex-1" />
                    )}

                    <div className="mt-4 pt-3 border-t border-gray-100 flex items-center justify-between text-xs">
                      <span className="text-gray-500">
                        {post.authorName || "Nityagro Team"}
                      </span>
                      <Link
                        href={`/blog/${post.slug}`}
                        className="font-semibold text-[#00462C] hover:underline"
                      >
                        Read more →
                      </Link>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
          </>
        )}
      </section>
    </main>
  );
}
