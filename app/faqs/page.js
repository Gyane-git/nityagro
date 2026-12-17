import { unstable_noStore as noStore } from "next/cache";
import { prisma } from "@/lib/prisma";
import JsonLd from "@/components/seo/JsonLd";
import { buildBreadcrumbJsonLd, buildFaqPageJsonLd } from "@/lib/seoHelpers";
import FaqClient from "./FaqClient";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const DEFAULT_SECTIONS = [
  {
    key: "products-quality",
    category: "Products & Quality",
    questions: [
      {
        q: "What makes Nityagro products different from regular products?",
        a: "Nityagro sources all ingredients directly from trusted farmers, uses traditional extraction methods like wood-pressed and cold-pressed to retain maximum nutrients, and avoids any chemical additives or preservatives.",
      },
      {
        q: "Are Nityagro products 100% natural and organic?",
        a: "Yes. All our products are free from artificial colours, flavours, and preservatives. Many of our ingredients are sourced from certified organic farms, and we are continuously expanding our certified organic range.",
      },
      {
        q: "What is the difference between Wood Pressed and Cold Pressed oils?",
        a: "Wood pressing uses a traditional wooden churner (ghani) that rotates slowly, generating minimal heat and preserving natural flavour and nutrients. Cold pressing uses a mechanical press under controlled low temperatures. Both methods retain more nutrition than refined oils.",
      },
      {
        q: "How long does delivery take and what are the charges?",
        a: "Inside the Kathmandu Valley: 1–2 working days (free above NPR 199). Outside Valley: 2–4 working days (free above NPR 299). Hilly & Mountain Regions: 4–6 working days (free above NPR 399).",
      },
      {
        q: "Can I return a product if I'm not satisfied?",
        a: "We accept returns within 48 hours of delivery if the product is damaged or incorrect. Please email care@nityagro.com with photos and your order number. We do not accept returns on food items for change-of-mind.",
      },
    ],
  },
  {
    key: "orders-payment",
    category: "Orders & Payment",
    questions: [
      {
        q: "What payment methods do you accept?",
        a: "We accept eSewa, Khalti, ConnectIPS, bank transfers, and cash on delivery (COD) for orders within the Kathmandu Valley. Card payments via our secure gateway are also available.",
      },
      {
        q: "Can I modify or cancel my order after placing it?",
        a: "Orders can be modified or cancelled within 2 hours of placement by contacting us at care@nityagro.com or calling our support line. Once dispatched, cancellations are no longer possible.",
      },
      {
        q: "Is cash on delivery available?",
        a: "Yes, COD is available for orders within the Kathmandu Valley. For outside-valley orders, prepayment via digital wallet or bank transfer is required.",
      },
      {
        q: "Will I receive an order confirmation?",
        a: "Yes. You will receive an SMS and email confirmation immediately after placing your order, followed by a dispatch notification with a tracking link once your parcel is picked up.",
      },
    ],
  },
  {
    key: "shipping-delivery",
    category: "Shipping & Delivery",
    questions: [
      {
        q: "Do you ship outside Nepal?",
        a: "We currently ship across Nepal only. International shipping is on our roadmap — subscribe to our newsletter to be notified when we launch in your country.",
      },
      {
        q: "How do I track my order?",
        a: "Once dispatched, you'll receive a tracking link via SMS and email. You can also visit the courier's website and enter your tracking number directly.",
      },
      {
        q: "What happens if I miss a delivery attempt?",
        a: "Couriers make up to 3 delivery attempts. If all attempts fail, the parcel is returned to us and re-shipping charges of NPR 120 will apply for a new delivery.",
      },
      {
        q: "Do you offer same-day delivery?",
        a: "Same-day delivery is not currently available, but we're working on it for the Kathmandu Valley. Orders placed before 2:00 PM are dispatched the same day and typically arrive the next working day.",
      },
    ],
  },
  {
    key: "returns-refunds",
    category: "Returns & Refunds",
    questions: [
      {
        q: "What is your return policy?",
        a: "We accept returns within 48 hours of delivery for damaged or incorrect products only. Food items cannot be returned for change-of-mind or personal preference.",
      },
      {
        q: "How long does a refund take?",
        a: "Once your return is approved, refunds are processed within 5–7 working days back to your original payment method.",
      },
      {
        q: "My product arrived damaged — what should I do?",
        a: "Please photograph the damaged product and packaging immediately, then email care@nityagro.com with your order number and photos within 48 hours. We will arrange a replacement or refund promptly.",
      },
    ],
  },
  {
    key: "health-usage",
    category: "Health & Usage",
    questions: [
      {
        q: "Are your oils suitable for high-heat cooking?",
        a: "Wood-pressed groundnut and coconut oils have high smoke points and are suitable for sautéing and shallow frying. Cold-pressed mustard oil is best for tadka. We recommend avoiding deep frying with any cold-pressed oil to preserve nutrients.",
      },
      {
        q: "Can diabetics or people with heart conditions use your products?",
        a: "Our products are natural and free from additives, but we are not a medical authority. Please consult your physician before making dietary changes, especially if you have a diagnosed condition.",
      },
      {
        q: "How should I store wood-pressed oils?",
        a: "Store in a cool, dry place away from direct sunlight. Once opened, use within 3–4 months for best flavour and nutrition. Refrigeration is not required but extends shelf life in warm climates.",
      },
    ],
  },
];

export default async function FAQPage() {
  noStore();

  let faqData = DEFAULT_SECTIONS;

  try {
    const dbFaqs = await prisma.faqs.findMany({
      where: { faqStatus: true },
      include: {
        product: {
          select: {
            productId: true,
            slug: true,
            productName: true,
            subGroupName: true,
          },
        },
      },
      orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
    });

    if (dbFaqs.length > 0) {
      faqData = DEFAULT_SECTIONS.map((section) => {
        const matched = dbFaqs
          .filter((item) => item.faqSection === section.key)
          .map((item) => {
            const fallbackProductUrl = item.product
              ? `/products/${item.product.slug || item.product.productId}`
              : null;
            const fallbackProductLabel = item.product
              ? `View ${item.product.subGroupName || item.product.productName}`
              : null;
            return {
              q: item.question,
              a: item.answer || "",
              linkUrl: item.internalLinkUrl || fallbackProductUrl,
              linkLabel: item.internalLinkLabel || fallbackProductLabel,
            };
          });
        return {
          ...section,
          questions: matched,
        };
      });
    }
  } catch {
    // keep static fallback
  }

  const allQuestions = faqData.flatMap((section) =>
    section.questions.map((item) => ({
      question: item.q,
      answer: item.a,
    })),
  );
  const faqJsonLd = buildFaqPageJsonLd(allQuestions);
  const breadcrumbJsonLd = buildBreadcrumbJsonLd([
    { name: "Home", url: "/" },
    { name: "FAQs", url: "/faqs" },
  ]);

  return (
    <>
      <JsonLd data={[...(faqJsonLd ? [faqJsonLd] : []), breadcrumbJsonLd]} />
      <FaqClient initialFaqData={faqData} />
    </>
  );
}
