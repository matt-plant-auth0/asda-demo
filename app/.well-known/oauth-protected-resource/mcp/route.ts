import { metadataCorsOptionsRequestHandler, protectedResourceHandler } from "mcp-handler";

import { issuer, mcpAudience } from "@/lib/mcp/auth";

// RFC 9728 Protected Resource Metadata: tells MCP clients (e.g. ChatGPT) which authorization server to use.
const handler = (req: Request) =>
  protectedResourceHandler({
    authServerUrls: [issuer()],
    resourceUrl: mcpAudience(process.env.APP_BASE_URL ?? new URL(req.url).origin)
  })(req);

export { handler as GET };
export const OPTIONS = metadataCorsOptionsRequestHandler();
