import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdminPermission } from "@/lib/auth";

function getErrorStatus(error: unknown) {
  const message = error instanceof Error ? error.message : "";
  if (message === "UNAUTHORIZED") return 401;
  if (message === "FORBIDDEN") return 403;
  return 500;
}

export async function GET() {
  try {
    await requireAdminPermission("product-reviews");
    const reviews = await prisma.productReview.findMany({
      include: {
        product: {
          select: { productId: true, productCode: true, productName: true, subGroupName: true, pImage: true },
        },
        users: { select: { userId: true, name: true, email: true } },
      },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json({
      success: true,
      data: reviews.map((item) => ({
        id: item.productReviewId.toString(),
        productId: item.productId.toString(),
        productCode: item.product?.productCode || "",
        productName: item.product?.subGroupName || item.product?.productName || "Product",
        productImage: item.product?.pImage || "",
        userId: item.userId.toString(),
        customerName: item.users?.name || "Customer",
        customerEmail: item.users?.email || "",
        rating: Number(item.rating || 0),
        review: item.review || "",
        status: item.reviewStatus ? "Published" : "Hidden",
        isPublished: item.reviewStatus,
        createdAt: item.createdAt,
      })),
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to load product reviews";
    return NextResponse.json({ success: false, message }, { status: getErrorStatus(error) });
  }
}

export async function PATCH(req: Request) {
  try {
    await requireAdminPermission("product-reviews");
    const body = await req.json();
    const reviewId = String(body?.id ?? "");
    if (!/^\d+$/.test(reviewId) || BigInt(reviewId) <= BigInt(0) || typeof body?.isPublished !== "boolean") {
      return NextResponse.json(
        { success: false, message: "A valid review id and publish status are required" },
        { status: 400 },
      );
    }

    const review = await prisma.productReview.update({
      where: { productReviewId: BigInt(reviewId) },
      data: { reviewStatus: body.isPublished },
    });

    return NextResponse.json({
      success: true,
      message: body.isPublished ? "Product review published" : "Product review hidden",
      data: { id: review.productReviewId.toString(), isPublished: review.reviewStatus },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to update product review";
    return NextResponse.json({ success: false, message }, { status: getErrorStatus(error) });
  }
}
