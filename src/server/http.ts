import { NextResponse } from "next/server";
import type { z } from "zod";
import { rateLimit } from "./rate-limit";

export function ok<T>(data: T, status = 200) {
  return NextResponse.json({ ok: true, data }, { status });
}

export function fail(status: number, code: string, extra: Record<string, unknown> = {}, headers?: HeadersInit) {
  return NextResponse.json({ ok: false, error: { code, ...extra } }, { status, headers });
}

export function validationError(error: z.ZodError) {
  const fields: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "_");
    fields[key] ??= issue.message;
  }
  return fail(400, "VALIDATION", { fields });
}

export async function readJson(req: Request): Promise<unknown> {
  try {
    return await req.json();
  } catch {
    return undefined;
  }
}

export function ipOf(req: Request): string {
  return req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || req.headers.get("x-real-ip") || "unknown";
}

/** Returns a 429 response when the caller is over the limit, otherwise null. */
export function limited(req: Request, bucket: string, max: number, windowMs: number) {
  const r = rateLimit(`${bucket}:${ipOf(req)}`, max, windowMs);
  if (r.ok) return null;
  return fail(429, "RATE_LIMITED", {}, { "Retry-After": String(Math.ceil(r.retryAfterMs / 1000)) });
}
