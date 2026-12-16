import { NextResponse } from "next/server";
import { protectedResourceMetadata } from "@/lib/mcpOAuthMetadata";

export const dynamic = "force-dynamic";

export function GET() {
  return NextResponse.json(protectedResourceMetadata(), { headers: { "Cache-Control": "public, max-age=300" } });
}
