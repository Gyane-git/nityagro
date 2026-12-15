import { headers } from "next/headers";
import { getSeoPage } from "@/lib/seo";

export default async function SeoStructuredData() {
  const path = (await headers()).get("x-seo-path") || "/";
  const page = await getSeoPage(path).catch(() => null);
  if (!page || page.status !== "published" || !page.schemaJson) return null;

  let safeJson: string;
  try {
    const schema = JSON.parse(page.schemaJson);
    safeJson = JSON.stringify(schema).replace(/</g, "\\u003c");
  } catch {
    return null;
  }
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJson }} />;
}
