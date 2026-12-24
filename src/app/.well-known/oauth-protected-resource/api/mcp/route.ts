import { env } from "@/lib/env";
import { MCP_PATH } from "@/modules/mcp/auth";

// Le dice a Claude dónde iniciar sesión: el servidor OAuth de Supabase.
export async function GET(request: Request) {
  return Response.json({
    resource: `${new URL(request.url).origin}${MCP_PATH}`,
    resource_name: "Pulleys OS",
    authorization_servers: [`${env.supabaseUrl}/auth/v1`],
    scopes_supported: ["email"],
    bearer_methods_supported: ["header"],
  });
}
