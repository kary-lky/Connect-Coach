import "server-only";
import { z } from "zod";
import { AppError, type ActionResult } from "./errors";

/**
 * Wraps a server action body: converts thrown AppErrors / Zod errors into a
 * serialisable ActionResult and hides unexpected errors from the client.
 */
export async function runAction<T>(fn: () => Promise<T>): Promise<ActionResult<T>> {
  try {
    const data = await fn();
    return { ok: true, data };
  } catch (e) {
    if (e instanceof AppError) return { ok: false, error: e.code };
    if (e instanceof z.ZodError) {
      const fieldErrors: Record<string, string[]> = {};
      for (const issue of e.issues) {
        const k = issue.path.join(".") || "_";
        (fieldErrors[k] ??= []).push(issue.message);
      }
      return { ok: false, error: "invalidInput", fieldErrors };
    }
    // Next.js uses thrown errors for redirect()/notFound(); let them through.
    if (e && typeof e === "object" && "digest" in e) throw e;
    console.error("[action] unexpected error", e);
    return { ok: false, error: "invalidInput" };
  }
}

/** Converts FormData to a plain object (files kept as File). */
export function formToObject(fd: FormData) {
  const out: Record<string, FormDataEntryValue | FormDataEntryValue[]> = {};
  for (const [k, v] of fd.entries()) {
    if (k.startsWith("$ACTION")) continue;
    const cur = out[k];
    if (cur === undefined) out[k] = v;
    else out[k] = Array.isArray(cur) ? [...cur, v] : [cur, v];
  }
  return out;
}
