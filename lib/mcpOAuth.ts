import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";

export const MCP_OAUTH_ISSUER = (process.env.MCP_OAUTH_ISSUER || "https://nityagro.com").replace(/\/+$/, "");
export const MCP_OAUTH_RESOURCE = process.env.MCP_OAUTH_RESOURCE || "https://nityagro.com/api/mcp/seo";
export const MCP_OAUTH_SCOPES = ["seo:read", "seo:write", "offline_access"] as const;

export function hashOpaqueToken(value: string) {
  return createHash("sha256").update(value).digest("hex");
}

export function randomOpaqueToken(prefix = "") {
  return `${prefix}${randomBytes(32).toString("base64url")}`;
}

function base64url(value: string | Buffer) {
  return Buffer.from(value).toString("base64url");
}

function oauthSecret() {
  const secret = process.env.MCP_OAUTH_SECRET;
  if (!secret || Buffer.byteLength(secret) < 32) {
    throw new Error("MCP_OAUTH_SECRET must contain at least 32 bytes.");
  }
  return secret;
}

function sign(value: string) {
  return createHmac("sha256", oauthSecret()).update(value).digest("base64url");
}

export type McpAccessClaims = {
  sub: string;
  iss: string;
  aud: string;
  scope: string;
  iat: number;
  exp: number;
  jti: string;
};

export function createAccessToken(userId: string, scope: string, resource = MCP_OAUTH_RESOURCE) {
  const now = Math.floor(Date.now() / 1000);
  const header = base64url(JSON.stringify({ alg: "HS256", typ: "JWT" }));
  const claims: McpAccessClaims = {
    sub: userId,
    iss: MCP_OAUTH_ISSUER,
    aud: resource,
    scope,
    iat: now,
    exp: now + 600,
    jti: randomBytes(16).toString("hex"),
  };
  const payload = base64url(JSON.stringify(claims));
  const content = `${header}.${payload}`;
  return { accessToken: `${content}.${sign(content)}`, expiresIn: 600 };
}

export function verifyAccessToken(token: string, resource = MCP_OAUTH_RESOURCE): McpAccessClaims | null {
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const [encodedHeader, encodedPayload, signature] = parts;
  let header: { alg?: string; typ?: string };
  let claims: McpAccessClaims;
  try {
    header = JSON.parse(Buffer.from(encodedHeader, "base64url").toString("utf8"));
    claims = JSON.parse(Buffer.from(encodedPayload, "base64url").toString("utf8"));
  } catch {
    return null;
  }
  if (header.alg !== "HS256" || header.typ !== "JWT") return null;
  let expected: string;
  try {
    expected = sign(`${encodedHeader}.${encodedPayload}`);
  } catch {
    return null;
  }
  const actualBytes = Buffer.from(signature);
  const expectedBytes = Buffer.from(expected);
  if (actualBytes.length !== expectedBytes.length || !timingSafeEqual(actualBytes, expectedBytes)) return null;
  const now = Math.floor(Date.now() / 1000);
  if (
    claims.iss !== MCP_OAUTH_ISSUER ||
    claims.aud !== resource ||
    !/^\d+$/.test(claims.sub || "") ||
    !Number.isInteger(claims.exp) || claims.exp <= now ||
    !Number.isInteger(claims.iat) || claims.iat > now + 30 ||
    typeof claims.scope !== "string" ||
    typeof claims.jti !== "string"
  ) return null;
  return claims;
}

export function parseOAuthScope(value: string | null | undefined) {
  const scopes = [...new Set(String(value || "seo:read").trim().split(/\s+/).filter(Boolean))];
  if (!scopes.length || scopes.some((scope) => !MCP_OAUTH_SCOPES.includes(scope as (typeof MCP_OAUTH_SCOPES)[number]))) {
    throw new Error("Requested OAuth scope is not supported.");
  }
  if (scopes.includes("seo:write") && !scopes.includes("seo:read")) scopes.unshift("seo:read");
  return scopes.sort().join(" ");
}

export function hasOAuthScope(scope: string, required: string) {
  return new Set(scope.split(/\s+/).filter(Boolean)).has(required);
}

export function pkceChallengeMatches(verifier: string, challenge: string) {
  if (verifier.length < 43 || verifier.length > 128 || !/^[A-Za-z0-9._~-]+$/.test(verifier)) return false;
  const actual = createHash("sha256").update(verifier).digest("base64url");
  const a = Buffer.from(actual);
  const b = Buffer.from(challenge);
  return a.length === b.length && timingSafeEqual(a, b);
}
