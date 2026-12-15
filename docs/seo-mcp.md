# SEO Manager MCP connection

Nityagro exposes a stateless MCP Streamable HTTP endpoint for approved SEO clients:

```text
https://nityagro.com/api/mcp/seo
```

It implements the current MCP `2026-07-28` Streamable HTTP protocol and also accepts legacy `2025-11-25` clients. It has no access to orders, customer records, payments, or product inventory.

## Configure the server

For a ChatGPT connection, first deploy the app to a public HTTPS URL and set read-only mode in the server environment:

```dotenv
SEO_MCP_AUTH_MODE="none"
SEO_MCP_WRITE_ENABLED="false"
SEO_MCP_ALLOWED_ORIGINS="https://chatgpt.com,https://chat.openai.com"
```

In this mode, only published page metadata is exposed. Draft/archived metadata, editorial focus keywords, and all write tools are withheld. The website's page metadata is already public, but no-auth mode also allows clients to enumerate the published SEO inventory.

For another MCP client that supports static Bearer credentials, use the protected mode instead:

```dotenv
SEO_MCP_AUTH_MODE="bearer"
SEO_MCP_API_KEY="<private-random-secret>"
SEO_MCP_WRITE_ENABLED="false"
SEO_MCP_ALLOWED_ORIGINS=""
```

Generate the key with `openssl rand -hex 32`. Restart the Next.js server after changing environment variables. Keep write access disabled for read-only auditing. To allow SEO updates from a trusted Bearer-capable client, set `SEO_MCP_WRITE_ENABLED="true"` and restart. A published update affects live metadata immediately; draft and archived status cause noindex/nofollow metadata.

ChatGPT custom MCP connections currently support OAuth, no authentication, or OAuth/no-auth. They do not accept a fixed API key or Bearer token. Therefore connect ChatGPT using no-auth mode above, which is read-only. For ChatGPT write access, add an OAuth 2.1 provider and protect write tools with OAuth scopes; do not expose Bearer-key write access without an OAuth login flow.

If an MCP client sends an `Origin` header, it must match the request host or one of the exact comma-separated origins in `SEO_MCP_ALLOWED_ORIGINS`. In bearer mode, requests without an `Origin` header are allowed subject to the API key.

## Configure the MCP client

Use the endpoint above with **No authentication** for ChatGPT and leave write access disabled. For Bearer-capable MCP clients, configure HTTP header authentication:

```text
Authorization: Bearer <value of SEO_MCP_API_KEY>
```

The client must support MCP Streamable HTTP. Keep the bearer secret in its credential store, not in a prompt or SEO field. Use HTTPS for remote connections.

## Available tools

- `seo_list_pages`: list public page SEO status, title and indexing settings; accepts optional `search` and `status` filters.
- `seo_get_page`: read effective metadata for a route, for example `/about` or `/products/224`.
- `seo_update_page`: create or update SEO metadata. This tool is advertised only when `SEO_MCP_WRITE_ENABLED=true`.

The update tool supports page type/status, title, description, focus keyword, legacy keywords, canonical URL, robots directives, Open Graph/Twitter fields, and JSON-LD schema. It does not alter page body content.
