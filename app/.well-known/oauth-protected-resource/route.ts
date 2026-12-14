import { generateProtectedResourceMetadata, metadataCorsOptionsRequestHandler } from "mcp-handler";

import { appOrigin, issuer, MCP_SCOPES, mcpAudience } from "@/lib/mcp/auth";

// RFC 9728 Protected Resource Metadata: tells MCP clients (e.g. ChatGPT) which authorization server to use
// and which scopes to request.
const handler = (req: Request) =>
  Response.json(
    generateProtectedResourceMetadata({
      authServerUrls: [issuer()],
      resourceUrl: mcpAudience(appOrigin(req)),
      additionalMetadata: { scopes_supported: MCP_SCOPES, resource_name: "ASDA Shopping MCP Server" }
    }),
    { headers: { "access-control-allow-origin": "*", "cache-control": "max-age=3600" } }
  );

export { handler as GET };
export const OPTIONS = metadataCorsOptionsRequestHandler();
