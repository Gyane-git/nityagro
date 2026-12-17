import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { sanitizeRichOrPlainInput } from "@/lib/htmlSanitizer";
import { cleanSeoText, cleanSeoUrl } from "@/lib/seoHelpers";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, PUT, PATCH, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
};

function normalizeSection(value: unknown) {
  const raw = String(value || "products-quality")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 100);
  return raw || "products-quality";
}

function toSortNumber(value: unknown, fallback = 0) {
  const num = Number(value ?? fallback);
  return Number.isFinite(num) ? Math.max(0, Math.trunc(num)) : fallback;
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

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    if (!/^\d+$/.test(id)) {
      return NextResponse.json({ success: false, message: "Invalid FAQ id" }, { status: 400, headers: corsHeaders });
    }
    const faq = await prisma.faqs.findUnique({
      where: { faqsId: BigInt(id) },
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
    if (!faq) {
      return NextResponse.json(
        { success: false, message: "FAQ not found" },
        { status: 404, headers: corsHeaders },
      );
    }
    return NextResponse.json(
      { success: true, data: serializeFaq(faq) },
      { status: 200, headers: corsHeaders },
    );
  } catch (error) {
    return NextResponse.json(
      {
        success: false,
        message: error instanceof Error ? error.message : "Failed to fetch FAQ",
      },
      { status: 500, headers: corsHeaders },
    );
  }
}

export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    if (!/^\d+$/.test(id)) {
      return NextResponse.json({ success: false, message: "Invalid FAQ id" }, { status: 400, headers: corsHeaders });
    }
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

    const updated = await prisma.faqs.update({
      where: { faqsId: BigInt(id) },
      data: {
        question,
        answer,
        faqSection: normalizeSection(body?.faqSection),
        productId,
        internalLinkLabel: cleanSeoText(body?.internalLinkLabel, 255),
        internalLinkUrl: cleanSeoUrl(body?.internalLinkUrl, true),
        showOnHome: Boolean(body?.showOnHome),
        sortOrder: BigInt(toSortNumber(body?.sortOrder)),
        faqStatus: Boolean(body?.faqStatus),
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
        message: "FAQ updated successfully",
        data: serializeFaq(updated),
      },
      { status: 200, headers: corsHeaders },
    );
  } catch (error) {
    return NextResponse.json(
      {
        success: false,
        message: error instanceof Error ? error.message : "Failed to update FAQ",
      },
      { status: 500, headers: corsHeaders },
    );
  }
}

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    if (!/^\d+$/.test(id)) {
      return NextResponse.json({ success: false, message: "Invalid FAQ id" }, { status: 400, headers: corsHeaders });
    }
    const body = await req.json();
    const data: Record<string, unknown> = {};
    if (typeof body?.faqStatus === "boolean") data.faqStatus = body.faqStatus;
    if (typeof body?.showOnHome === "boolean") data.showOnHome = body.showOnHome;

    if (Object.keys(data).length === 0) {
      return NextResponse.json({ success: false, message: "No status update provided" }, { status: 400, headers: corsHeaders });
    }

    const updated = await prisma.faqs.update({
      where: { faqsId: BigInt(id) },
      data,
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
      { success: true, message: "FAQ status updated", data: serializeFaq(updated) },
      { status: 200, headers: corsHeaders },
    );
  } catch (error) {
    return NextResponse.json(
      {
        success: false,
        message: error instanceof Error ? error.message : "Failed to update FAQ status",
      },
      { status: 500, headers: corsHeaders },
    );
  }
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    if (!/^\d+$/.test(id)) {
      return NextResponse.json({ success: false, message: "Invalid FAQ id" }, { status: 400, headers: corsHeaders });
    }
    await prisma.faqs.delete({ where: { faqsId: BigInt(id) } });
    return NextResponse.json(
      { success: true, message: "FAQ deleted successfully" },
      { status: 200, headers: corsHeaders },
    );
  } catch (error) {
    return NextResponse.json(
      {
        success: false,
        message: error instanceof Error ? error.message : "Failed to delete FAQ",
      },
      { status: 500, headers: corsHeaders },
    );
  }
}
