import { timingSafeEqual } from "node:crypto";
import { revalidatePath, revalidateTag } from "next/cache";
import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const TAG = /^[a-z0-9][a-z0-9-]{0,99}$/;

function authorized(header) {
  const secret = process.env.REVALIDATE_SECRET || "";
  if (!secret || !header) return false;
  const a = Buffer.from(header);
  const b = Buffer.from(secret);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function POST(request) {
  if (!authorized(request.headers.get("x-revalidate-secret"))) {
    return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  }
  const body = await request.json().catch(() => ({}));
  const tags = [...(Array.isArray(body.tags) ? body.tags : []), body.tag].filter((t) => typeof t === "string" && TAG.test(t));
  const paths = [...(Array.isArray(body.paths) ? body.paths : []), body.path].filter(
    (p) => typeof p === "string" && p.startsWith("/") && !p.startsWith("//"),
  );
  if (!tags.length && !paths.length) {
    return NextResponse.json({ ok: false, error: "no valid tags or paths" }, { status: 400 });
  }
  tags.forEach((t) => revalidateTag(t));
  paths.forEach((p) => revalidatePath(p));
  return NextResponse.json({ ok: true, tags, paths, now: Date.now() });
}
