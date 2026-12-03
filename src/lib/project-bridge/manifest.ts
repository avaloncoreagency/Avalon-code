import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { BRIDGE_LIMITS } from "./policy";

type File = { path: string; sha256: string; size: number };

/** PostgREST caps rows per request. A sealed version is recoverable only with its entire manifest. */
export async function loadVersionManifest(db: SupabaseClient, versionId: string, count: number): Promise<File[] | null> {
  if (!Number.isInteger(count) || count < 1 || count > BRIDGE_LIMITS.entries) return null;
  const pageSize = 250;
  const files: File[] = [];
  for (let start = 0; start < count; start += pageSize) {
    const end = Math.min(start + pageSize, count);
    const page = await db.from("os_project_files").select("path,sha256,size").eq("version_id", versionId)
      .order("path").range(start,end-1);
    if (page.error || page.data?.length !== end-start) return null;
    files.push(...page.data);
  }
  return files;
}
