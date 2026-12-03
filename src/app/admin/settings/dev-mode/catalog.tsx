import type { SupabaseClient } from "@supabase/supabase-js";
import { pick, type Lang } from "@/lib/i18n";
import Link from "next/link";
import { DEV_MODE } from "@/lib/dev-mode/registry";
import { saveRelationship } from "./actions";
import { EntryForm } from "./entry-form";
import s from "./dev-mode.module.css";

export type Kind = "superpower" | "skill" | "repository";
export type Entry = { id:string; kind:Kind; name:string; category:string|null; repository_slug:string|null; ownership:string|null; state:string; version_ref:string; license:string; notes:string; evidence:string };
const LABELS = { discovered:["Descubierto","Discovered"], evaluating:["En evaluación","Evaluating"], approved:["Aprobado para integrar","Approved for integration"], blocked:["Bloqueado","Blocked"], archived:["Archivado","Archived"] } as const;

const p = (lang:Lang, pair:readonly [string,string]) => pick(lang,...pair);

export async function Catalog({lang,repositories,query,db}:{lang:Lang;repositories:boolean;query:Record<string,unknown>;db:SupabaseClient}) {
  const t = (es:string,en:string) => pick(lang,es,en);
  const path = `${DEV_MODE}/${repositories ? "repositories" : "superpowers"}`;
  const q = typeof query.q === "string" ? query.q.trim().slice(0,100) : "";
  const page = typeof query.page === "string" && /^\d{1,4}$/.test(query.page) ? Number(query.page) : 0;
  const pageSize = 30;
  let request = db.from("os_dev_catalog").select("id,kind,name,category,repository_slug,ownership,state,version_ref,license,notes,evidence", { count:"exact" })
    .in("kind", repositories ? ["repository"] : ["superpower","skill"]);
  if (q) request = request.ilike("name", `%${q.replace(/[\\%_]/g,"\\$&")}%`);
  const [response, options] = await Promise.all([
    request.order("name").order("id").range(page * pageSize, page * pageSize + pageSize - 1),
    repositories ? null : db.from("os_dev_catalog").select("id,kind,name,state", { count:"exact" }).in("kind",["repository","skill"])
      .neq("state","archived").order("name").order("id").limit(300),
  ]);
  if (response.error) return <p role="status">{t("No se pudo consultar el catálogo. Intenta de nuevo; no se ha determinado la causa.","The catalog could not be read. Try again; the cause has not been determined.")} <Link href={path}>{t("Reintentar","Retry")}</Link></p>;
  const rows = (response.data ?? []) as Entry[];
  const entries = (options?.data ?? []) as Pick<Entry,"id"|"kind"|"name"|"state">[];
  const names = new Map([...entries,...rows].map(entry => [entry.id,entry.name]));
  const links = !repositories && rows.length ? await db.from("os_dev_catalog_links").select("from_id,to_id", { count:"exact" }).in("from_id", rows.map(row => row.id)).limit(1000) : null;
  // Existing links can point outside the option limit or at archived entries. Read their labels directly.
  const missingNames = [...new Set((links?.data ?? []).map(item => item.to_id as string).filter(id => !names.has(id)))];
  const labelReads = await Promise.all(Array.from({ length: Math.ceil(missingNames.length / 100) }, (_, index) =>
    db.from("os_dev_catalog").select("id,name").in("id", missingNames.slice(index * 100, (index + 1) * 100))));
  for (const result of labelReads) if (!result.error) for (const entry of result.data ?? []) names.set(entry.id, entry.name);
  const unresolvedNames = missingNames.some(id => !names.has(id));
  const pageHref = (n:number) => `${path}?${new URLSearchParams({q,page:String(n)})}`;
  return <>
    {query.error && <p role="alert">{t("No se guardó. Revisa los campos, duplicados y requisitos de aprobación.","Nothing was saved. Check fields, duplicates and approval requirements.")}</p>}
    {query.ok && !query.error && <p role="status">{t("Cambio guardado.","Change saved.")}</p>}
    <p>{repositories
      ? t("La aprobación requiere versión, licencia y evidencia. Registrar un repositorio no ejecuta su código.","Approval requires a version, license and evidence. Registering a repository does not run its code.")
      : t("Catálogo de capacidades y habilidades en revisión. Las conexiones reales se comprueban en Bridges.","Catalog of capabilities and skills under review. Check actual connections in Bridges.")}</p>
    <div className={s.grid}>{(repositories ? ["repository"] as const : ["superpower","skill"] as const).map(kind => <details className={s.card} key={kind}>
      <summary>{kind === "repository" ? t("Registrar repositorio","Register repository") : kind === "skill" ? t("Registrar habilidad","Register skill") : t("Registrar superpoder","Register superpower")}</summary>
      <EntryForm lang={lang} kind={kind}/>
    </details>)}</div>
    <form className={s.form} method="get">
      <label>{t("Buscar en el catálogo","Search the catalog")}<input name="q" defaultValue={q} maxLength={100}/></label>
      <button type="submit">{t("Buscar","Search")}</button>
      {q && <Link className={s.link} href={path}>{t("Limpiar búsqueda","Clear search")}</Link>}
    </form>
    {(links?.error || options?.error) && <p role="status">{t("No se pudieron consultar todas las relaciones o sus recursos. Reintenta antes de vincular.","Relationships or their resources could not all be read. Retry before linking.")}</p>}
    {unresolvedNames && <p role="status">{t("Algunos nombres de recursos vinculados no están disponibles. Recarga para identificarlos antes de quitar esas relaciones.","Some linked resource names are unavailable. Reload to identify them before removing those relationships.")}</p>}
    {(options?.count ?? 0) > 300 && <p className={s.notice}>{t("El selector de relaciones muestra los primeros 300 recursos por nombre. El catálogo puede recorrerse con la búsqueda y la paginación.","The relationship selector shows the first 300 resources by name. Browse the catalog with search and pagination.")}</p>}
    {(links?.count ?? 0) > 1000 && <p className={s.notice}>{t("Se muestran las primeras 1.000 relaciones de esta página.","Showing the first 1,000 relationships for this page.")}</p>}
    {!rows.length && <p>{q || page ? t("No hay registros con esta búsqueda o página.","No entries match this search or page.") : t("Todavía no hay registros en esta sección.","There are no records in this section yet.")}</p>}
    <div className={s.grid}>{rows.map(row => <article className={`${s.card} ${row.kind === "superpower" ? s.power : ""}`} key={row.id}>
      <h3>{row.name}</h3>
      <p>{row.category?.toUpperCase() ?? (row.kind === "skill" ? t("Habilidad","Skill") : row.ownership === "avalon" ? "Avalon" : t("Externo","External"))} · {p(lang,LABELS[row.state as keyof typeof LABELS])}</p>
      {row.repository_slug && <a href={`https://github.com/${row.repository_slug}`} rel="noreferrer" target="_blank">{row.repository_slug}</a>}
      {row.version_ref && <p><code>{row.version_ref}</code></p>}
      <details><summary>{t("Editar ficha","Edit entry")}</summary><EntryForm lang={lang} kind={row.kind} row={row}/></details>
      {!repositories && !links?.error && !options?.error && <details><summary>{t("Relaciones","Relationships")}</summary>
        {links?.data?.filter(l => l.from_id === row.id).map(item => <form className={s.form} key={item.to_id} action={saveRelationship}>
          <input type="hidden" name="source" value={row.id}/><input type="hidden" name="target" value={item.to_id}/>
          <span>{names.get(item.to_id) ?? t("Recurso vinculado (nombre no disponible)","Linked resource (name unavailable)")}</span><button name="operation" value="remove" disabled={!names.has(item.to_id)}>{t("Quitar relación","Remove relationship")}</button>
        </form>)}
        <form className={s.form} action={saveRelationship}>
          <input type="hidden" name="source" value={row.id}/><input type="hidden" name="source_kind" value={row.kind}/>
          <label>{t("Vincular recurso","Link resource")}<select name="target_entry" required><option value="">{t("Selecciona","Select")}</option>
            {entries.filter(e => e.kind === "repository" || (row.kind === "superpower" && e.kind === "skill"))
              .filter(e => e.state !== "archived" && !links?.data?.some(l => l.from_id === row.id && l.to_id === e.id))
              .map(e => <option key={e.id} value={`${e.id}:${e.kind}`}>{e.name}</option>)}</select></label>
          <button>{t("Vincular","Link")}</button>
        </form>
      </details>}
    </article>)}</div>
    <nav className={s.actions} aria-label={t("Páginas del catálogo","Catalog pages")}>
      {page > 0 && <Link className={s.link} href={pageHref(page - 1)}>{t("Anterior","Previous")}</Link>}
      <span>{t(`Página ${page + 1} · ${response.count ?? rows.length} registros`, `Page ${page + 1} · ${response.count ?? rows.length} entries`)}</span>
      {(response.count ?? 0) > (page + 1) * pageSize && <Link className={s.link} href={pageHref(page + 1)}>{t("Siguiente","Next")}</Link>}
    </nav>
  </>;
}
