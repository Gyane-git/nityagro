import { prisma } from "@/lib/prisma";
import { toStockBigInt } from "@/lib/stockQuantity";
import { refreshLocalStockFromOms } from "@/lib/omsStock";
import { applyOmsPriceOverlay, fetchOmsProductPrices } from "@/lib/omsProductPrices";
import { NextResponse } from "next/server";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
  "Cache-Control": "no-store, no-cache, must-revalidate",
};

export const dynamic = "force-dynamic";
export const revalidate = 0;


export async function OPTIONS() {
  return new Response(null, {
    status: 200,
    headers: corsHeaders,
  });
}


export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  try {
    if (!id) {
      return NextResponse.json(
        { success: false, message: "Invalid category id " + id },
        { status: 400 },
      );
    }

    const isNumericId = /^\d+$/.test(String(id));
    const category = isNumericId
      ? await prisma.products.findFirst({
          where: {
            OR: [{ productId: BigInt(id) }, { productCode: id }, { slug: id }],
          },
          include: {
            images: {
              orderBy: { productImageId: "asc" },
            },
            reviews: {
              where: { reviewStatus: true },
              orderBy: { createdAt: "desc" },
              include: { users: { select: { name: true } } },
            },
            faqs: {
              where: { faqStatus: true },
              orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
            },
          },
        })
      : await prisma.products.findFirst({
          where: {
            OR: [{ productCode: id }, { slug: id }],
          },
          include: {
            images: {
              orderBy: { productImageId: "asc" },
            },
            reviews: {
              where: { reviewStatus: true },
              orderBy: { createdAt: "desc" },
              include: { users: { select: { name: true } } },
            },
            faqs: {
              where: { faqStatus: true },
              orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
            },
          },
        });

    if (!category) {
      return NextResponse.json(
        { success: false, message: "Category not found" },
       {
        status: 404,
        headers: corsHeaders,
      },
      );
    }

    const stockCode = category.sku || category.productCode;
    const liveStock = await refreshLocalStockFromOms([stockCode]).catch(
      (error) => {
        console.warn("Live OMS stock refresh for product API failed", error);
        return new Map<string, number>();
      },
    );
    const livePrices = await fetchOmsProductPrices([category.productCode]).catch(
      (error) => {
        console.warn("Live OMS price refresh for product API failed", error);
        return new Map<string, { actualPrice?: number; sellingPrice?: number }>();
      },
    );
    const liveQuantity = liveStock.get(stockCode);
    const withPrice = applyOmsPriceOverlay(
      category,
      livePrices.get(category.productCode),
    );
    const data =
      liveQuantity === undefined
        ? withPrice
        : {
            ...withPrice,
            stockQuantity: toStockBigInt(liveQuantity),
            availableQuantity: toStockBigInt(liveQuantity),
            omsAvailableQty: liveQuantity,
          };
    const productImages = Array.isArray(data.images)
      ? data.images.map((image) => ({
          productImageId: image.productImageId,
          imageUrl: image.imageUrl,
          altText: image.altText || null,
          isMain: image.isMain,
        }))
      : [];
    const publishedReviews = Array.isArray(data.reviews) ? data.reviews : [];
    const reviewRatingTotal = publishedReviews.reduce(
      (total, review) => total + Number(review.rating || 0),
      0,
    );
    const customerReviews = publishedReviews.map((review) => ({
      id: review.productReviewId.toString(),
      name: review.users?.name || "Customer",
      rating: Number(review.rating || 0),
      review: review.review || "",
      createdAt: review.createdAt,
    }));

    const safeData = JSON.parse(
      JSON.stringify(
        {
          ...data,
          reviews: customerReviews,
          rating: publishedReviews.length
            ? Number((reviewRatingTotal / publishedReviews.length).toFixed(1))
            : 0,
          reviewCount: publishedReviews.length,
          productImages,
          galleryImages: productImages.map((image) => image.imageUrl).filter(Boolean),
        },
        (_, value) => (typeof value === "bigint" ? value.toString() : value),
      ),
    );

    return NextResponse.json({
      success: true,
      data: safeData,
    },{
        status: 200,
        headers: corsHeaders,
      },);
  } catch (error) {
    return NextResponse.json(
      { success: false, message: String(error) },
     {
        status: 500,
        headers: corsHeaders,
      },
    );
  }
}
