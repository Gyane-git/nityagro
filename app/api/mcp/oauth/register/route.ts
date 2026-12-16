import { NextResponse } from "next/server";
import { randomBytes } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { isAllowedChatGptRedirect } from "@/lib/mcpOAuthServer";

export const runtime = "nodejs";

export async function POST(request: Request) {
  if (process.env.SEO_MCP_AUTH_MODE !== "oauth" || !process.env.MCP_OAUTH_ISSUER || Buffer.byteLength(process.env.MCP_OAUTH_SECRET || "") < 32) {
    return NextResponse.json({ error: "server_error", error_description: "MCP OAuth is not configured." }, { status: 503 });
  }
  try {
    const length = Number(request.headers.get("content-length") || 0);
    if (length > 32_000) return NextResponse.json({ error: "invalid_client_metadata" }, { status: 413 });
    const rawBody = await request.text();
    if (Buffer.byteLength(rawBody) > 32_000) return NextResponse.json({ error: "invalid_client_metadata" }, { status: 413 });
    const body = JSON.parse(rawBody);
    if (!Array.isArray(body?.redirect_uris) || body.redirect_uris.length < 1 || body.redirect_uris.length > 10 ||
      !body.redirect_uris.every(isAllowedChatGptRedirect)) {
      return NextResponse.json({ error: "invalid_redirect_uri" }, { status: 400 });
    }
    const requestedAuthMethod = body.token_endpoint_auth_method || "none";
    if (requestedAuthMethod !== "none") {
      return NextResponse.json({ error: "invalid_client_metadata" }, { status: 400 });
    }
    if (body.response_types !== undefined &&
      (!Array.isArray(body.response_types) || body.response_types.length !== 1 || body.response_types[0] !== "code")) {
      return NextResponse.json({ error: "invalid_client_metadata" }, { status: 400 });
    }
    if (body.grant_types !== undefined &&
      (!Array.isArray(body.grant_types) || !body.grant_types.includes("authorization_code") ||
        body.grant_types.some((grant: unknown) => !["authorization_code", "refresh_token"].includes(String(grant))))) {
      return NextResponse.json({ error: "invalid_client_metadata" }, { status: 400 });
    }
    const clientId = `nityagro_${randomBytes(24).toString("base64url")}`;
    const clientName = typeof body.client_name === "string" ? body.client_name.trim().slice(0, 255) || null : null;
    await prisma.mcpOAuthClient.create({
      data: { clientId, clientName, redirectUris: body.redirect_uris, tokenEndpointAuthMethod: "none" },
    });
    return NextResponse.json({
      client_id: clientId,
      client_id_issued_at: Math.floor(Date.now() / 1000),
      client_name: clientName,
      redirect_uris: body.redirect_uris,
      token_endpoint_auth_method: "none",
      grant_types: ["authorization_code", "refresh_token"],
      response_types: ["code"],
    }, { status: 201, headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "invalid_client_metadata" }, { status: 400 });
  }
}
