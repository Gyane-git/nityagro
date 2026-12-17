import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { sanitizeRichOrPlainInput } from "@/lib/htmlSanitizer";
import { cleanSeoText, cleanSeoUrl } from "@/lib/seoHelpers";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
};

function toSortNumber(value: unknown, fallback = 0) {
  const num = Number(value ?? fallback);
  return Number.isFinite(num) ? Math.max(0, Math.trunc(num)) : fallback;
}

function normalizeSection(value: unknown) {
  const raw = String(value || "products-quality")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 100);
  return raw || "products-quality";
}

function serializeFaq(item: {
  faqsId: bigint;
  question: string;
  answer: string | null;
  faqSection: string;
  productId: bigint | null;
  internalLinkLabel: string | null;
  internalLinkUrl: string | null;
  showOnHome: boolean;
  sortOrder: bigint;
  faqStatus: boolean;
  seoTitle: string | null;
  seoDescription: string | null;
  focusKeyword: string | null;
  createdAt: Date;
  updatedAt: Date;
  product?: {
    productId: bigint;
    productCode: string;
    productName: string;
    subGroupName: string | null;
  } | null;
}) {
  return {
    faqsId: item.faqsId.toString(),
    id: item.faqsId.toString(),
    question: item.question,
    answer: item.answer || "",
    faqSection: item.faqSection || "products-quality",
    productId: item.productId ? item.productId.toString() : null,
    productName: item.product ? item.product.subGroupName || item.product.productName : null,
    productCode: item.product?.productCode || null,
    internalLinkLabel: item.internalLinkLabel || "",
    internalLinkUrl: item.internalLinkUrl || "",
    showOnHome: Boolean(item.showOnHome),
    sortOrder: Number(item.sortOrder || 0),
    faqStatus: Boolean(item.faqStatus),
    seoTitle: item.seoTitle || "",
    seoDescription: item.seoDescription || "",
    focusKeyword: item.focusKeyword || "",
    createdAt: item.createdAt,
    updatedAt: item.updatedAt,
  };
}

export async function OPTIONS() {
  return new Response(null, { status: 200, headers: corsHeaders });
}

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const section = searchParams.get("section");
    const productIdParam = searchParams.get("productId");
    const activeOnly = searchParams.get("activeOnly") === "true";
    const homeOnly = searchParams.get("homeOnly") === "true";
    const limit = Number(searchParams.get("limit") || 0);

    const where: Record<string, unknown> = {};
    if (section && section !== "all") {
      where.faqSection = normalizeSection(section);
    }
    if (productIdParam && /^\d+$/.test(productIdParam)) {
      where.productId = BigInt(productIdParam);
    }
    if (activeOnly) {
      where.faqStatus = true;
    }
    if (homeOnly) {
      where.faqStatus = true;
      where.showOnHome = true;
    }

    const faqs = await prisma.faqs.findMany({
      where,
      include: {
        product: {
          select: {
            productId: true,
            productCode: true,
            productName: true,
            subGroupName: true,
          },
        },
      },
      orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
      ...(limit > 0 ? { take: limit } : {}),
    });

    return NextResponse.json(
      { success: true, data: faqs.map(serializeFaq) },
      { status: 200, headers: corsHeaders },
    );
  } catch (error) {
    return NextResponse.json(
      {
        success: false,
        message: error instanceof Error ? error.message : "Failed to fetch FAQs",
      },
      { status: 500, headers: corsHeaders },
    );
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const question = String(body?.question || "").trim();
    const rawAnswer = String(body?.answer || "").trim();

    if (question.length < 3) {
      return NextResponse.json(
        { success: false, message: "Question must be at least 3 characters" },
        { status: 400, headers: corsHeaders },
      );
    }

    if (rawAnswer.length < 3) {
      return NextResponse.json(
        { success: false, message: "Answer must be at least 3 characters" },
        { status: 400, headers: corsHeaders },
      );
    }

    const answer = sanitizeRichOrPlainInput(rawAnswer) || rawAnswer;
    const rawProductId = String(body?.productId ?? "").trim();
    const productId = rawProductId && /^\d+$/.test(rawProductId) ? BigInt(rawProductId) : null;

    const created = await prisma.faqs.create({
      data: {
        question,
        answer,
        faqSection: normalizeSection(body?.faqSection),
        productId,
        internalLinkLabel: cleanSeoText(body?.internalLinkLabel, 255),
        internalLinkUrl: cleanSeoUrl(body?.internalLinkUrl, true),
        showOnHome: Boolean(body?.showOnHome),
        sortOrder: BigInt(toSortNumber(body?.sortOrder)),
        faqStatus: body?.faqStatus === undefined ? true : Boolean(body.faqStatus),
        seoTitle: cleanSeoText(body?.seoTitle, 255),
        seoDescription: cleanSeoText(body?.seoDescription, 2000),
        focusKeyword: cleanSeoText(body?.focusKeyword, 255),
      },
      include: {
        product: {
          select: {
            productId: true,
            productCode: true,
            productName: true,
            subGroupName: true,
          },
        },
      },
    });

    return NextResponse.json(
      {
        success: true,
        message: "FAQ added successfully",
        data: serializeFaq(created),
      },
      { status: 201, headers: corsHeaders },
    );
  } catch (error) {
    return NextResponse.json(
      {
        success: false,
        message: error instanceof Error ? error.message : "Failed to add FAQ",
      },
      { status: 500, headers: corsHeaders },
    );
  }
}
