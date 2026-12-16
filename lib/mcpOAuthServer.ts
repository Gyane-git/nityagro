import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import { canAccessAdminPermission } from "@/lib/adminPermissions";
import { MCP_OAUTH_ISSUER, MCP_OAUTH_RESOURCE, parseOAuthScope } from "@/lib/mcpOAuth";

function isAdminRole(role: unknown) {
  return String(role || "").trim().toUpperCase().includes("ADMIN");
}

const CHATGPT_REDIRECTS = [
  { host: "chatgpt.com", path: /^\/connector\/oauth\/[A-Za-z0-9_-]+$/ },
  { host: "chatgpt.com", path: /^\/connector_platform_oauth_redirect$/ },
  { host: "chat.openai.com", path: /^\/connector\/oauth\/[A-Za-z0-9_-]+$/ },
  { host: "chat.openai.com", path: /^\/connector_platform_oauth_redirect$/ },
];

export function isAllowedChatGptRedirect(value: unknown): value is string {
  if (typeof value !== "string" || value.length > 2048) return false;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password && !url.search && !url.hash &&
      CHATGPT_REDIRECTS.some((candidate) => candidate.host === url.hostname && candidate.path.test(url.pathname));
  } catch {
    return false;
  }
}

export async function validateOAuthAuthorizationRequest(params: Record<string, string>) {
  const clientId = params.client_id || "";
  const redirectUri = params.redirect_uri || "";
  const state = params.state || "";
  const challenge = params.code_challenge || "";
  if (params.response_type !== "code") throw new Error("Only the authorization code response type is supported.");
  if (!clientId || !redirectUri || !state || state.length > 512) throw new Error("Required OAuth parameters are missing.");
  if (params.resource !== MCP_OAUTH_RESOURCE) throw new Error("The OAuth resource does not match this SEO MCP server.");
  if (params.code_challenge_method !== "S256" || !/^[A-Za-z0-9_-]{43}$/.test(challenge)) {
    throw new Error("OAuth PKCE with S256 is required.");
  }
  const client = await prisma.mcpOAuthClient.findUnique({ where: { clientId } });
  const redirectUris = Array.isArray(client?.redirectUris) ? client.redirectUris : [];
  if (!client || !redirectUris.includes(redirectUri)) throw new Error("The OAuth client or redirect URL is not registered.");
  const scope = parseOAuthScope(params.scope);
  if (!scope.split(" ").includes("seo:read")) throw new Error("The seo:read scope is required.");
  return {
    clientId,
    clientName: client.clientName || "MCP application",
    redirectUri,
    resource: MCP_OAUTH_RESOURCE,
    scope,
    state,
    codeChallenge: challenge,
  };
}

export async function currentOAuthUser() {
  try {
    const auth = await requireAuth();
    if (auth.type !== "ADMIN" || !/^\d+$/.test(auth.sub || "")) return { authenticated: false, user: null };
    const user = await prisma.users.findUnique({
      where: { userId: BigInt(auth.sub) },
      select: { userId: true, name: true, email: true, role: true, rolePermission: true, status: true },
    });
    return { authenticated: true, user: user?.status ? user : null };
  } catch {
    return { authenticated: false, user: null };
  }
}

export async function currentSeoAdmin() {
  const session = await currentOAuthUser();
  const user = session.user;
  if (!user || !isAdminRole(user.role) || !canAccessAdminPermission(user.role, user.rolePermission, "seo")) return null;
  return user;
}

export function authorizationRedirect(redirectUri: string, state: string, values: Record<string, string>) {
  const redirect = new URL(redirectUri);
  for (const [key, value] of Object.entries(values)) redirect.searchParams.set(key, value);
  redirect.searchParams.set("state", state);
  redirect.searchParams.set("iss", MCP_OAUTH_ISSUER);
  return redirect.toString();
}
