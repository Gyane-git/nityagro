import type { Metadata } from "next";
import { headers } from "next/headers";
import "./globals.css";
import LayoutWrapper from "@/components/LayoutWrapper";
import SeoStructuredData from "@/components/seo/StructuredData";
import { getSeoMetadata } from "@/lib/seo";

const baseMetadata: Metadata = {
  title: {
    default: "Nityagro",
    template: "%s | Nityagro",
  },
  description: "Official Nityagro store.",

  applicationName: "Nityagro",

  metadataBase: new URL("https://nityagro.com"),

  // temporary change
  // icons: {
  //   icon: "/nityagro_logo.png",
  // },

  openGraph: {
    title: "Nityagro",
    description: "Explore Nityagro's official store for premium agricultural products. Discover a wide range of high-quality seeds, fertilizers, and farming tools designed to boost your agricultural success. Shop now for the best in farming essentials.",
    url: "https://nityagro.com",
    siteName: "Nityagro",
    locale: "en_US",
    type: "website",
  },

  twitter: {
    card: "summary_large_image",
    title: "Nityagro",
    description: "Official Nityagro store.",
  },
};

export async function generateMetadata(): Promise<Metadata> {
  const path = (await headers()).get("x-seo-path") || "/";
  const pageMetadata = await getSeoMetadata(path);
  return { ...baseMetadata, ...pageMetadata };
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        {/* temporary change */}
        {/* <link rel="icon" href="/yumei_logo.png" /> */}

        {/* ✅ Structured Data for Google */}
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              "@context": "https://schema.org",
              "@type": "WebSite",
              name: "Nityagro",
              url: "https://nityagro.com",
            }),
          }}
        />
        <SeoStructuredData />
        <meta name="google-site-verification" content="4Pbvvp7u8ymUTbtietI_J_9ruHzdrzbDCRZofhLI2V4" />
      </head>
      <body suppressHydrationWarning={true} className="overflow-x-hidden antialiased">
        <LayoutWrapper>{children}</LayoutWrapper>
      </body>
    </html>
  );
}
