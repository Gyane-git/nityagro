import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { canAccessAdminPermission } from "@/lib/adminPermissions";
import {
  createAccessToken,
  hashOpaqueToken,
  hasOAuthScope,
  MCP_OAUTH_RESOURCE,
  parseOAuthScope,
  pkceChallengeMatches,
  randomOpaqueToken,
} from "@/lib/mcpOAuth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function tokenError(error: string, description: string, status = 400) {
  return NextResponse.json({ error, error_description: description }, {
    status,
    headers: { "Cache-Control": "no-store", Pragma: "no-cache" },
  });
}

function encodeTokenResponse(input: { userId: string; clientId: string; scope: string; resource: string; refreshToken?: string }) {
  const accessScope = input.scope.split(" ").filter((scope) => scope !== "offline_access").join(" ");
  const access = createAccessToken(input.userId, accessScope, input.resource);
  return {
    access_token: access.accessToken,
    token_type: "Bearer",
    expires_in: access.expiresIn,
    scope: accessScope,
    ...(input.refreshToken ? { refresh_token: input.refreshToken } : {}),
  };
}

async function userHasSeoAccess(userId: bigint) {
  const user = await prisma.users.findUnique({
    where: { userId },
    select: { role: true, rolePermission: true, status: true },
  });
  const isAdmin = String(user?.role || "").trim().toUpperCase().includes("ADMIN");
  return Boolean(user?.status && isAdmin && canAccessAdminPermission(user.role, user.rolePermission, "seo"));
}

function validateClientId(value: unknown): value is string {
  return typeof value === "string" && value.length > 0 && value.length <= 80;
}

async function exchangeAuthorizationCode(form: URLSearchParams) {
  const clientId = form.get("client_id") || "";
  const code = form.get("code") || "";
  const redirectUri = form.get("redirect_uri") || "";
  const verifier = form.get("code_verifier") || "";
  if (!validateClientId(clientId) || !code || !redirectUri || !verifier || form.get("resource") !== MCP_OAUTH_RESOURCE) {
    return tokenError("invalid_request", "Required token request parameters are missing.");
  }
  const client = await prisma.mcpOAuthClient.findUnique({ where: { clientId } });
  const redirects = Array.isArray(client?.redirectUris) ? client.redirectUris : [];
  if (!client || !redirects.includes(redirectUri) || client.tokenEndpointAuthMethod !== "none") {
    return tokenError("invalid_client", "The OAuth client or redirect URL is invalid.");
  }
  const codeHash = hashOpaqueToken(code);
  const authorization = await prisma.mcpOAuthAuthorizationCode.findUnique({ where: { codeHash } });
  const now = new Date();
  if (!authorization || authorization.clientId !== clientId || authorization.redirectUri !== redirectUri ||
    authorization.resource !== MCP_OAUTH_RESOURCE || authorization.consumedAt || authorization.expiresAt <= now ||
    !pkceChallengeMatches(verifier, authorization.codeChallenge)) {
    return tokenError("invalid_grant", "The authorization code is invalid, expired, or already used.");
  }
  const used = await prisma.mcpOAuthAuthorizationCode.updateMany({
    where: { codeHash, consumedAt: null, expiresAt: { gt: now } },
    data: { consumedAt: now },
  });
  if (used.count !== 1 || !(await userHasSeoAccess(authorization.userId))) {
    return tokenError("invalid_grant", "The authorization is no longer valid for this account.");
  }

  const refreshToken = hasOAuthScope(authorization.scope, "offline_access") ? randomOpaqueToken("mcp_refresh_") : undefined;
  if (refreshToken) {
    await prisma.mcpOAuthRefreshToken.create({
      data: {
        tokenHash: hashOpaqueToken(refreshToken),
        clientId,
        userId: authorization.userId,
        scope: authorization.scope,
        resource: authorization.resource,
        expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      },
    });
  }
  return NextResponse.json(encodeTokenResponse({
    userId: authorization.userId.toString(),
    clientId,
    scope: authorization.scope,
    resource: authorization.resource,
    refreshToken,
  }), { headers: { "Cache-Control": "no-store", Pragma: "no-cache" } });
}

async function refreshAccessToken(form: URLSearchParams) {
  const clientId = form.get("client_id") || "";
  const rawToken = form.get("refresh_token") || "";
  if (!validateClientId(clientId) || !rawToken || form.get("resource") !== MCP_OAUTH_RESOURCE) {
    return tokenError("invalid_request", "A valid refresh token, client id, and resource are required.");
  }
  const client = await prisma.mcpOAuthClient.findUnique({ where: { clientId } });
  if (!client || client.tokenEndpointAuthMethod !== "none") return tokenError("invalid_client", "The OAuth client is invalid.");

  const tokenHash = hashOpaqueToken(rawToken);
  const stored = await prisma.mcpOAuthRefreshToken.findUnique({ where: { tokenHash } });
  const now = new Date();
  if (!stored || stored.clientId !== clientId || stored.resource !== MCP_OAUTH_RESOURCE || stored.expiresAt <= now) {
    return tokenError("invalid_grant", "The refresh token is invalid or expired.");
  }
  if (stored.revokedAt) {
    await prisma.mcpOAuthRefreshToken.updateMany({
      where: { clientId, userId: stored.userId, revokedAt: null },
      data: { revokedAt: now },
    });
    return tokenError("invalid_grant", "The refresh token was already used; reconnect the MCP client.");
  }
  const requestedScope = form.get("scope") ? parseOAuthScope(form.get("scope")) : stored.scope;
  const storedScopes = new Set(stored.scope.split(" "));
  if (requestedScope.split(" ").some((scope) => !storedScopes.has(scope))) {
    return tokenError("invalid_scope", "A refresh request cannot add permissions.");
  }
  if (!(await userHasSeoAccess(stored.userId))) {
    await prisma.mcpOAuthRefreshToken.updateMany({
      where: { clientId, userId: stored.userId, revokedAt: null },
      data: { revokedAt: now },
    });
    return tokenError("invalid_grant", "The account no longer has SEO access.");
  }

  const nextRefreshToken = hasOAuthScope(requestedScope, "offline_access") ? randomOpaqueToken("mcp_refresh_") : undefined;
  try {
    await prisma.$transaction(async (tx) => {
      const rotation = await tx.mcpOAuthRefreshToken.updateMany({
        where: { tokenHash, revokedAt: null, expiresAt: { gt: now } },
        data: { revokedAt: now },
      });
      if (rotation.count !== 1) throw new Error("invalid_grant");
      if (nextRefreshToken) {
        await tx.mcpOAuthRefreshToken.create({
          data: {
            tokenHash: hashOpaqueToken(nextRefreshToken),
            clientId,
            userId: stored.userId,
            scope: requestedScope,
            resource: stored.resource,
            expiresAt: stored.expiresAt,
          },
        });
      }
    });
  } catch {
    return tokenError("invalid_grant", "The refresh token could not be rotated; reconnect the MCP client.");
  }
  return NextResponse.json(encodeTokenResponse({
    userId: stored.userId.toString(),
    clientId,
    scope: requestedScope,
    resource: stored.resource,
    refreshToken: nextRefreshToken,
  }), { headers: { "Cache-Control": "no-store", Pragma: "no-cache" } });
}

export async function POST(request: Request) {
  if (process.env.SEO_MCP_AUTH_MODE !== "oauth" || !process.env.MCP_OAUTH_ISSUER || Buffer.byteLength(process.env.MCP_OAUTH_SECRET || "") < 32) {
    return tokenError("server_error", "MCP OAuth is not configured.", 503);
  }
  const contentType = request.headers.get("content-type") || "";
  if (!contentType.toLowerCase().includes("application/x-www-form-urlencoded")) {
    return tokenError("invalid_request", "Use application/x-www-form-urlencoded.");
  }
  try {
    const form = new URLSearchParams(await request.text());
    if (form.has("client_secret") || form.has("client_assertion")) {
      return tokenError("invalid_client", "This is a public OAuth client; client secrets are not accepted.");
    }
    const grantType = form.get("grant_type");
    if (grantType === "authorization_code") return await exchangeAuthorizationCode(form);
    if (grantType === "refresh_token") return await refreshAccessToken(form);
    return tokenError("unsupported_grant_type", "Use authorization_code or refresh_token.");
  } catch {
    return tokenError("server_error", "The token request could not be completed.", 500);
  }
}
