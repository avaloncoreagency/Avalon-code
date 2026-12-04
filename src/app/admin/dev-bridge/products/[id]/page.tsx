import Link from "next/link";
import { notFound } from "next/navigation";
import { requireOwner } from "@/lib/auth/session";
import { requiresProductContinuity } from "@/lib/dev-bridge/product-rollout";
import { checkProductPublication } from "@/lib/dev-bridge/product-publication";
import { verifyProductRepository } from "@/lib/dev-bridge/product-repository";
import { getLang } from "@/lib/i18n-server";
import { pick } from "@/lib/i18n";
import { OWNER_NAMES } from "@/lib/identity/owners";
import { isUuid } from "@/lib/os/domain";
import { DEV_MODE, sourceHref } from "@/lib/dev-mode/registry";
import { DevModeFrame } from "@/app/admin/settings/dev-mode/frame";
import s from "@/app/admin/settings/dev-mode/dev-mode.module.css";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export default async function ProductContinuity({ params, searchParams }: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ version?: string | string[]; check?: string }>;
}) {
  const { supabase } = await requireOwner();
  const { id } = await params;
  const { version: requested, check } = await searchParams;
  if (!isUuid(id) || (requested !== undefined && (typeof requested !== "string" || !isUuid(requested)))) notFound();
  const lang = await getLang();
  const t = (es: string, en: string) => pick(lang, es, en);
  let versions = supabase.from("os_project_versions").select("id,number,framework,entry_path,content_digest")
    .eq("project_id", id).eq("sealed", true);
  if (requested) versions = versions.eq("id", requested);
  const [project, version, reference] = await Promise.all([
    supabase.from("os_projects").select("id,name,client_id").eq("id", id).maybeSingle(),
    versions.order("number", { ascending: false }).limit(1).maybeSingle(),
    supabase.from("os_project_source_refs").select("repository_id,branch,commit_sha,next_step").eq("project_id", id).maybeSingle(),
  ]);
  if (!project.data && !project.error) notFound();
  if (requested && !version.data && !version.error) notFound();

  const selected = version.data;
  const ref = reference.data;
  const [catalog, preview, recovered, review] = await Promise.all([
    ref ? supabase.from("os_dev_catalog").select("repository_slug,state")
      .eq("id", ref.repository_id).eq("kind", "repository").maybeSingle() : null,
    selected ? supabase.from("os_project_deployments").select("state,checked_at")
      .eq("project_id", id).eq("version_id", selected.id).eq("target", "preview")
      .order("created_at", { ascending: false }).limit(1).maybeSingle() : null,
    selected ? supabase.from("os_source_recoveries").select("recorded_at,archive_sha256")
      .eq("project_id", id).eq("version_id", selected.id)
      .order("recorded_at", { ascending: false }).limit(1).maybeSingle() : null,
    selected ? supabase.from("os_source_reviews").select("reviewed_at")
      .eq("project_id", id).eq("version_id", selected.id).maybeSingle() : null,
  ]);
  const repo = ref && catalog?.data?.repository_slug && catalog.data.state !== "archived"
    ? await verifyProductRepository({ slug: catalog.data.repository_slug, branch: ref.branch, commit: ref.commit_sha }, process.env)
    : null;
  const unknown = t("Sin verificar", "Unverified");
  const access = {
    ready: t("Lectura y escritura verificadas", "Read and write verified"),
    read_only: t("Acceso de lectura", "Read access"),
    missing: t("Sin acceso", "No access"),
    unknown,
  };
  const enrolled = requiresProductContinuity(id, process.env.AVALON_PRODUCT_CONTINUITY_PROJECT_IDS);
  const pinned = sourceHref(id) + (selected ? "?version=" + selected.id : "");
  const repoUrl = repo?.state === "verified" && repo.commitOnBranch && ref
    ? `https://github.com/${repo.repository?.slug}/tree/${ref.commit_sha}`
    : null;
  const decision = check === "1" && selected ? await checkProductPublication(supabase, id, selected.id) : null;
  const reasons = {
    ready: t("Incorporación verificada para solicitar aprobación", "Incorporation verified for approval request"),
    client: t("Pendiente de vincular al cliente", "Client link pending"),
    source: t("Pendiente de versión sellada y revisión de fuente", "Sealed version and source review pending"),
    repository: t("Pendiente de repositorio privado y commit verificable", "Private repository and verifiable commit pending"),
    access: t("Pendiente de acceso independiente", "Independent access pending"),
    recovery: t("Pendiente de evidencia de recuperación", "Recovery evidence pending"),
    preview: t("Pendiente de Preview estática comprobable", "Verifiable static preview pending"),
    mismatch: t("El contenido del commit no coincide con la versión sellada", "Commit contents differ from the sealed version"),
    unavailable: t("Verificación incompleta: datos o permisos no disponibles", "Incomplete verification: data or permissions unavailable"),
    reference_changed: t("La referencia cambió durante la consulta. Vuelve a verificar.", "The reference changed during the check. Verify again."),
  };
  const stage = decision ? reasons[decision] : version.error || reference.error || catalog?.error ? t("Datos no disponibles", "Data unavailable")
    : !selected ? t("Pendiente de código", "Source pending")
    : repo?.state !== "verified" || repo.commitOnBranch !== true ? t("Pendiente de repositorio", "Repository pending")
    : repo.access.miguel !== "ready" || repo.access.samuel !== "ready" ? t("Pendiente de acceso compartido", "Shared access pending")
    : !preview?.data || preview.data.state !== "ready" ? t("Pendiente de Preview", "Preview pending")
    : !recovered?.data ? t("Pendiente de respaldo", "Backup pending")
    : t("En validación", "In validation");

  return <DevModeFrame>
    <p><Link href="/admin/dev-bridge">Dev Bridge</Link> · <Link href={`${DEV_MODE}/source`}>{t("Código fuente", "Source Code Center")}</Link></p>
    <section className={s.card}>
      <h2>{t("Continuidad del producto", "Product continuity")}{project.data && ` · ${project.data.name}`}</h2>
      <p role="status">{stage}</p>
      <p>{enrolled ? t("Control de publicación activo para este piloto.", "Publication enforcement is active for this pilot.")
        : t("Proyecto fuera del piloto. Conserva el flujo habitual de aprobación.", "Project outside the pilot. The standard approval workflow applies.")}</p>
      <div className={s.actions}>
        <Link className={s.link} href={pinned}>{t("Abrir ficha y handoff", "Open product and handoff")}</Link>
        {selected && <Link className={s.link} prefetch={false} href={`?version=${selected.id}&check=1`}>{t("Comprobar incorporación", "Check incorporation")}</Link>}
        {selected && <Link className={s.link} href={pinned + "#pv"}>{t("Abrir Preview privada", "Open private preview")}</Link>}
        {project.data?.client_id && <Link className={s.link} href={`/admin/workspace/crm/clients/${project.data.client_id}`}>Clients 360</Link>}
      </div>
    </section>
    <section className={s.card}>
      <h3>{t("Repositorio empresarial", "Company repository")}</h3>
      <p>{repo?.state === "verified" ? t("GitHub confirma un repositorio privado de Avalon", "GitHub confirms an Avalon private repository")
        : repo?.state === "public" ? t("GitHub indica que el repositorio no es privado", "GitHub reports that the repository is not private")
        : repo?.state === "personal" ? t("El repositorio pertenece a una cuenta personal", "The repository belongs to a personal account")
        : repo?.state === "organization_unconfigured" ? t("Falta configurar el ID de la organización autorizada", "The authorized organization ID is missing")
        : repo?.state === "foreign" ? t("El repositorio no está bajo la organización autorizada", "The repository is outside the authorized organization") : unknown}</p>
      {repo?.repository && <p><code>{repo.repository.slug}</code> · ID {repo.repository.id} · {t("Rama principal", "Default branch")} <code>{repo.repository.defaultBranch}</code></p>}
      {ref && <p>{t("Referencia registrada del proyecto", "Recorded project reference")} <code>{ref.branch} · {ref.commit_sha}</code></p>}
      {repoUrl && <a className={s.link} rel="noreferrer" href={repoUrl}>{t("Abrir commit en GitHub", "Open commit on GitHub")}</a>}
      <ul>{(["miguel", "samuel"] as const).map(owner => <li key={owner}>{OWNER_NAMES[owner]} · {access[repo?.access[owner] ?? "unknown"]}</li>)}</ul>
      {ref?.next_step && <p>{t("Próxima tarea registrada", "Recorded next task")} · {ref.next_step}</p>}
    </section>
    <section className={s.card}>
      <h3>{t("Evidencia de la versión sellada", "Sealed version evidence")}</h3>
      {selected && <p>v{selected.number} · {selected.framework} · <code>{selected.entry_path ?? "—"}</code> · <code>{selected.content_digest}</code></p>}
      <ul>
        <li>{t("Revisión de fuente", "Source review")} · {review?.data?.reviewed_at ?? unknown}</li>
        <li>{t("Preview registrada", "Recorded preview")} · {preview?.data?.state ?? unknown}{preview?.data?.checked_at && ` · ${preview.data.checked_at}`}</li>
        <li>{t("Recuperación registrada", "Recorded recovery")} · {recovered?.data ? <>{recovered.data.recorded_at} · <code>{recovered.data.archive_sha256}</code></> : unknown}</li>
      </ul>
      <p>{t("La comprobación compara los archivos del commit y prepara la Preview privada de esta versión. La recuperación se acredita con el registro del ensayo independiente.", "The check compares the commit files and prepares the private preview of this version. Recovery uses the recorded independent restore evidence.")}</p>
    </section>
  </DevModeFrame>;
}
