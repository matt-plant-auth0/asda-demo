import { createMcpHandler, withMcpAuth } from "mcp-handler";

import { MCP_SCOPES, verifyMcpToken } from "@/lib/mcp/auth";
import { registerTools } from "@/lib/mcp/server";

export const maxDuration = 30;

const handler = createMcpHandler(registerTools, {
  serverInfo: { name: "asda-shopping-mcp", version: "1.0.0" }
});

const authed = withMcpAuth(handler, verifyMcpToken, {
  required: true,
  requiredScopes: MCP_SCOPES,
  resourceMetadataPath: "/.well-known/oauth-protected-resource/mcp"
});

export { authed as GET, authed as POST };
