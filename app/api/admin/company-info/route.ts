import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdminPermission } from "@/lib/auth";
import { sanitizeRichOrPlainInput } from "@/lib/htmlSanitizer";
import { cleanSeoText, cleanSeoUrl, parseSchemaJson } from "@/lib/seoHelpers";
import { COMPANY_PAGE_DEFS } from "@/lib/companyInfo";
import { normalizeSeoPath } from "@/lib/seo";

const PAGE_PATHS = COMPANY_PAGE_DEFS.map((item) => item.path);

function errorStatus(error: unknown) {
  const message = error instanceof Error ? error.message : "";
  if (message === "UNAUTHORIZED") return 401;
  if (message === "FORBIDDEN") return 403;
  return 500;
}

export async function GET() {
  try {
    await requireAdminPermission("company-info");
    const [info, seoPages] = await Promise.all([
      prisma.companyInfo.findFirst({ orderBy: { companyInfoId: "asc" } }),
      prisma.seoPage.findMany({ where: { path: { in: PAGE_PATHS } } }),
    ]);

    const seoByPath = new Map(seoPages.map((p) => [p.path, p]));

    return NextResponse.json({
      success: true,
      data: {
        companyInfoId: info?.companyInfoId.toString() || null,
        companyInfo: info?.companyInfo || "",
        companyDescription: info?.companyDescription || "",
        companyMission: info?.companyMission || "",
        aboutContent: info?.aboutContent || "",
        privacyPolicy: info?.privacyPolicy || "",
        termConditions: info?.termConditions || "",
        returnPolicy: info?.returnPolicy || "",
        shippingPolicy: info?.shippingPolicy || "",
        pagesSeo: PAGE_PATHS.map((pagePath) => {
          const saved = seoByPath.get(pagePath);
          return {
            path: pagePath,
            status: saved?.status || "published",
            seoTitle: saved?.seoTitle || "",
            seoDescription: saved?.seoDescription || "",
            focusKeyword: saved?.focusKeyword || "",
            canonicalUrl: saved?.canonicalUrl || "",
            openGraphTitle: saved?.openGraphTitle || "",
            openGraphDescription: saved?.openGraphDescription || "",
            openGraphImage: saved?.openGraphImage || "",
            noIndex: saved?.noIndex || false,
            noFollow: saved?.noFollow || false,
            schemaJson: saved?.schemaJson || "",
          };
        }),
      },
    });
  } catch (error) {
    return NextResponse.json(
      { success: false, message: error instanceof Error ? error.message : "Failed to load company info" },
      { status: errorStatus(error) },
    );
  }
}

export async function PUT(req: Request) {
  try {
    await requireAdminPermission("company-info");
    const body = (await req.json()) as Record<string, unknown>;

    const contentData = {
      companyInfo: sanitizeRichOrPlainInput(String(body.companyInfo ?? "")),
      companyDescription: sanitizeRichOrPlainInput(String(body.companyDescription ?? "")),
      companyMission: sanitizeRichOrPlainInput(String(body.companyMission ?? "")),
      aboutContent: sanitizeRichOrPlainInput(String(body.aboutContent ?? "")),
      privacyPolicy: sanitizeRichOrPlainInput(String(body.privacyPolicy ?? "")) || "",
      termConditions: sanitizeRichOrPlainInput(String(body.termConditions ?? "")),
      returnPolicy: sanitizeRichOrPlainInput(String(body.returnPolicy ?? "")),
      shippingPolicy: sanitizeRichOrPlainInput(String(body.shippingPolicy ?? "")),
    };

    const existing = await prisma.companyInfo.findFirst({ orderBy: { companyInfoId: "asc" } });
    const savedInfo = existing
      ? await prisma.companyInfo.update({
          where: { companyInfoId: existing.companyInfoId },
          data: contentData,
        })
      : await prisma.companyInfo.create({
          data: contentData,
        });

    if (Array.isArray(body.pagesSeo)) {
      for (const item of body.pagesSeo) {
        if (!item || typeof item !== "object") continue;
        const entry = item as Record<string, unknown>;
        const pagePath = normalizeSeoPath(entry.path);
        if (!PAGE_PATHS.includes(pagePath as (typeof PAGE_PATHS)[number])) continue;

        const status = String(entry.status || "published").toLowerCase();
        const validStatus = ["published", "draft", "archived"].includes(status) ? status : "published";
        const seoPayload = {
          pageType: pagePath === "/about" ? "website" : "policy",
          status: validStatus,
          seoTitle: cleanSeoText(entry.seoTitle, 255),
          seoDescription: cleanSeoText(entry.seoDescription, 2000),
          focusKeyword: cleanSeoText(entry.focusKeyword, 255),
          canonicalUrl: cleanSeoUrl(entry.canonicalUrl, true),
          openGraphTitle: cleanSeoText(entry.openGraphTitle, 255),
          openGraphDescription: cleanSeoText(entry.openGraphDescription, 2000),
          openGraphImage: cleanSeoUrl(entry.openGraphImage, true),
          noIndex: Boolean(entry.noIndex),
          noFollow: Boolean(entry.noFollow),
          schemaJson: parseSchemaJson(entry.schemaJson),
        };

        await prisma.seoPage.upsert({
          where: { path: pagePath },
          create: { path: pagePath, ...seoPayload },
          update: seoPayload,
        });
      }
    }

    return NextResponse.json({
      success: true,
      message: "Page content and SEO saved successfully",
      data: { companyInfoId: savedInfo.companyInfoId.toString() },
    });
  } catch (error) {
    return NextResponse.json(
      { success: false, message: error instanceof Error ? error.message : "Failed to save company info" },
      { status: errorStatus(error) },
    );
  }
}
