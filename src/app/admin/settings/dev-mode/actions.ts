"use server";
import { back, field, ownerForAction, uuidField } from "@/lib/os/actions";
import { isUuid } from "@/lib/os/domain";
import { CATEGORIES, DEV_MODE, LIBRARY, REVIEW, repositorySlug } from "@/lib/dev-mode/registry";

export type CatalogSaveState = { error?: "invalid" | "approval" | "duplicate" | "save" };

export async function saveEntry(_previous: CatalogSaveState, form: FormData): Promise<CatalogSaveState> {
  const { supabase } = await ownerForAction();
  const kind = field(form, "kind");
  const repository = kind === "repository";
  const path = `${DEV_MODE}/${repository ? "repositories" : "superpowers"}`;
  const text = (name: string) => field(form, name).trim();
  const id = uuidField(form, "id");
  const name = text("name"), state = text("state");
  const ownership = text("ownership"), category = text("category");
  const slug = repositorySlug(text("url"));
  if ((field(form,"id") !== "" && !id) || !["repository", "superpower", "skill"].includes(kind) || !name || name.length > 120 || !REVIEW.some(item => item === state) ||
      (repository && (!id && !slug || !["avalon", "external"].includes(ownership))) ||
      (!id && kind === "superpower" && !CATEGORIES.some(item => item === category))) return { error: "invalid" };

  const metadata = { name, state, version_ref: text("version_ref"), license: text("license"), notes: text("notes"), evidence: text("evidence") };
  if (metadata.version_ref.length > 160 || metadata.license.length > 160 || metadata.notes.length > 4000 || metadata.evidence.length > 2000) return { error: "invalid" };
  if (state === "approved" && (metadata.evidence.length < 8 || repository && (!metadata.version_ref || !metadata.license))) return { error: "approval" };
  try {
    const operation = id
      ? supabase.from("os_dev_catalog").update({ ...metadata, ...(repository ? { ownership } : {}) }).eq("id", id).eq("kind", kind)
      : supabase.from("os_dev_catalog").insert({ ...metadata, kind, ownership: repository ? ownership : null,
        repository_slug: repository ? slug : null, category: kind === "superpower" ? category : null });
    const result = await operation.select("id").single();
    if (result.error || !result.data) return { error: result.error?.code === "23505" ? "duplicate" : "save" };
  } catch {
    return { error: "save" };
  }
  back(path, { ok: "saved" });
}

export async function saveRelationship(form: FormData) {
  const { supabase } = await ownerForAction();
  const path = `${DEV_MODE}/superpowers`;
  const source = uuidField(form, "source");
  const [entry, targetKind] = field(form, "target_entry").split(":");
  const target = uuidField(form, "target") ?? entry;
  if (!source || !isUuid(target)) back(path, { error: "invalid" });
  if (field(form, "operation") === "remove") {
    const result = await supabase.from("os_dev_catalog_links").delete().eq("from_id", source).eq("to_id", target);
    back(path, result.error ? { error: "save" } : { ok: "saved" });
  }
  const result = await supabase.from("os_dev_catalog_links").insert({
    from_id: source, from_kind: field(form, "source_kind"), to_id: target, to_kind: targetKind,
  });
  back(path, result.error ? { error: "save" } : { ok: "saved" });
}

export async function saveSourceReference(form: FormData) {
  const { supabase } = await ownerForAction();
  const project = uuidField(form, "project"), repo = uuidField(form, "repository");
  if (!project) back(LIBRARY, { error: "invalid" });
  const path = `${LIBRARY}/${project}`;
  const branch = field(form,"branch").trim(), commit = field(form,"commit").trim().toLowerCase();
  const location = field(form,"path").trim(), visibility = field(form,"visibility");
  if (!repo || !branch || !/^[a-f0-9]{40}$/.test(commit) || !["private","public","unknown"].includes(visibility) ||
      location.split("/").some(part => part === ".." || part === ".") || location.startsWith("/") || location.includes("\\")) back(path,{error:"source_ref_invalid"});
  const result = await supabase.from("os_project_source_refs").upsert({project_id:project,repository_id:repo,visibility,
    branch,commit_sha:commit,source_path:location,next_step:field(form,"next").trim()},{onConflict:"project_id"}).select("project_id").single();
  back(path,result.data ? {ok:"source_ref_saved"}:{error:"source_ref_invalid"});
}
