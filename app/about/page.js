import React from "react";
import { unstable_noStore as noStore } from "next/cache";

import HeroSection from "./components/HeroSection";
import PurposeSection from "./components/PurposeSection";
import CoreValues from "./components/CoreValues";
import StatsSection from "./components/StatSection";
import LeadershipSection from "./components/LeaderSection";
import TimelineSection from "./components/timeLineSection";
import CTASection from "./components/CtaSection";
import RichTextContent from "@/components/RichTextContent";
import JsonLd from "@/components/seo/JsonLd";
import { getCompanyInfoRecord } from "@/lib/companyInfo";
import { buildBreadcrumbJsonLd } from "@/lib/seoHelpers";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function AboutPage() {
  noStore();
  const info = await getCompanyInfoRecord();
  const aboutContent = info?.aboutContent?.trim() || "";

  const breadcrumbJsonLd = buildBreadcrumbJsonLd([
    { name: "Home", url: "/" },
    { name: "About Nityagro", url: "/about" },
  ]);

  return (
    <div className="bg-[#f8f8f4] text-[#1c1c1c] overflow-hidden">
      <JsonLd data={breadcrumbJsonLd} />
      <HeroSection />
      {aboutContent ? (
        <section className="max-w-5xl mx-auto px-6 py-12">
          <div className="rounded-2xl border border-[#E8DFC8] bg-white p-6 sm:p-10 shadow-sm">
            <RichTextContent
              content={aboutContent}
              className="text-base text-gray-700 leading-relaxed"
            />
          </div>
        </section>
      ) : null}
      <PurposeSection />
      <CoreValues />
      <StatsSection />
      <LeadershipSection />
      <TimelineSection />
      <CTASection />
    </div>
  );
}
