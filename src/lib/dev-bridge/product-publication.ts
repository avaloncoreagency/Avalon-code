import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { verifyProductRepository } from "./product-repository";
import { matchGitHubArchive } from "./product-artifact";
import { contentDigest, fileDigest } from "../project-bridge/export-manifest";
import { loadVersionManifest } from "../project-bridge/manifest";
import { buildPreview } from "../project-bridge/preview";
import { supabaseStore } from "../project-bridge/supabase";

export async function checkProductPublication(db: SupabaseClient, project: string, version: string) {
  const [product, release, ref, review, recovery] = await Promise.all([
    db.from("os_projects").select("client_id").eq("id", project).maybeSingle(),
    db.from("os_project_versions").select("file_count,content_digest,entry_path,deployable").eq("id", version).eq("project_id", project).eq("sealed", true).maybeSingle(),
    db.from("os_project_source_refs").select("repository_id,branch,commit_sha,source_path,updated_at").eq("project_id", project).maybeSingle(),
    db.from("os_source_reviews").select("version_id").eq("version_id", version).eq("project_id", project).maybeSingle(),
    db.from("os_source_recoveries").select("id").eq("version_id", version).eq("project_id", project).limit(1).maybeSingle(),
  ]);
  if ([product, release, ref, review, recovery].some(item => item.error)) return "unavailable";
  if (!product.data?.client_id) return "client";
  if (!release.data || !review.data) return "source";
  if (!ref.data) return "repository";
  if (!recovery.data) return "recovery";
  if (release.data.deployable !== "static" || !release.data.entry_path) return "preview";
  const catalog = await db.from("os_dev_catalog").select("repository_slug,state")
    .eq("id", ref.data.repository_id).eq("kind", "repository").maybeSingle();
  const token = process.env.AVALON_PRODUCT_GITHUB_READ_TOKEN?.trim();
  if (catalog.error || !token) return "unavailable";
  if (!catalog.data?.repository_slug || catalog.data.state === "archived") return "repository";
  const git = await verifyProductRepository({
    slug: catalog.data.repository_slug, branch: ref.data.branch, commit: ref.data.commit_sha,
  }, process.env);
  if (git.state !== "verified" || !git.repository || !git.commitOnBranch) return "repository";
  if (git.access.miguel !== "ready" || git.access.samuel !== "ready") return "access";
  const artifact = await matchGitHubArchive(git.repository.slug, ref.data.commit_sha, ref.data.source_path, release.data.content_digest, token);
  if (artifact !== "matched") return artifact;

  const files = await loadVersionManifest(db, version, release.data.file_count);
  if (!files || contentDigest(files) !== release.data.content_digest) return "source";
  const byHash = new Map(files.map(file => [file.sha256, file.size]));
  const store = supabaseStore(db);
  let allReadsValid = true;
  const preview = await buildPreview(files, release.data.entry_path, async sha => {
    const bytes = await store.get("blobs/" + sha);
    if (bytes?.length && bytes.length === Number(byHash.get(sha)) && fileDigest(bytes) === sha) return bytes;
    allReadsValid = false;
    return null;
  });
  if (!preview || !allReadsValid || preview.stats.skipped || preview.html.includes(" data-avalon-missing=")) return "preview";

  // Re-read the owner-editable reference after the provider calls before taking a publication decision.
  const latest = await db.from("os_project_source_refs").select("repository_id,branch,commit_sha,source_path,updated_at").eq("project_id", project).maybeSingle();
  if (latest.error || !latest.data || JSON.stringify(latest.data) !== JSON.stringify(ref.data)) return "reference_changed";
  return "ready";
}
