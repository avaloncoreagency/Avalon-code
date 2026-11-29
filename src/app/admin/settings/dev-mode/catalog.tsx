import type { SupabaseClient } from "@supabase/supabase-js";
import { pick, type Lang } from "@/lib/i18n";
import { CATEGORIES, REVIEW } from "@/lib/dev-mode/registry";
import { saveEntry, saveRelationship } from "./actions";
import s from "./dev-mode.module.css";

type Kind = "superpower" | "skill" | "repository";
type Entry = { id:string; kind:Kind; name:string; category:string|null; repository_slug:string|null; ownership:string|null; state:string; version_ref:string; license:string; notes:string; evidence:string };
const LABELS = { discovered:["Descubierto","Discovered"], evaluating:["En evaluación","Evaluating"], approved:["Aprobado para integrar","Approved for integration"], blocked:["Bloqueado","Blocked"], archived:["Archivado","Archived"] } as const;

function EntryForm({lang,kind,row}:{lang:Lang;kind:Kind;row?:Entry}) {
  const t = (es:string,en:string) => pick(lang,es,en);
  const repo = kind === "repository";
  return <form action={saveEntry} className={s.form}>
    <input type="hidden" name="kind" value={kind}/>
    {row && <input type="hidden" name="id" value={row.id}/>}
    <label>{t("Nombre","Name")}<input name="name" defaultValue={row?.name} maxLength={120} required/></label>
    {repo && !row && <label>GitHub URL<input type="url" name="url" placeholder="https://github.com/owner/repo" maxLength={180} required/></label>}
    {repo && <label>{t("Origen","Origin")}<select name="ownership" defaultValue={row?.ownership ?? "external"}><option value="external">{t("Externo","External")}</option><option value="avalon">Avalon</option></select></label>}
    {kind === "superpower" && !row && <label>{t("Categoría","Category")}<select name="category">{CATEGORIES.map(c => <option key={c} value={c}>{c.toUpperCase()}</option>)}</select></label>}
    <label>{t("Estado de revisión","Review status")}<select name="state" defaultValue={row?.state ?? "discovered"}>{REVIEW.map(state => <option key={state} value={state}>{p(lang,LABELS[state])}</option>)}</select></label>
    <label>{t("Versión o commit","Version or commit")}<input name="version_ref" maxLength={160} defaultValue={row?.version_ref}/></label>
    <label>{t("Licencia","License")}<input name="license" maxLength={160} defaultValue={row?.license}/></label>
    <label>{t("Evaluación, dependencias y permisos","Assessment, dependencies and permissions")}<textarea name="notes" maxLength={4000} defaultValue={row?.notes}/></label>
    <label>{t("Evidencia de revisión","Review evidence")}<textarea name="evidence" maxLength={2000} defaultValue={row?.evidence}/></label>
    <button>{row ? t("Guardar cambios","Save changes") : t("Registrar","Register")}</button>
  </form>;
}
const p = (lang:Lang, pair:readonly [string,string]) => pick(lang,...pair);

export async function Catalog({lang,repositories,query,db}:{lang:Lang;repositories:boolean;query:Record<string,unknown>;db:SupabaseClient}) {
  const t = (es:string,en:string) => pick(lang,es,en);
  const [response, links] = await Promise.all([
    db.from("os_dev_catalog").select("id,kind,name,category,repository_slug,ownership,state,version_ref,license,notes,evidence").order("name").order("id").limit(300),
    repositories ? null : db.from("os_dev_catalog_links").select("from_id,to_id").limit(1000),
  ]);
  if (response.error) return <p role="status">{t("Catálogo no disponible. Verifica la migración de Dev Mode.","Catalog unavailable. Check the Dev Mode migration.")}</p>;
  const entries = (response.data ?? []) as Entry[];
  const names = new Map(entries.map(entry => [entry.id,entry.name]));
  const rows = entries.filter(entry => (entry.kind === "repository") === repositories);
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
    {links?.error && <p role="status">{t("Relaciones no disponibles.","Relationships unavailable.")}</p>}
    {!rows.length && <p>{t("Todavía no hay registros en esta sección.","There are no records in this section yet.")}</p>}
    <div className={s.grid}>{rows.map(row => <article className={`${s.card} ${row.kind === "superpower" ? s.power : ""}`} key={row.id}>
      <h3>{row.name}</h3>
      <p>{row.category?.toUpperCase() ?? (row.kind === "skill" ? t("Habilidad","Skill") : row.ownership === "avalon" ? "Avalon" : t("Externo","External"))} · {p(lang,LABELS[row.state as keyof typeof LABELS])}</p>
      {row.repository_slug && <a href={`https://github.com/${row.repository_slug}`} rel="noreferrer" target="_blank">{row.repository_slug}</a>}
      {row.version_ref && <p><code>{row.version_ref}</code></p>}
      <details><summary>{t("Editar ficha","Edit entry")}</summary><EntryForm lang={lang} kind={row.kind} row={row}/></details>
      {!repositories && !links?.error && <details><summary>{t("Relaciones","Relationships")}</summary>
        {links?.data?.filter(l => l.from_id === row.id).map(item => <form className={s.form} key={item.to_id} action={saveRelationship}>
          <input type="hidden" name="source" value={row.id}/><input type="hidden" name="target" value={item.to_id}/>
          <span>{names.get(item.to_id) ?? item.to_id}</span><button name="operation" value="remove">{t("Quitar relación","Remove relationship")}</button>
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
  </>;
}
