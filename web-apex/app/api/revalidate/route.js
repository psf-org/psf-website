import { revalidatePath, revalidateTag } from "next/cache";
import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request) {
  const secret = request.headers.get("x-revalidate-secret");
  if (!secret || secret !== process.env.REVALIDATE_SECRET) {
    return NextResponse.json(
      { ok: false, error: "unauthorized" },
      { status: 401 },
    );
  }

  let body = {};
  try {
    body = await request.json();
  } catch {
    body = {};
  }

  const { path, paths, tag } = body;
  const done = [];

  if (Array.isArray(paths)) {
    for (const p of paths) {
      if (typeof p === "string" && p.startsWith("/")) {
        revalidatePath(p);
        done.push(p);
      }
    }
  }
  if (typeof path === "string" && path.startsWith("/")) {
    revalidatePath(path);
    done.push(path);
  }
  if (typeof tag === "string" && tag) {
    revalidateTag(tag);
    done.push(`tag:${tag}`);
  }

  if (done.length === 0) {
    return NextResponse.json(
      { ok: false, error: "no valid path/paths/tag" },
      { status: 400 },
    );
  }
  return NextResponse.json({ ok: true, revalidated: done, now: Date.now() });
}
