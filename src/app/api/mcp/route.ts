import { createMcpHandler, withMcpAuth } from "mcp-handler";
import { METADATA_PATH, verifyMcpToken } from "@/modules/mcp/auth";
import { INSTRUCTIONS, registerTools } from "@/modules/mcp/tools";

// Servidor MCP: lo llama Claude con el token de cada integrante (ver README, "Conector de Claude").

const mcp = createMcpHandler(registerTools, {
  serverInfo: { name: "Pulleys OS", version: "1.0.0" },
  instructions: INSTRUCTIONS,
  maxSubscriptions: 0,
});

const handler = withMcpAuth(mcp, verifyMcpToken, { required: true, resourceMetadataPath: METADATA_PATH });

export { handler as GET, handler as POST, handler as DELETE };
