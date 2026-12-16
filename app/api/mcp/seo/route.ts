import { createHash, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSeoPage, normalizeSeoPath, PUBLIC_SEO_ROUTES } from "@/lib/seo";
import { canAccessAdminPermission } from "@/lib/adminPermissions";
import { hasOAuthScope, MCP_OAUTH_ISSUER, MCP_OAUTH_RESOURCE, verifyAccessToken } from "@/lib/mcpOAuth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const PROTOCOL_VERSION = "2026-07-28";
const LEGACY_PROTOCOL_VERSION = "2025-11-25";
const MAX_BODY_LENGTH = 256_000;

type JsonRpcRequest = {
  jsonrpc?: string;
  id?: string | number | null;
  method?: string;
  params?: Record<string, unknown>;
};

const readTools = [
  {
    name: "seo_list_pages",
    description: "List Nityagro public page SEO settings and their publish/indexing status.",
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    inputSchema: {
      type: "object",
      properties: {
        search: { type: "string", description: "Optional URL or title search." },
        status: { type: "string", enum: ["published", "draft", "archived"] },
      },
      additionalProperties: false,
    },
  },
  {
    name: "seo_get_page",
    description: "Read the SEO metadata currently effective for one Nityagro page URL.",
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    inputSchema: {
      type: "object",
      properties: { path: { type: "string", description: "Site path, for example /about or /products/224." } },
      required: ["path"],
      additionalProperties: false,
    },
  },
];

const writeTool = {
  name: "seo_update_page",
  description: "Create or update SEO metadata for a Nityagro page. Publish status changes are applied immediately.",
  annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  inputSchema: {
    type: "object",
    properties: {
      path: { type: "string", description: "Existing site path, for example /about." },
      pageType: { type: "string", enum: ["website", "product", "category", "article", "faq", "policy"] },
      status: { type: "string", enum: ["published", "draft", "archived"] },
      seoTitle: { type: "string", maxLength: 255 },
      seoDescription: { type: "string", maxLength: 2000 },
      focusKeyword: { type: "string", maxLength: 255 },
      keywords: { type: "string", maxLength: 2000 },
      canonicalUrl: { type: "string", maxLength: 2048 },
      noIndex: { type: "boolean" },
      noFollow: { type: "boolean" },
      openGraphTitle: { type: "string", maxLength: 255 },
      openGraphDescription: { type: "string", maxLength: 2000 },
      openGraphImage: { type: "string", maxLength: 2048 },
      twitterCard: { type: "string", enum: ["summary", "summary_large_image"] },
      schemaJson: { type: "string", description: "Optional JSON-LD object encoded as a JSON string." },
    },
    required: ["path"],
    additionalProperties: false,
  },
};

function safeEqual(provided: string, expected: string) {
  const providedHash = createHash("sha256").update(provided).digest();
  const expectedHash = createHash("sha256").update(expected).digest();
  return timingSafeEqual(providedHash, expectedHash) && provided.length === expected.length;
}

function isAuthorized(request: Request) {
  const expected = process.env.SEO_MCP_API_KEY;
  const authorization = request.headers.get("authorization") || "";
  const provided = authorization.startsWith("Bearer ") ? authorization.slice(7).trim() : "";
  return Boolean(expected && provided && safeEqual(provided, expected));
}

function writeEnabled() {
  const mode = process.env.SEO_MCP_AUTH_MODE || "bearer";
  if (mode === "oauth") return Buffer.byteLength(process.env.MCP_OAUTH_SECRET || "") >= 32 && process.env.SEO_MCP_WRITE_ENABLED === "true";
  if (mode === "bearer") return Boolean(process.env.SEO_MCP_API_KEY) && process.env.SEO_MCP_WRITE_ENABLED === "true";
  return false;
}

function validOrigin(request: Request) {
  const origin = request.headers.get("origin");
  if (!origin) return true;
  const allowed = new Set([new URL(request.url).origin, MCP_OAUTH_ISSUER]);
  for (const value of (process.env.SEO_MCP_ALLOWED_ORIGINS || "").split(",")) {
    const trimmed = value.trim();
    if (trimmed) allowed.add(trimmed);
  }
  if (allowed.has(origin)) return true;
  // ChatGPT may send its generated connector origin for remote MCP calls.
  try {
    const parsed = new URL(origin);
    return parsed.protocol === "https:" && (parsed.hostname === "chatgpt.com" || parsed.hostname.endsWith(".chatgpt.com") || parsed.hostname === "chat.openai.com" || parsed.hostname.endsWith(".chat.openai.com"));
  } catch {
    return false;
  }
}

function response(body: unknown, status = 200, protocolVersion = PROTOCOL_VERSION, extraHeaders: Record<string, string> = {}) {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "no-store", "MCP-Protocol-Version": protocolVersion, ...extraHeaders },
  });
}

function rpcError(id: JsonRpcRequest["id"], code: number, message: string, status = 200, protocolVersion = PROTOCOL_VERSION) {
  return response({ jsonrpc: "2.0", id: id ?? null, error: { code, message } }, status, protocolVersion);
}

function toolResult(value: unknown, modern: boolean) {
  const serialized = JSON.stringify(value, null, 2);
  return {
    ...(modern ? { resultType: "complete" } : {}),
    content: [{ type: "text", text: serialized }],
    ...(!modern ? { structuredContent: value } : {}),
    ...(modern ? { _meta: { "io.modelcontextprotocol/serverInfo": { name: "nityagro-seo", version: "1.0.0" } } } : {}),
  };
}

function readString(value: unknown, name: string, maxLength: number) {
  if (value === undefined) return undefined;
  if (typeof value !== "string") throw new Error(`${name} must be text.`);
  const trimmed = value.trim();
  if (trimmed.length > maxLength) throw new Error(`${name} must be ${maxLength} characters or fewer.`);
  return trimmed || null;
}

function readUrl(value: unknown, name: string) {
  const text = readString(value, name, 2048);
  if (text == null || text === undefined) return text;
  if (text.startsWith("/") && !text.startsWith("//")) return text;
  const url = new URL(text);
  if (!["https:", "http:"].includes(url.protocol) || url.username || url.password) {
    throw new Error(`${name} must be an HTTP(S) URL or a site-relative path.`);
  }
  return url.toString();
}

async function listPages(args: Record<string, unknown>, publicOnly: boolean) {
  const saved = await prisma.seoPage.findMany({ orderBy: { updatedAt: "desc" } });
  const byPath = new Map(saved.map((page) => [page.path, page]));
  const knownPaths = new Set<string>(PUBLIC_SEO_ROUTES.map((route) => route.path));
  const entries = [
    ...PUBLIC_SEO_ROUTES.map((route) => {
      const page = byPath.get(route.path);
      return {
        path: route.path,
        title: page?.seoTitle || route.title,
        status: page?.status || "published",
        pageType: page?.pageType || route.pageType,
        seoTitle: page?.seoTitle || route.title,
        seoDescription: page?.seoDescription || route.description,
        noIndex: page?.noIndex || false,
        noFollow: page?.noFollow || false,
        isOverride: Boolean(page),
        updatedAt: page?.updatedAt.toISOString() || null,
      };
    }),
    ...saved.filter((page) => !knownPaths.has(page.path)).map((page) => ({
      path: page.path,
      title: page.seoTitle || page.path,
      status: page.status,
      pageType: page.pageType,
      seoTitle: page.seoTitle,
      seoDescription: page.seoDescription,
      noIndex: page.noIndex,
      noFollow: page.noFollow,
      isOverride: true,
      updatedAt: page.updatedAt.toISOString(),
    })),
  ];
  const term = typeof args.search === "string" ? args.search.trim().toLowerCase() : "";
  const status = args.status;
  return entries.filter((page) =>
    (!publicOnly || page.status === "published") &&
    (!term || `${page.path} ${page.title}`.toLowerCase().includes(term)) &&
    (status === undefined || status === page.status),
  );
}

async function updatePage(args: Record<string, unknown>, actorUserId?: string) {
  if (typeof args.path !== "string") throw new Error("path is required.");
  const path = normalizeSeoPath(args.path);
  const existing = await prisma.seoPage.findUnique({ where: { path } });
  const data: Record<string, unknown> = {};
  const enums: Record<string, string[]> = {
    pageType: ["website", "product", "category", "article", "faq", "policy"],
    status: ["published", "draft", "archived"],
    twitterCard: ["summary", "summary_large_image"],
  };
  for (const [key, allowed] of Object.entries(enums)) {
    const value = args[key];
    if (value === undefined) continue;
    if (typeof value !== "string" || !allowed.includes(value)) throw new Error(`${key} has an unsupported value.`);
    data[key] = value;
  }
  const textFields: Record<string, number> = {
    seoTitle: 255,
    seoDescription: 2000,
    focusKeyword: 255,
    keywords: 2000,
    openGraphTitle: 255,
    openGraphDescription: 2000,
  };
  for (const [key, limit] of Object.entries(textFields)) {
    if (args[key] !== undefined) data[key] = readString(args[key], key, limit);
  }
  if (args.canonicalUrl !== undefined) data.canonicalUrl = readUrl(args.canonicalUrl, "canonicalUrl");
  if (args.openGraphImage !== undefined) data.openGraphImage = readUrl(args.openGraphImage, "openGraphImage");
  for (const key of ["noIndex", "noFollow"] as const) {
    if (args[key] !== undefined) {
      if (typeof args[key] !== "boolean") throw new Error(`${key} must be true or false.`);
      data[key] = args[key];
    }
  }
  if (args.schemaJson !== undefined) {
    if (typeof args.schemaJson !== "string" || args.schemaJson.length > 200_000) throw new Error("schemaJson must be a JSON string no larger than 200,000 characters.");
    if (!args.schemaJson.trim()) data.schemaJson = null;
    else {
      const schema = JSON.parse(args.schemaJson);
      if (!schema || typeof schema !== "object" || Array.isArray(schema)) throw new Error("schemaJson must contain one JSON object.");
      data.schemaJson = JSON.stringify(schema);
    }
  }
  if (!existing) {
    data.pageType ??= "website";
    data.status ??= "draft";
  }
  const page = await prisma.$transaction(async (tx) => {
    const saved = await tx.seoPage.upsert({
      where: { path },
      create: { path, ...data } as Parameters<typeof prisma.seoPage.create>[0]["data"],
      update: data as Parameters<typeof prisma.seoPage.update>[0]["data"],
    });
    if (actorUserId) {
      await tx.auditLog.create({
        data: {
          userId: BigInt(actorUserId),
          action: "SEO_MCP_UPDATE",
          description: `MCP SEO update ${path} [${saved.status}]`.slice(0, 190),
        },
      });
    }
    return saved;
  });
  return { path: page.path, status: page.status, seoTitle: page.seoTitle, updatedAt: page.updatedAt.toISOString() };
}

async function callTool(name: string, args: Record<string, unknown>, modern: boolean, actorUserId?: string) {
  const publicOnly = process.env.SEO_MCP_AUTH_MODE === "none";
  if (name === "seo_list_pages") return toolResult(await listPages(args, publicOnly), modern);
  if (name === "seo_get_page") {
    if (typeof args.path !== "string") throw new Error("path is required.");
    const path = normalizeSeoPath(args.path);
    const page = await getSeoPage(path);
    if (!page) throw new Error(`No Nityagro page was found for ${path}.`);
    if (publicOnly && page.status !== "published") throw new Error("Only published page metadata is available in no-auth mode.");
    const publicPage = publicOnly
      ? {
          path: page.path,
          status: page.status,
          pageType: page.pageType,
          title: page.seoTitle || page.fallbackTitle,
          description: page.seoDescription || page.fallbackDescription,
          seoTitle: page.seoTitle,
          seoDescription: page.seoDescription,
          keywords: page.keywords,
          canonicalUrl: page.canonicalUrl,
          noIndex: page.noIndex,
          noFollow: page.noFollow,
          openGraphTitle: page.openGraphTitle,
          openGraphDescription: page.openGraphDescription,
          openGraphImage: page.openGraphImage,
          twitterCard: page.twitterCard,
          schemaJson: page.schemaJson,
        }
      : { ...page, title: page.seoTitle || page.fallbackTitle, description: page.seoDescription || page.fallbackDescription };
    return toolResult(publicPage, modern);
  }
  if (name === "seo_update_page" && writeEnabled()) {
    return toolResult(await updatePage(args, actorUserId), modern);
  }
  throw new Error(`Unknown or disabled SEO tool: ${name}`);
}

function getToolDefinitions() {
  const tools = [...readTools, ...(writeEnabled() ? [writeTool] : [])];
  if (process.env.SEO_MCP_AUTH_MODE !== "oauth") return tools;
  return tools.map((tool) => ({
    ...tool,
    securitySchemes: [{ type: "oauth2", scopes: [tool.name === "seo_update_page" ? "seo:write" : "seo:read"] }],
  }));
}

function oauthChallenge(scope: string) {
  return `Bearer resource_metadata="${MCP_OAUTH_ISSUER}/.well-known/oauth-protected-resource", scope="${scope}", error="invalid_token"`;
}

function oauthHttpUnauthorized(scope: string) {
  return new NextResponse(null, {
    status: 401,
    headers: {
      "Cache-Control": "no-store",
      "WWW-Authenticate": oauthChallenge(scope),
    },
  });
}

async function oauthToolUser(request: Request, requiredScope: string) {
  const header = request.headers.get("authorization") || "";
  const token = header.startsWith("Bearer ") ? header.slice(7).trim() : "";
  if (!token) return null;
  const claims = verifyAccessToken(token, MCP_OAUTH_RESOURCE);
  if (!claims || !hasOAuthScope(claims.scope, requiredScope)) return null;
  const user = await prisma.users.findUnique({
    where: { userId: BigInt(claims.sub) },
    select: { role: true, rolePermission: true, status: true },
  });
  const adminRole = String(user?.role || "").trim().toUpperCase().includes("ADMIN");
  if (!user?.status || !adminRole || !canAccessAdminPermission(user.role, user.rolePermission, "seo")) return null;
  return { userId: claims.sub };
}

export async function POST(request: Request) {
  if (!validOrigin(request)) return NextResponse.json({ error: "Origin is not allowed." }, { status: 403 });
  const authMode = process.env.SEO_MCP_AUTH_MODE || "bearer";
  if (!new Set(["none", "bearer", "oauth"]).has(authMode)) {
    return NextResponse.json({ error: "SEO_MCP_AUTH_MODE must be none, bearer, or oauth." }, { status: 503 });
  }
  if (authMode === "bearer" && !process.env.SEO_MCP_API_KEY) {
    return NextResponse.json({ error: "Set SEO_MCP_API_KEY for bearer authentication." }, { status: 503 });
  }
  if (authMode === "oauth" && (!process.env.MCP_OAUTH_ISSUER || Buffer.byteLength(process.env.MCP_OAUTH_SECRET || "") < 32)) {
    return NextResponse.json({ error: "Set MCP_OAUTH_ISSUER and a 32-byte MCP_OAUTH_SECRET before enabling OAuth." }, { status: 503 });
  }
  if (authMode === "bearer" && !isAuthorized(request)) return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  if (authMode === "oauth" && !(await oauthToolUser(request, "seo:read"))) return oauthHttpUnauthorized("seo:read");

  const contentType = request.headers.get("content-type") || "";
  if (!contentType.toLowerCase().includes("application/json")) return NextResponse.json({ error: "Use application/json." }, { status: 415 });
  const accept = request.headers.get("accept") || "";
  if (!accept.includes("application/json") || !accept.includes("text/event-stream")) {
    return NextResponse.json({ error: "Accept must include application/json and text/event-stream." }, { status: 406 });
  }
  const declaredLength = Number(request.headers.get("content-length") || 0);
  if (declaredLength > MAX_BODY_LENGTH) return NextResponse.json({ error: "Request body is too large." }, { status: 413 });
  const reader = request.body?.getReader();
  if (!reader) return NextResponse.json({ error: "Request body is required." }, { status: 400 });
  const chunks: Uint8Array[] = [];
  let byteLength = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    byteLength += value.byteLength;
    if (byteLength > MAX_BODY_LENGTH) {
      await reader.cancel();
      return NextResponse.json({ error: "Request body is too large." }, { status: 413 });
    }
    chunks.push(value);
  }
  const body = new Uint8Array(byteLength);
  let offset = 0;
  for (const chunk of chunks) {
    body.set(chunk, offset);
    offset += chunk.byteLength;
  }
  const rawBody = new TextDecoder().decode(body);

  let rpc: JsonRpcRequest;
  try {
    rpc = JSON.parse(rawBody) as JsonRpcRequest;
  } catch {
    return rpcError(null, -32700, "Parse error", 400);
  }
  const id = rpc.id;
  if (rpc.jsonrpc !== "2.0" || typeof rpc.method !== "string" || id === null ||
      (id !== undefined && typeof id !== "string" && typeof id !== "number")) {
    return rpcError(id, -32600, "Invalid Request", 400);
  }
  const meta = rpc.params?._meta;
  const metaRecord = meta && typeof meta === "object" ? meta as Record<string, unknown> : null;
  const modernVersion = metaRecord?.["io.modelcontextprotocol/protocolVersion"];
  const modern = modernVersion === PROTOCOL_VERSION;
  let protocolVersion = modern ? PROTOCOL_VERSION : LEGACY_PROTOCOL_VERSION;
  if (modern) {
    const methodHeader = request.headers.get("mcp-method");
    const nameHeader = request.headers.get("mcp-name");
    if (request.headers.get("mcp-protocol-version") !== PROTOCOL_VERSION || methodHeader !== rpc.method ||
        (rpc.method === "tools/call" && (typeof rpc.params?.name !== "string" || nameHeader !== rpc.params.name))) {
      return rpcError(id, -32020, "MCP request headers do not match the request body.", 400, PROTOCOL_VERSION);
    }
  } else if (rpc.method !== "initialize") {
    const headerVersion = request.headers.get("mcp-protocol-version") || "2025-03-26";
    if (!["2025-03-26", "2025-06-18", LEGACY_PROTOCOL_VERSION].includes(headerVersion)) {
      return rpcError(id, -32022, "Unsupported protocol version.", 400, LEGACY_PROTOCOL_VERSION);
    }
    protocolVersion = headerVersion;
  }
  if (id === undefined) return new NextResponse(null, { status: 202, headers: { "Cache-Control": "no-store" } });

  try {
    if (rpc.method === "server/discover" && modern) {
      return response({
        jsonrpc: "2.0",
        id,
        result: {
          resultType: "complete",
          supportedVersions: [PROTOCOL_VERSION],
          capabilities: { tools: { listChanged: false } },
          _meta: { "io.modelcontextprotocol/serverInfo": { name: "nityagro-seo", version: "1.0.0" } },
          ttlMs: 300_000,
          cacheScope: "private",
        },
      }, 200, PROTOCOL_VERSION);
    }
    if (rpc.method === "initialize") {
      const requested = rpc.params?.protocolVersion;
      protocolVersion = ["2025-03-26", "2025-06-18", LEGACY_PROTOCOL_VERSION].includes(String(requested))
        ? String(requested)
        : LEGACY_PROTOCOL_VERSION;
      return response({
        jsonrpc: "2.0",
        id,
        result: {
          protocolVersion,
          capabilities: { tools: { listChanged: false } },
          serverInfo: { name: "nityagro-seo", version: "1.0.0" },
          instructions: "SEO tools for Nityagro public pages. Updates publish immediately when status is set to published.",
        },
      }, 200, protocolVersion);
    }
    if (rpc.method === "ping") return response({ jsonrpc: "2.0", id, result: modern ? { resultType: "complete" } : {} }, 200, protocolVersion);
    if (rpc.method === "tools/list") {
      return response({
        jsonrpc: "2.0",
        id,
        result: {
          ...(modern ? { resultType: "complete" } : {}),
          tools: getToolDefinitions(),
          ...(modern ? { ttlMs: 300_000, cacheScope: "private", _meta: { "io.modelcontextprotocol/serverInfo": { name: "nityagro-seo", version: "1.0.0" } } } : {}),
        },
      }, 200, protocolVersion);
    }
    if (rpc.method === "tools/call") {
      const params = rpc.params || {};
      if (typeof params.name !== "string") return rpcError(id, -32602, "Tool name is required.");
      const requiredScope = params.name === "seo_update_page" ? "seo:write" : "seo:read";
      let actorUserId: string | undefined;
      if (authMode === "oauth") {
        const actor = await oauthToolUser(request, requiredScope);
        if (!actor) return oauthHttpUnauthorized(requiredScope);
        actorUserId = actor.userId;
      }
      const args = params.arguments && typeof params.arguments === "object" && !Array.isArray(params.arguments)
        ? params.arguments as Record<string, unknown>
        : {};
      try {
        return response({ jsonrpc: "2.0", id, result: await callTool(params.name, args, modern, actorUserId) }, 200, protocolVersion);
      } catch (error) {
        const message = error instanceof Error ? error.message : "SEO tool failed.";
        return response({ jsonrpc: "2.0", id, result: { ...toolResult({ error: message }, modern), isError: true } }, 200, protocolVersion);
      }
    }
    return rpcError(id, -32601, `Method not found: ${rpc.method}`, 404, protocolVersion);
  } catch {
    return rpcError(id, -32603, "Internal error.", 500, protocolVersion);
  }
}

export async function GET(request: Request) {
  if (process.env.SEO_MCP_AUTH_MODE === "oauth" && process.env.MCP_OAUTH_ISSUER && Buffer.byteLength(process.env.MCP_OAUTH_SECRET || "") >= 32) {
    if (!(await oauthToolUser(request, "seo:read"))) return oauthHttpUnauthorized("seo:read");
  }
  return new NextResponse("MCP Streamable HTTP endpoint; send JSON-RPC requests with POST.", {
    status: 405,
    headers: { Allow: "POST", "Cache-Control": "no-store" },
  });
}
