import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdminPermission } from "@/lib/auth";
import { normalizeSeoPath, PUBLIC_SEO_ROUTES } from "@/lib/seo";

const SEO_STATUSES = new Set(["published", "draft", "archived"]);
const PAGE_TYPES = new Set(["website", "product", "category", "article", "faq", "policy"]);

function errorStatus(error: unknown) {
  const message = error instanceof Error ? error.message : "";
  if (message === "UNAUTHORIZED") return 401;
  if (message === "FORBIDDEN") return 403;
  return 500;
}

function cleanText(value: unknown, maxLength: number) {
  const text = String(value ?? "").trim();
  if (text.length > maxLength) throw new Error(`Text must be ${maxLength} characters or fewer.`);
  return text || null;
}

function cleanUrl(value: unknown, allowRelative = false) {
  const text = String(value ?? "").trim();
  if (!text) return null;
  if (text.length > 2048) throw new Error("URL must be 2048 characters or fewer.");
  if (allowRelative && text.startsWith("/") && !text.startsWith("//")) return text;
  const url = new URL(text);
  if (!(["https:", "http:"].includes(url.protocol)) || url.username || url.password) {
    throw new Error("Use a valid HTTP or HTTPS URL.");
  }
  return url.toString();
}

function parseSchema(value: unknown) {
  const text = String(value ?? "").trim();
  if (!text) return null;
  if (text.length > 200_000) throw new Error("Schema JSON is too large.");
  const parsed = JSON.parse(text);
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error("Schema markup must be a JSON object.");
  }
  return JSON.stringify(parsed);
}

export async function GET() {
  try {
    await requireAdminPermission("seo");
    const saved = await prisma.seoPage.findMany({ orderBy: { updatedAt: "desc" } });
    const byPath = new Map(saved.map((page) => [page.path, page]));
    const routes = PUBLIC_SEO_ROUTES.map((route) => {
      const page = byPath.get(route.path);
      return {
        id: page?.seoPageId.toString() || null,
        path: route.path,
        title: page?.seoTitle || route.title,
        defaultTitle: route.title,
        pageType: page?.pageType || route.pageType,
        status: page?.status || "published",
        updatedAt: page?.updatedAt?.toISOString() || null,
        isOverride: Boolean(page),
        seoTitle: page?.seoTitle || "",
        seoDescription: page?.seoDescription || "",
        focusKeyword: page?.focusKeyword || "",
        keywords: page?.keywords || "",
        canonicalUrl: page?.canonicalUrl || "",
        noIndex: page?.noIndex || false,
        noFollow: page?.noFollow || false,
        openGraphTitle: page?.openGraphTitle || "",
        openGraphDescription: page?.openGraphDescription || "",
        openGraphImage: page?.openGraphImage || "",
        twitterCard: page?.twitterCard || "summary_large_image",
        schemaJson: page?.schemaJson || "",
      };
    });
    const knownPaths = new Set<string>(PUBLIC_SEO_ROUTES.map((route) => route.path));
    const customPages = saved
      .filter((page) => !knownPaths.has(page.path))
      .map((page) => ({
        id: page.seoPageId.toString(),
        path: page.path,
        title: page.seoTitle || page.path,
        defaultTitle: page.path,
        pageType: page.pageType,
        status: page.status,
        updatedAt: page.updatedAt.toISOString(),
        isOverride: true,
        seoTitle: page.seoTitle || "",
        seoDescription: page.seoDescription || "",
        focusKeyword: page.focusKeyword || "",
        keywords: page.keywords || "",
        canonicalUrl: page.canonicalUrl || "",
        noIndex: page.noIndex,
        noFollow: page.noFollow,
        openGraphTitle: page.openGraphTitle || "",
        openGraphDescription: page.openGraphDescription || "",
        openGraphImage: page.openGraphImage || "",
        twitterCard: page.twitterCard,
        schemaJson: page.schemaJson || "",
      }));
    return NextResponse.json({ success: true, data: [...routes, ...customPages] });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to load SEO pages";
    return NextResponse.json({ success: false, message }, { status: errorStatus(error) });
  }
}

export async function POST(req: Request) {
  try {
    await requireAdminPermission("seo");
    const body = await req.json();
    const path = normalizeSeoPath(body?.path);
    const status = String(body?.status || "draft").toLowerCase();
    const pageType = String(body?.pageType || "website").toLowerCase();
    const twitterCard = String(body?.twitterCard || "summary_large_image").toLowerCase();
    if (!SEO_STATUSES.has(status)) throw new Error("Choose Published, Draft, or Archived.");
    if (!PAGE_TYPES.has(pageType)) throw new Error("Choose a supported page type.");
    if (!["summary", "summary_large_image"].includes(twitterCard)) throw new Error("Choose a supported social card type.");

    const data = {
      pageType,
      status,
      seoTitle: cleanText(body?.seoTitle, 255),
      seoDescription: cleanText(body?.seoDescription, 2000),
      focusKeyword: cleanText(body?.focusKeyword, 255),
      keywords: cleanText(body?.keywords, 2000),
      canonicalUrl: cleanUrl(body?.canonicalUrl, true),
      noIndex: Boolean(body?.noIndex),
      noFollow: Boolean(body?.noFollow),
      openGraphTitle: cleanText(body?.openGraphTitle, 255),
      openGraphDescription: cleanText(body?.openGraphDescription, 2000),
      openGraphImage: cleanUrl(body?.openGraphImage, true),
      twitterCard,
      schemaJson: parseSchema(body?.schemaJson),
    };

    const page = await prisma.seoPage.upsert({
      where: { path },
      create: { path, ...data },
      update: data,
    });
    return NextResponse.json({ success: true, data: { id: page.seoPageId.toString(), path: page.path, status: page.status } });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to save SEO settings";
    return NextResponse.json({ success: false, message }, { status: errorStatus(error) });
  }
}

export async function DELETE(req: Request) {
  try {
    await requireAdminPermission("seo");
    const { searchParams } = new URL(req.url);
    const path = normalizeSeoPath(searchParams.get("path"));
    await prisma.seoPage.deleteMany({ where: { path } });
    return NextResponse.json({ success: true, message: "SEO override removed" });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to remove SEO override";
    return NextResponse.json({ success: false, message }, { status: errorStatus(error) });
  }
}
