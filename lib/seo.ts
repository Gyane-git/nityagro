import { cache } from "react";
import type { Metadata } from "next";
import { prisma } from "@/lib/prisma";

export const PUBLIC_SEO_ROUTES = [
  { path: "/", title: "Home", pageType: "website", description: "Explore Nityagro's natural and traditionally processed food products." },
  { path: "/products", title: "Products", pageType: "product", description: "Explore Nityagro products and find natural food essentials for your home." },
  { path: "/combo-products", title: "Combo Products", pageType: "product", description: "Explore value bundles and product combinations from Nityagro." },
  { path: "/about", title: "About Nityagro", pageType: "website", description: "Learn about Nityagro and our approach to sourcing and making food products." },
  { path: "/philosophy", title: "Our Philosophy", pageType: "website", description: "Learn about Nityagro's values, sourcing, and approach to good food." },
  { path: "/faqs", title: "Frequently Asked Questions", pageType: "faq", description: "Find answers to common questions about Nityagro products and orders." },
  { path: "/contact-us", title: "Contact Nityagro", pageType: "website", description: "Contact Nityagro for product, order, or delivery questions." },
  { path: "/inquery", title: "Send an Inquiry", pageType: "website", description: "Send Nityagro a question about products or services." },
  { path: "/privacy-policy", title: "Privacy Policy", pageType: "policy", description: "Read how Nityagro handles personal information and privacy." },
  { path: "/terms", title: "Terms and Conditions", pageType: "policy", description: "Read the terms and conditions for using the Nityagro website." },
  { path: "/return-policy", title: "Return Policy", pageType: "policy", description: "Read Nityagro's return and replacement policy." },
  { path: "/shipping-policy", title: "Shipping Policy", pageType: "policy", description: "Read about Nityagro shipping, delivery, and order processing." },
  { path: "/home", title: "Nityagro Home", pageType: "website", description: "Explore Nityagro's natural and traditionally processed food products." },
] as const;

export type SeoPageStatus = "published" | "draft" | "archived";

export type SeoPageData = {
  path: string;
  status: string;
  pageType: string;
  seoTitle: string | null;
  seoDescription: string | null;
  focusKeyword: string | null;
  keywords: string | null;
  canonicalUrl: string | null;
  noIndex: boolean;
  noFollow: boolean;
  openGraphTitle: string | null;
  openGraphDescription: string | null;
  openGraphImage: string | null;
  twitterCard: string;
  schemaJson: string | null;
  fallbackTitle: string;
  fallbackDescription: string;
};

export function normalizeSeoPath(value: unknown) {
  const raw = String(value ?? "").trim();
  if (!raw || raw.length > 191 || !raw.startsWith("/") || raw.startsWith("//")) {
    throw new Error("Enter a valid site path starting with /.");
  }
  if (/[?#\\\s]/.test(raw)) throw new Error("Page paths cannot include query strings, fragments, spaces, or backslashes.");
  const parts = raw.split("/");
  if (parts.some((part) => part === "." || part === "..")) throw new Error("Page path is invalid.");
  return raw.length > 1 ? raw.replace(/\/+$/, "") : "/";
}

export const getSeoPage = cache(async (value: string): Promise<SeoPageData | null> => {
  const path = normalizeSeoPath(value);
  const saved = await prisma.seoPage.findUnique({ where: { path } });
  const knownRoute = PUBLIC_SEO_ROUTES.find((route) => route.path === path);

  if (saved) {
    return {
      ...knownRoute,
      ...saved,
      path,
      fallbackTitle: knownRoute?.title || "Nityagro",
      fallbackDescription: knownRoute?.description || "Official Nityagro store.",
    };
  }

  if (knownRoute) {
    return {
      ...knownRoute,
      status: "published" as const,
      seoTitle: null,
      seoDescription: null,
      focusKeyword: null,
      keywords: null,
      canonicalUrl: null,
      noIndex: false,
      noFollow: false,
      openGraphTitle: null,
      openGraphDescription: null,
      openGraphImage: null,
      twitterCard: "summary_large_image",
      schemaJson: null,
      fallbackTitle: knownRoute.title,
      fallbackDescription: knownRoute.description,
    };
  }

  const productMatch = path.match(/^\/products\/([^/]+)$/);
  if (productMatch) {
    const idOrCode = decodeURIComponent(productMatch[1]);
    const product = await prisma.products.findFirst({
      where: /^\d+$/.test(idOrCode)
        ? { OR: [{ productId: BigInt(idOrCode) }, { productCode: idOrCode }], productStatus: true }
        : { productCode: idOrCode, productStatus: true },
      select: { productName: true, subGroupName: true, productDescription: true },
    });
    if (product) {
      const title = product.subGroupName || product.productName;
      return {
        path,
        status: "published" as const,
        pageType: "product",
        seoTitle: null,
        seoDescription: null,
        focusKeyword: null,
        keywords: null,
        canonicalUrl: null,
        noIndex: false,
        noFollow: false,
        openGraphTitle: null,
        openGraphDescription: null,
        openGraphImage: null,
        twitterCard: "summary_large_image",
        schemaJson: null,
        fallbackTitle: `${title} | Nityagro`,
        fallbackDescription: product.productDescription || `Explore ${title} from Nityagro.`,
      };
    }
  }

  return null;
});

export async function getSeoMetadata(path: string): Promise<Metadata> {
  const page = await getSeoPage(path).catch(() => null);
  const title = page?.seoTitle?.trim() || page?.fallbackTitle || "Nityagro";
  const description = page?.seoDescription?.trim() || page?.fallbackDescription || "Official Nityagro store.";
  const isPublished = !page || page.status === "published";
  const keywords = page?.keywords?.split(",").map((item: string) => item.trim()).filter(Boolean);
  const image = page?.openGraphImage?.trim() || undefined;
  const privatePath = /^\/(admin|api|account|cart|checkout|profile|adress_book|wishlist|combo-orders|success|failure|mcp-authorize)(\/|$)/i.test(path);
  const index = isPublished && !page?.noIndex && !privatePath;
  const follow = isPublished && !page?.noFollow && !privatePath;

  return {
    title: { absolute: title },
    description,
    ...(keywords?.length ? { keywords } : {}),
    ...(page?.canonicalUrl?.trim() ? { alternates: { canonical: page.canonicalUrl.trim() } } : {}),
    robots: { index, follow, googleBot: { index, follow, "max-image-preview": "large", "max-snippet": -1 } },
    openGraph: {
      title: page?.openGraphTitle?.trim() || title,
      description: page?.openGraphDescription?.trim() || description,
      url: page?.canonicalUrl || `https://nityagro.com${page?.path || path}`,
      siteName: "Nityagro",
      locale: "en_US",
      type: page?.pageType === "article" ? "article" : "website",
      ...(image ? { images: [image] } : {}),
    },
    twitter: {
      card: page?.twitterCard === "summary" ? "summary" : "summary_large_image",
      title: page?.openGraphTitle?.trim() || title,
      description: page?.openGraphDescription?.trim() || description,
      ...(image ? { images: [image] } : {}),
    },
  };
}
