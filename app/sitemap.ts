import type { MetadataRoute } from "next";
import { prisma } from "@/lib/prisma";
import { normalizeSeoPath, PUBLIC_SEO_ROUTES } from "@/lib/seo";

const SITE_URL = "https://nityagro.com";

// SEO inventory depends on live product and override data; generate it at request time.
export const dynamic = "force-dynamic";

function isIndexable(page: { status: string; noIndex: boolean } | undefined) {
  return !page || (page.status === "published" && !page.noIndex);
}

function canonicalSitemapUrl(path: string, canonicalUrl?: string | null) {
  if (!canonicalUrl) return `${SITE_URL}${path}`;
  const canonical = new URL(canonicalUrl, SITE_URL);
  return canonical.origin === SITE_URL ? canonical.toString() : null;
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [seoPages, products, combos, blogPosts] = await Promise.all([
    prisma.seoPage.findMany({ select: { path: true, status: true, noIndex: true, canonicalUrl: true, updatedAt: true } }),
    prisma.products.findMany({
      where: { productStatus: true },
      select: { productId: true, canonicalUrl: true, updatedAt: true },
    }),
    prisma.comboProduct.findMany({
      where: { comboStatus: true },
      select: { comboProductId: true, canonicalUrl: true, updatedAt: true },
    }),
    prisma.blogPost.findMany({
      where: { status: "published", noIndex: false },
      select: { slug: true, canonicalUrl: true, updatedAt: true },
    }),
  ]);
  const pageByPath = new Map(seoPages.map((page) => [page.path, page]));
  const entries = new Map<string, MetadataRoute.Sitemap[number]>();

  for (const route of PUBLIC_SEO_ROUTES) {
    const saved = pageByPath.get(route.path);
    if (!isIndexable(saved)) continue;
    const url = canonicalSitemapUrl(route.path, saved?.canonicalUrl);
    if (!url) continue;
    entries.set(route.path, {
      url,
      lastModified: saved?.updatedAt || new Date(),
      changeFrequency: route.path === "/" || route.path === "/blog" ? "weekly" : "monthly",
      priority: route.path === "/" ? 1 : route.path === "/blog" ? 0.8 : 0.7,
    });
  }

  for (const product of products) {
    const path = normalizeSeoPath(`/products/${product.productId}`);
    const saved = pageByPath.get(path);
    if (!isIndexable(saved)) continue;
    const url = canonicalSitemapUrl(path, saved?.canonicalUrl || product.canonicalUrl);
    if (!url) continue;
    entries.set(path, { url, lastModified: product.updatedAt, changeFrequency: "weekly", priority: 0.8 });
  }

  for (const combo of combos) {
    const path = normalizeSeoPath(`/combo-products/${combo.comboProductId}`);
    const saved = pageByPath.get(path);
    if (!isIndexable(saved)) continue;
    const url = canonicalSitemapUrl(path, saved?.canonicalUrl || combo.canonicalUrl);
    if (!url) continue;
    entries.set(path, { url, lastModified: combo.updatedAt, changeFrequency: "weekly", priority: 0.75 });
  }

  for (const post of blogPosts) {
    const path = normalizeSeoPath(`/blog/${post.slug}`);
    const saved = pageByPath.get(path);
    if (!isIndexable(saved)) continue;
    const url = canonicalSitemapUrl(path, saved?.canonicalUrl || post.canonicalUrl);
    if (!url) continue;
    entries.set(path, { url, lastModified: post.updatedAt, changeFrequency: "weekly", priority: 0.75 });
  }

  for (const page of seoPages) {
    if (
      PUBLIC_SEO_ROUTES.some((route) => route.path === page.path) ||
      /^\/products\/\d+$/.test(page.path) ||
      /^\/combo-products\/\d+$/.test(page.path) ||
      /^\/blog\/[^/]+$/.test(page.path) ||
      !isIndexable(page)
    ) {
      continue;
    }
    const normalizedPath = normalizeSeoPath(page.path);
    const url = canonicalSitemapUrl(normalizedPath, page.canonicalUrl);
    if (url) entries.set(normalizedPath, { url, lastModified: page.updatedAt, changeFrequency: "monthly", priority: 0.6 });
  }

  return [...entries.values()];
}
