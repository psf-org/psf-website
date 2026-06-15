import { logger } from "@/lib/logger";

export async function GET() {
  const apiBase =
    process.env.NEXT_PUBLIC_API_BASE_URL || "http://127.0.0.1:8000";
  try {
    const r = await fetch(`${apiBase}/api/v1/health/db`, { cache: "no-store" });
    const data = await r.json();
    logger.info({ apiBase, data }, "health.proxy.ok");
    return Response.json({
      web: "ok",
      api_proxy: data,
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    logger.error({ err: err.message }, "health.proxy.fail");
    return Response.json(
      { web: "ok", api_proxy: "unreachable", error: err.message },
      { status: 502 },
    );
  }
}
