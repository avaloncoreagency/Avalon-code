/** Exact private export manifest verification. A self-consistent manifest is not proof of its provenance:
 * an independently retained original archive SHA-256 is still required to authenticate a backup.
 */
import { createHash } from "node:crypto";
import type { ZipEntry } from "./zip";

export const EXPORT_MANIFEST = "AVALON_EXPORT.json";
export const EXPORT_MANIFEST_LIMIT = 1024 * 1024;
type FileDigest = { path: string; sha256: string; size: number };
type ExportManifest = {
  format: "avalon-library-export/1";
  project: { id: string };
  version: { id: string; number: number; content_digest: string };
  files: FileDigest[];
};
const hex = (value: unknown): value is string => typeof value === "string" && /^[a-f0-9]{64}$/.test(value);
export const fileDigest = (bytes: Uint8Array) => createHash("sha256").update(bytes).digest("hex");
export const contentDigest = (files: readonly Pick<FileDigest, "path" | "sha256">[]) =>
  createHash("sha256").update([...files].sort((a,b) => a.path < b.path ? -1 : a.path > b.path ? 1 : 0)
    .map(file => file.path + "\0" + file.sha256).join("\n")).digest("hex");
export const isExportManifestPath = (path: string) => path.toLowerCase() === EXPORT_MANIFEST.toLowerCase();

function object(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

/** Verify every file, reject extra/duplicate files and check the canonical manifest digest. */
export function verifyExportEntries(entries: readonly ZipEntry[]): { manifest: ExportManifest; entries: ZipEntry[] } {
  const metadata = entries.find(file => file.path === EXPORT_MANIFEST);
  if (!metadata || metadata.bytes.length > EXPORT_MANIFEST_LIMIT) throw Error("missing_or_large_manifest");
  let raw: unknown;
  try { raw = JSON.parse(new TextDecoder("utf-8", {fatal:true}).decode(metadata.bytes)); }
  catch { throw Error("invalid_manifest"); }
  if (!object(raw) || raw.format !== "avalon-library-export/1" || !object(raw.project) ||
      typeof raw.project.id !== "string" || !raw.project.id ||
      !object(raw.version) || typeof raw.version.id !== "string" || !raw.version.id ||
      typeof raw.version.number !== "number" || !Number.isSafeInteger(raw.version.number) || raw.version.number < 1 ||
      !hex(raw.version.content_digest) || !Array.isArray(raw.files)) throw Error("invalid_manifest");
  const source = entries.filter(file => !isExportManifestPath(file.path));
  if (!source.length || entries.length !== source.length + 1 || raw.files.length !== source.length) throw Error("invalid_manifest");
  const byPath = new Map(source.map(file => [file.path, file.bytes]));
  if (byPath.size !== source.length) throw Error("invalid_manifest");
  const files: FileDigest[] = [];
  for (const row of raw.files as unknown[]) {
    if (!object(row) || typeof row.path !== "string" || !hex(row.sha256) ||
        typeof row.size !== "number" || !Number.isSafeInteger(row.size) || row.size < 0) throw Error("invalid_manifest");
    const bytes = byPath.get(row.path);
    if (!bytes || bytes.length !== row.size || fileDigest(bytes) !== row.sha256) throw Error("file_integrity_mismatch");
    byPath.delete(row.path);
    files.push({path:row.path, size:row.size, sha256:row.sha256});
  }
  if (byPath.size || contentDigest(files) !== raw.version.content_digest) throw Error("manifest_digest_mismatch");
  return {entries:source, manifest:{
    format:"avalon-library-export/1", project:{id:raw.project.id},
    version:{id:raw.version.id,number:raw.version.number,content_digest:raw.version.content_digest}, files,
  }};
}
