import { MCP_OAUTH_ISSUER, MCP_OAUTH_RESOURCE } from "@/lib/mcpOAuth";

export function protectedResourceMetadata() {
  return {
    resource: MCP_OAUTH_RESOURCE,
    authorization_servers: [MCP_OAUTH_ISSUER],
    scopes_supported: ["seo:read", "seo:write", "offline_access"],
  };
}

export function authorizationServerMetadata() {
  return {
    issuer: MCP_OAUTH_ISSUER,
    // The browser-facing endpoint must render the login and consent UI.
    authorization_endpoint: `${MCP_OAUTH_ISSUER}/mcp-authorize`,
    token_endpoint: `${MCP_OAUTH_ISSUER}/api/mcp/oauth/token`,
    registration_endpoint: `${MCP_OAUTH_ISSUER}/api/mcp/oauth/register`,
    response_types_supported: ["code"],
    response_modes_supported: ["query"],
    grant_types_supported: ["authorization_code", "refresh_token"],
    token_endpoint_auth_methods_supported: ["none"],
    code_challenge_methods_supported: ["S256"],
    scopes_supported: ["seo:read", "seo:write", "offline_access"],
    // We accept the RFC 8707 resource indicator and bind it to the token audience.
    resource_parameter_supported: true,
    authorization_response_iss_parameter_supported: true,
  };
}
