import { NextResponse } from "next/server";
import { authorizationServerMetadata } from "@/lib/mcpOAuthMetadata";

export const dynamic = "force-dynamic";

export function GET() {
  return NextResponse.json(authorizationServerMetadata(), { headers: { "Cache-Control": "public, max-age=300" } });
}
