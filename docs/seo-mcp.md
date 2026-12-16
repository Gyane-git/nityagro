# SEO Manager MCP connection

Nityagro exposes a stateless MCP Streamable HTTP endpoint for approved SEO clients:

```text
https://nityagro.com/api/mcp/seo
```

It implements the current MCP `2026-07-28` Streamable HTTP protocol and also accepts legacy `2025-11-25` clients. It has no access to orders, customer records, payments, or product inventory.

## Configure the server

For ChatGPT read-only access, deploy the app to a public HTTPS URL and set:

```dotenv
SEO_MCP_AUTH_MODE="none"
SEO_MCP_WRITE_ENABLED="false"
SEO_MCP_ALLOWED_ORIGINS="https://chatgpt.com,https://chat.openai.com"
```

In this mode, only published page metadata is exposed. Draft/archived metadata, editorial focus keywords, and all write tools are withheld. The website's page metadata is already public, but no-auth mode also allows clients to enumerate the published SEO inventory.

For ChatGPT read/write access, run the OAuth migration (`npx prisma migrate deploy`) and set these production environment variables:

```dotenv
SEO_MCP_AUTH_MODE="oauth"
SEO_MCP_WRITE_ENABLED="true"
MCP_OAUTH_ISSUER="https://nityagro.com"
MCP_OAUTH_RESOURCE="https://nityagro.com/api/mcp/seo"
MCP_OAUTH_SECRET="<private-random-secret-at-least-32-bytes>"
SEO_MCP_ALLOWED_ORIGINS="https://chatgpt.com,https://chat.openai.com"
```

Generate the OAuth signing secret with `openssl rand -base64 48`. Restart the Next.js server after the migration and environment changes. OAuth uses the existing Nityagro admin account and asks the administrator to approve the requested SEO scopes. Every tool call checks the user’s active status and SEO Manager permission. Access tokens are short-lived; refresh tokens rotate and are revoked on reuse. OAuth SEO writes are recorded in the existing admin audit log.

For another MCP client that supports static Bearer credentials, set `SEO_MCP_AUTH_MODE="bearer"`, configure `SEO_MCP_API_KEY`, and only enable writes for trusted clients. ChatGPT custom MCP connections do not accept a fixed API key or Bearer token.

If an MCP client sends an `Origin` header, it must match the request host or one of the exact comma-separated origins in `SEO_MCP_ALLOWED_ORIGINS`. In bearer mode, requests without an `Origin` header are allowed subject to the API key.

## Configure the MCP client

Use the endpoint above with **OAuth** for ChatGPT. Once it connects, ChatGPT redirects the administrator to Nityagro sign-in and an SEO access approval page. For Bearer-capable MCP clients, configure HTTP header authentication:

```text
Authorization: Bearer <value of SEO_MCP_API_KEY>
```

The client must support MCP Streamable HTTP. Keep the bearer secret in its credential store, not in a prompt or SEO field. Use HTTPS for remote connections.

## Available tools

- `seo_list_pages`: list public page SEO status, title and indexing settings; accepts optional `search` and `status` filters.
- `seo_get_page`: read effective metadata for a route, for example `/about` or `/products/224`.
- `seo_update_page`: create or update SEO metadata. This tool is advertised only when `SEO_MCP_WRITE_ENABLED=true`.

The OAuth authorization screen requires an active Nityagro admin with the SEO Manager permission. It shows the app name and requested scopes before issuing a token. `seo:write` can immediately publish changes to live page metadata. The ChatGPT plugin must use OAuth authentication and refresh its discovered tool list after configuration.

The update tool supports page type/status, title, description, focus keyword, legacy keywords, canonical URL, robots directives, Open Graph/Twitter fields, and JSON-LD schema. It does not alter page body content.
