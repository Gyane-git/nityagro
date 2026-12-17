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
import RichTextContent from "@/components/RichTextContent";
import JsonLd from "@/components/seo/JsonLd";
import {
  buildBreadcrumbJsonLd,
  buildFaqPageJsonLd,
  buildProductJsonLd,
  parseProductFaqs,
} from "@/lib/seoHelpers";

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
  const decodedId = decodeURIComponent(String(id));
  const isNumericId = /^\d+$/.test(decodedId);

  const includeRelations = {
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
  };

  let product = await prisma.products.findFirst({
    where: isNumericId
      ? { OR: [{ productId: BigInt(decodedId) }, { productCode: decodedId }, { slug: decodedId }] }
      : { OR: [{ productCode: decodedId }, { slug: decodedId }] },
    include: includeRelations,
  });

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

  const safeProduct = JSON.parse(
    JSON.stringify(product, (_, value) => (typeof value === "bigint" ? value.toString() : value)),
  );

  const productName = safeProduct.subGroupName || safeProduct.productName || "Unnamed Product";

  const rawMedia = [];
  if (safeProduct.pImage) {
    rawMedia.push({
      url: safeProduct.pImage,
      alt: safeProduct.imageAltText || productName,
    });
  }
  if (Array.isArray(safeProduct.images)) {
    for (const item of safeProduct.images) {
      if (item?.imageUrl && !rawMedia.some((m) => m.url === item.imageUrl)) {
        rawMedia.push({
          url: item.imageUrl,
          alt: item.altText || productName,
        });
      }
    }
  }

  const galleryImages = rawMedia.map((m) => m.url);
  const galleryAlts = rawMedia.map((m) => m.alt);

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

  const inlineFaqs = parseProductFaqs(safeProduct.productFaqs)
    .filter((item) => item.isActive !== false)
    .map((item, idx) => ({
      id: `inline-${idx}`,
      question: item.question,
      answer: item.answer,
      internalLinkLabel: null,
      internalLinkUrl: null,
    }));

  const relationFaqs = (Array.isArray(safeProduct.faqs) ? safeProduct.faqs : []).map((item) => ({
    id: `faq-${item.faqsId}`,
    question: item.question,
    answer: item.answer || "",
    internalLinkLabel: item.internalLinkLabel || null,
    internalLinkUrl: item.internalLinkUrl || null,
  }));

  const mergedFaqs = [...inlineFaqs, ...relationFaqs].filter(
    (item) => item.question && item.answer,
  );

  const normalizedProduct = {
    id: Number(safeProduct.productId),
    productCode: safeProduct.productCode || "",
    sku: safeProduct.sku || safeProduct.productCode || "",
    name: productName,
    label: safeProduct.productName || "",
    image: safeProduct.pImage || "/products/mustard-oil.png",
    imageAltText: safeProduct.imageAltText || productName,
    images: galleryImages.length > 0 ? galleryImages : ["/products/mustard-oil.png"],
    imageAlts: galleryAlts.length > 0 ? galleryAlts : [productName],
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

  const productPath = `/products/${safeProduct.slug || safeProduct.productId}`;
  const productJsonLd = buildProductJsonLd({
    name: normalizedProduct.name,
    description: safeProduct.seoDescription || normalizedProduct.productDescription,
    sku: normalizedProduct.sku,
    images: normalizedProduct.images,
    url: productPath,
    price: normalizedProduct.price,
    inStock: normalizedProduct.stockQuantity > 0,
    rating: normalizedProduct.rating,
    reviewCount: normalizedProduct.reviews,
    reviews: customerReviews,
  });

  const breadcrumbJsonLd = buildBreadcrumbJsonLd([
    { name: "Home", url: "/" },
    { name: "Products", url: "/products" },
    { name: normalizedProduct.name, url: productPath },
  ]);

  const faqJsonLd = buildFaqPageJsonLd(
    mergedFaqs.map((f) => ({ question: f.question, answer: f.answer })),
  );

  return (
    <main className="min-h-screen bg-white">
      <JsonLd data={[productJsonLd, breadcrumbJsonLd, ...(faqJsonLd ? [faqJsonLd] : [])]} />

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

        {/* ── Product FAQs ── */}
        {mergedFaqs.length > 0 && (
          <section className="mt-10 rounded-2xl border border-gray-100 bg-[#FAF8F4] p-5 sm:p-7">
            <h2 className="mb-5 text-xl font-bold text-[#00462C]">
              Frequently Asked Questions about {normalizedProduct.name}
            </h2>
            <div className="space-y-3">
              {mergedFaqs.map((faq) => (
                <details
                  key={faq.id}
                  className="group rounded-xl border border-gray-200 bg-white px-5 py-4"
                >
                  <summary className="cursor-pointer list-none flex items-center justify-between gap-3 font-semibold text-sm sm:text-base text-gray-900">
                    <span>{faq.question}</span>
                    <span className="text-[#00462C] text-lg font-bold group-open:rotate-45 transition-transform">
                      +
                    </span>
                  </summary>
                  <div className="mt-3 pt-3 border-t border-gray-100">
                    <RichTextContent
                      content={faq.answer}
                      className="text-sm text-gray-700 leading-relaxed"
                    />
                    {faq.internalLinkUrl ? (
                      <Link
                        href={faq.internalLinkUrl}
                        className="inline-block mt-2 text-xs font-semibold text-[#00462C] hover:underline"
                      >
                        {faq.internalLinkLabel || "Learn more"} →
                      </Link>
                    ) : null}
                  </div>
                </details>
              ))}
            </div>
          </section>
        )}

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
