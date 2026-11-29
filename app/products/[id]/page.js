import Banner from "./Banner";
import ProductDetailMedia from "./ProductDetailMedia";
import DeliveryCard from "./Deliverycard";
import ProductTabs from "./Producttabs";
import FrequentlyBoughtTogether from "./Frequentlyboughttogether";
import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { refreshLocalStockFromOms } from "@/lib/omsStock";
import { toStockBigInt } from "@/lib/stockQuantity";
import { unstable_noStore as noStore } from "next/cache";

export const dynamic = "force-dynamic";
export const revalidate = 0;

// ─── Breadcrumb ─────────────────────────────────────────────────────────────
function Breadcrumb({ productName }) {
  return (
    <nav className="flex items-center gap-1 text-xs text-gray-500 py-3">
      <Link href="/" className="hover:text-[#00462C] transition-colors">
        Home
      </Link>
      <span className="text-gray-400">›</span>
      <Link href="/products" className="hover:text-[#00462C] transition-colors">
        Products
      </Link>
      <span className="text-gray-400">›</span>
      <span className="font-semibold text-gray-800">{productName}</span>
    </nav>
  );
}

// ─── Page ────────────────────────────────────────────────────────────────────
export default async function ProductDetailPage({ params }) {
  noStore();
  const { id } = await params;
  const isNumericId = /^\d+$/.test(String(id));
  let product = null;

  if (isNumericId) {
    product = await prisma.products.findUnique({
      where: {
        productId: BigInt(id),
      },
      include: {
        images: true,
        reviews: {
          where: { reviewStatus: true },
          orderBy: { createdAt: "desc" },
          include: { users: { select: { name: true } } },
        },
      },
    });

    // Backward compatibility for routes that use productCode in URL.
    if (!product) {
      product = await prisma.products.findFirst({
        where: {
          productCode: String(id),
        },
        include: {
          images: true,
          reviews: {
            where: { reviewStatus: true },
            orderBy: { createdAt: "desc" },
            include: { users: { select: { name: true } } },
          },
        },
      });
    }
  } else {
    product = await prisma.products.findFirst({
      where: {
        productCode: String(id),
      },
      include: {
        images: true,
        reviews: {
          where: { reviewStatus: true },
          orderBy: { createdAt: "desc" },
          include: { users: { select: { name: true } } },
        },
      },
    });
  }

  if (!product || product.productStatus === false) {
    notFound();
  }

  const stockCode = product.sku || product.productCode;
  if (stockCode) {
    const liveStock = await refreshLocalStockFromOms([stockCode]).catch(
      (error) => {
        console.warn("Live OMS stock refresh for product detail failed", error);
        return new Map();
      },
    );
    const liveQuantity = liveStock.get(stockCode);
    if (liveQuantity !== undefined) {
      product = {
        ...product,
        stockQuantity: toStockBigInt(liveQuantity),
        availableQuantity: toStockBigInt(liveQuantity),
      };
    }
  }

  const safeProduct = JSON.parse(JSON.stringify(product, (_, value) => (typeof value === "bigint" ? value.toString() : value)));

  const galleryImages = [...(Array.isArray(safeProduct.images) ? safeProduct.images.map((item) => item.imageUrl).filter(Boolean) : []), ...(safeProduct.pImage ? [safeProduct.pImage] : [])].filter((value, index, arr) => arr.indexOf(value) === index);
  const customerReviews = (Array.isArray(safeProduct.reviews) ? safeProduct.reviews : []).map((review) => ({
    id: String(review.productReviewId),
    name: review.users?.name || "Customer",
    rating: Number(review.rating || 0),
    review: review.review || "",
    createdAt: review.createdAt,
  }));
  const rating = customerReviews.length
    ? Number((customerReviews.reduce((total, review) => total + review.rating, 0) / customerReviews.length).toFixed(1))
    : 0;

  const normalizedProduct = {
    id: Number(safeProduct.productId),
    productCode: safeProduct.productCode || "",
    sku: safeProduct.sku || safeProduct.productCode || "",
    name: safeProduct.subGroupName || safeProduct.productName || "Unnamed Product",
    label: safeProduct.productName || "",
    image: safeProduct.pImage || "/products/mustard-oil.png",
    images: galleryImages.length > 0 ? galleryImages : ["/products/mustard-oil.png"],
    customerReviews,
    rating,
    reviews: customerReviews.length,
    price: Number(safeProduct.sellingPrice ?? safeProduct.actualPrice ?? 0),
    actualPrice: Number(safeProduct.actualPrice ?? 0),
    productDescription: safeProduct.productDescription || "",
    nutritionInfo: safeProduct.nutritionInfo || "",
    cookingInstruction: safeProduct.cookingInstruction || "",
    storageInstruction: safeProduct.storageInstruction || "",
    deliveryTargetDays: safeProduct.deliveryTargetDays || "",
    subGroupName: safeProduct.subGroupName || "",
    stockQuantity: Number(safeProduct.stockQuantity ?? safeProduct.availableQuantity ?? 0),
    availableQuantity: Number(safeProduct.availableQuantity ?? safeProduct.stockQuantity ?? 0),
  };

  return (
    <main className="min-h-screen bg-white">
      {/* <div className="mx-auto px-4 sm:px-6 py-4 md:py-6" style={{ maxWidth: "1440px" }}> */}
      <div className="mx-auto px-4 sm:px-6 py-4 md:py-6" style={{ maxWidth: "1440px" }}>
        {/* ── Banner ── */}
        <Banner />

        {/* ── Breadcrumb ── */}
        <Breadcrumb productName={normalizedProduct.name} />

        {/* ── Main row: Gallery | Info | Delivery Card ── */}
        <div className="flex flex-col lg:flex-row gap-6 items-start mt-2 mb-8">
          {/* Left: image gallery (thumbnails + main) */}
          <ProductDetailMedia product={normalizedProduct} />

          {/* Right: delivery + return card */}
          <DeliveryCard deliveryTargetDays={normalizedProduct.deliveryTargetDays} />
        </div>

        {normalizedProduct.customerReviews.length > 0 && (
          <section className="mb-10 rounded-2xl border border-gray-100 bg-white p-5 shadow-sm sm:p-7">
            <h2 className="mb-5 text-xl font-bold text-[#235A49]">Customer Reviews</h2>
            <div className="grid gap-4 md:grid-cols-2">
              {normalizedProduct.customerReviews.map((review) => (
                <article key={review.id} className="rounded-xl border border-gray-100 p-4">
                  <div className="flex items-center justify-between gap-3">
                    <p className="font-semibold text-gray-900">{review.name}</p>
                    <span className="text-xs text-gray-400">
                      {review.createdAt ? new Date(review.createdAt).toLocaleDateString() : ""}
                    </span>
                  </div>
                  <p className="mt-1 text-amber-500" aria-label={`${review.rating} out of 5 stars`}>
                    {"★".repeat(Math.max(0, Math.min(5, Number(review.rating) || 0)))}
                    <span className="text-gray-300">{"★".repeat(5 - Math.max(0, Math.min(5, Number(review.rating) || 0)))}</span>
                  </p>
                  {review.review && <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-gray-700">{review.review}</p>}
                </article>
              ))}
            </div>
          </section>
        )}

        {/* ── Tabs ── */}
        <ProductTabs product={normalizedProduct} />

        {/* ── Divider ── */}
        <div className="border-t border-gray-200 my-10" />

        {/* ── Frequently Bought Together ── */}
        <FrequentlyBoughtTogether />

        {/* Bottom spacing */}
        <div className="h-16" />
      </div>
    </main>
  );
}
