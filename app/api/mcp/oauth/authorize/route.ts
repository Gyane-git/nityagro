import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { randomOpaqueToken, hashOpaqueToken } from "@/lib/mcpOAuth";
import { authorizationRedirect, currentOAuthUser, currentSeoAdmin, validateOAuthAuthorizationRequest } from "@/lib/mcpOAuthServer";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function paramsFromUrl(request: Request) {
  return Object.fromEntries(new URL(request.url).searchParams.entries());
}

export async function GET(request: Request) {
  if (process.env.SEO_MCP_AUTH_MODE !== "oauth" || !process.env.MCP_OAUTH_ISSUER || Buffer.byteLength(process.env.MCP_OAUTH_SECRET || "") < 32) {
    return NextResponse.json({ success: false, message: "MCP OAuth is not configured on this server." }, { status: 503 });
  }
  try {
    const authorization = await validateOAuthAuthorizationRequest(paramsFromUrl(request));
    const session = await currentOAuthUser();
    const user = session.user;
    const allowed = Boolean(user && (await currentSeoAdmin()));
    return NextResponse.json({
      success: true,
      authenticated: session.authenticated,
      authorized: allowed,
      user: allowed && user ? { name: user.name, email: user.email } : null,
      clientName: authorization.clientName,
      scopes: authorization.scope.split(" "),
    }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Invalid OAuth authorization request.";
    return NextResponse.json({ success: false, message }, { status: 400, headers: { "Cache-Control": "no-store" } });
  }
}

export async function POST(request: Request) {
  if (process.env.SEO_MCP_AUTH_MODE !== "oauth" || !process.env.MCP_OAUTH_ISSUER || Buffer.byteLength(process.env.MCP_OAUTH_SECRET || "") < 32) {
    return NextResponse.json({ success: false, message: "MCP OAuth is not configured on this server." }, { status: 503 });
  }
  const origin = request.headers.get("origin");
  if (origin) {
    const allowedOrigins = new Set([new URL(request.url).origin]);
    try {
      allowedOrigins.add(new URL(process.env.MCP_OAUTH_ISSUER!).origin);
    } catch {}
    if (!allowedOrigins.has(origin)) {
      return NextResponse.json({ success: false, message: "Origin is not allowed." }, { status: 403 });
    }
  }
  try {
    const body = await request.json();
    const params = Object.fromEntries(Object.entries(body || {}).map(([key, value]) => [key, String(value ?? "")]));
    const authorization = await validateOAuthAuthorizationRequest(params);
    const user = await currentSeoAdmin();
    if (!user) return NextResponse.json({ success: false, message: "Sign in with an active admin account that has SEO permission." }, { status: 403 });

    if (body?.approved !== true) {
      const redirectUrl = authorizationRedirect(authorization.redirectUri, authorization.state, {
        error: "access_denied",
        error_description: "The SEO access request was declined.",
      });
      return NextResponse.json({ success: true, redirectUrl }, { headers: { "Cache-Control": "no-store" } });
    }

    const code = randomOpaqueToken("mcp_code_");
    await prisma.mcpOAuthAuthorizationCode.create({
      data: {
        codeHash: hashOpaqueToken(code),
        clientId: authorization.clientId,
        userId: user.userId,
        redirectUri: authorization.redirectUri,
        scope: authorization.scope,
        resource: authorization.resource,
        codeChallenge: authorization.codeChallenge,
        expiresAt: new Date(Date.now() + 5 * 60 * 1000),
      },
    });
    const redirectUrl = authorizationRedirect(authorization.redirectUri, authorization.state, { code });
    return NextResponse.json({ success: true, redirectUrl }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not complete OAuth authorization.";
    return NextResponse.json({ success: false, message }, { status: 400, headers: { "Cache-Control": "no-store" } });
  }
}
