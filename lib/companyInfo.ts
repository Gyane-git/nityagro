import { cache } from "react";
import { prisma } from "@/lib/prisma";

export const COMPANY_PAGE_DEFS = [
  {
    key: "aboutContent" as const,
    path: "/about",
    label: "About Nityagro",
    description: "Optional rich text content section shown on the About Nityagro page.",
  },
  {
    key: "privacyPolicy" as const,
    path: "/privacy-policy",
    label: "Privacy Policy",
    description: "Policy content for /privacy-policy. Leave blank to display the default structured sections.",
  },
  {
    key: "termConditions" as const,
    path: "/terms",
    label: "Terms & Conditions",
    description: "Terms content for /terms. Leave blank to display the default structured sections.",
  },
  {
    key: "returnPolicy" as const,
    path: "/return-policy",
    label: "Return & Refund Policy",
    description: "Return policy content for /return-policy. Leave blank to display the default structured sections.",
  },
  {
    key: "shippingPolicy" as const,
    path: "/shipping-policy",
    label: "Shipping Policy",
    description: "Shipping policy content for /shipping-policy. Leave blank to display the default structured sections.",
  },
] as const;

export const getCompanyInfoRecord = cache(async () => {
  try {
    return await prisma.companyInfo.findFirst({
      orderBy: { companyInfoId: "asc" },
    });
  } catch {
    return null;
  }
});
