import { stripHtmlToText } from "@/lib/htmlSanitizer";

export const SITE_URL = "https://nityagro.com";

export function slugify(value: unknown): string {
  return String(value ?? "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 180);
}

export function cleanSeoText(value: unknown, maxLength: number): string | null {
  if (value === undefined || value === null) return null;
  const text = String(value).trim();
  if (!text) return null;
  if (text.length > maxLength) {
    throw new Error(`Text must be ${maxLength} characters or fewer.`);
  }
  return text;
}

export function cleanSeoUrl(value: unknown, allowRelative = true): string | null {
  if (value === undefined || value === null) return null;
  const text = String(value).trim();
  if (!text) return null;
  if (text.length > 2048) {
    throw new Error("URL must be 2048 characters or fewer.");
  }
  if (allowRelative && text.startsWith("/") && !text.startsWith("//")) {
    return text;
  }
  const url = new URL(text);
  if (!["http:", "https:"].includes(url.protocol) || url.username || url.password) {
    throw new Error("Use a valid HTTP or HTTPS URL or relative path starting with /.");
  }
  return url.toString();
}

export function parseSchemaJson(value: unknown): string | null {
  if (value === undefined || value === null) return null;
  const text = String(value).trim();
  if (!text) return null;
  if (text.length > 200_000) {
    throw new Error("Schema JSON is too large.");
  }
  const parsed = JSON.parse(text);
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error("Schema markup must be a valid JSON object.");
  }
  return JSON.stringify(parsed);
}

export function absoluteUrl(pathOrUrl: string | null | undefined): string {
  const value = String(pathOrUrl || "").trim();
  if (!value) return SITE_URL;
  if (/^https?:\/\//i.test(value)) return value;
  return `${SITE_URL}${value.startsWith("/") ? value : `/${value}`}`;
}

export type FaqItemInput = {
  question: string;
  answer: string;
  isActive?: boolean;
};

export function parseProductFaqs(raw: unknown): FaqItemInput[] {
  if (!raw) return [];
  let items: unknown = raw;
  if (typeof raw === "string") {
    try {
      items = JSON.parse(raw);
    } catch {
      return [];
    }
  }
  if (!Array.isArray(items)) return [];

  return items
    .map((entry) => {
      if (!entry || typeof entry !== "object") return null;
      const item = entry as Record<string, unknown>;
      const question = String(item.question ?? "").trim();
      const answer = String(item.answer ?? "").trim();
      const isActive = item.isActive === undefined ? true : Boolean(item.isActive);
      if (!question || !answer) return null;
      return { question, answer, isActive };
    })
    .filter((item): item is NonNullable<typeof item> => item !== null);
}

export function buildBreadcrumbJsonLd(items: Array<{ name: string; url: string }>) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: absoluteUrl(item.url),
    })),
  };
}

export function buildProductJsonLd(input: {
  name: string;
  description?: string | null;
  sku?: string | null;
  images?: string[];
  url: string;
  price: number;
  inStock: boolean;
  rating?: number;
  reviewCount?: number;
  reviews?: Array<{ name: string; rating: number; review?: string; createdAt?: string }>;
}) {
  const cleanDescription = stripHtmlToText(input.description || "") || input.name;
  const images = (input.images || []).filter(Boolean).map((img) => absoluteUrl(img));

  const schema: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: input.name,
    description: cleanDescription,
    ...(input.sku ? { sku: input.sku } : {}),
    ...(images.length ? { image: images } : {}),
    brand: {
      "@type": "Brand",
      name: "Nityagro",
    },
    offers: {
      "@type": "Offer",
      url: absoluteUrl(input.url),
      priceCurrency: "NPR",
      price: Number(input.price || 0).toFixed(2),
      availability: input.inStock
        ? "https://schema.org/InStock"
        : "https://schema.org/OutOfStock",
      itemCondition: "https://schema.org/NewCondition",
    },
  };

  if (input.reviewCount && input.reviewCount > 0 && input.rating && input.rating > 0) {
    schema.aggregateRating = {
      "@type": "AggregateRating",
      ratingValue: input.rating,
      reviewCount: input.reviewCount,
    };
  }

  if (Array.isArray(input.reviews) && input.reviews.length > 0) {
    schema.review = input.reviews.slice(0, 5).map((r) => ({
      "@type": "Review",
      author: {
        "@type": "Person",
        name: r.name || "Customer",
      },
      reviewRating: {
        "@type": "Rating",
        ratingValue: r.rating,
        bestRating: 5,
        worstRating: 1,
      },
      ...(r.review ? { reviewBody: stripHtmlToText(r.review) } : {}),
      ...(r.createdAt ? { datePublished: new Date(r.createdAt).toISOString() } : {}),
    }));
  }

  return schema;
}

export function buildCollectionPageJsonLd(input: {
  name: string;
  description: string;
  url: string;
  items?: Array<{ name: string; url: string }>;
}) {
  const schema: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: input.name,
    description: stripHtmlToText(input.description) || input.name,
    url: absoluteUrl(input.url),
  };

  if (Array.isArray(input.items) && input.items.length > 0) {
    schema.mainEntity = {
      "@type": "ItemList",
      itemListElement: input.items.slice(0, 20).map((item, index) => ({
        "@type": "ListItem",
        position: index + 1,
        name: item.name,
        url: absoluteUrl(item.url),
      })),
    };
  }

  return schema;
}

export function buildFaqPageJsonLd(
  faqs: Array<{ question: string; answer: string }>,
) {
  const validItems = faqs
    .map((item) => ({
      question: stripHtmlToText(item.question),
      answer: stripHtmlToText(item.answer),
    }))
    .filter((item) => item.question.length >= 2 && item.answer.length >= 2);

  if (validItems.length === 0) return null;

  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: validItems.map((item) => ({
      "@type": "Question",
      name: item.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: item.answer,
      },
    })),
  };
}

export function buildArticleJsonLd(input: {
  title: string;
  description?: string | null;
  url: string;
  image?: string | null;
  publishedAt?: Date | string | null;
  updatedAt?: Date | string | null;
  authorName?: string | null;
}) {
  return {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: input.title,
    description: stripHtmlToText(input.description || "") || input.title,
    mainEntityOfPage: {
      "@type": "WebPage",
      "@id": absoluteUrl(input.url),
    },
    ...(input.image ? { image: [absoluteUrl(input.image)] } : {}),
    ...(input.publishedAt
      ? { datePublished: new Date(input.publishedAt).toISOString() }
      : {}),
    ...(input.updatedAt
      ? { dateModified: new Date(input.updatedAt).toISOString() }
      : {}),
    author: {
      "@type": "Person",
      name: input.authorName?.trim() || "Nityagro Editorial Team",
    },
    publisher: {
      "@type": "Organization",
      name: "Nityagro",
      url: SITE_URL,
    },
  };
}
