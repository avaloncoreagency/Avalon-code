import Link from "next/link";
import { notFound } from "next/navigation";
import { requireOwner } from "@/lib/auth/session";
import { snapshot } from "@/lib/dev-bridge/runtime";
import { freshness } from "@/lib/dev-bridge/core";
import { getLang } from "@/lib/i18n-server";
import { pick, type Lang } from "@/lib/i18n";
import { BRIDGES, DEV_MODE, LIBRARY, SECTIONS, sourceHref } from "@/lib/dev-mode/registry";
import { isUuid, MODULE_KEYS } from "@/lib/os/domain";
import { ownerName } from "@/components/sales/ui";
import { loadOwnerDirectory } from "@/lib/identity/directory";
import { Catalog } from "../catalog";
import { Infrastructure } from "../infrastructure";
import s from "../dev-mode.module.css";

const UNKNOWN = ["Datos no disponibles. Intenta de nuevo más tarde.","Data unavailable. Try again later."] as const;
const https = (url: string) => { try { const parsed = new URL(url); return parsed.protocol === "https:" && !parsed.username && !parsed.password ? parsed.href : null; } catch { return null; } };
type Query = Record<string, string | string[] | undefined>;

export default async function DevSection({params,searchParams}:{params:Promise<{section:string}>;searchParams:Promise<Query>}) {
  const { supabase } = await requireOwner();
  const { section } = await params;
  const nav = SECTIONS.find(([key]) => key === section && key !== "overview");
  if (!nav) notFound();
  const lang = await getLang();
  const t = (es:string,en:string) => pick(lang,es,en);
  const query = await searchParams;
  const link = (href:string,label:string) => <Link className={s.link} href={href}>{label}</Link>;
  let content;
  if (section === "bridges") {
    content = <><p>{t("Elige el bridge según la tarea. Abrirlo consulta su estado; registrar una referencia no conecta ni instala un proveedor.","Choose a bridge for the task. Opening it reads its state; registering a reference does not connect or install a provider.")}</p><div className={s.grid}>{BRIDGES.map(([name,href,es,en]) => <article className={s.card} key={name}><h3>{name}</h3><p>{t(es,en)}</p><div className={s.actions}>{link(href,t(`Abrir ${name}`,`Open ${name}`))}{name === "Dev Bridge" && <>{link("/admin/dev-bridge/ledger",t("Registro de desarrollo","Development ledger"))}{link(`${DEV_MODE}/source`,t("Continuidad por producto","Continuity by product"))}</>}</div></article>)}</div></>;
  } else if (section === "source") {
    const q = typeof query.q === "string" ? query.q.trim().slice(0,100) : "";
    const client = typeof query.client === "string" && isUuid(query.client) ? query.client : "";
    const category = typeof query.category === "string" && MODULE_KEYS.some(key => key === query.category) ? query.category : "";
    let products = supabase.from("os_projects").select("id,name,module,client_id,updated_at",{count:"exact"});
    if (q) products = products.ilike("name", `%${q.replace(/[\\%_]/g,"\\$&")}%`);
    if (client) products = products.eq("client_id",client);
    if (category) products = products.eq("module",category);
    const page = typeof query.page === "string" && /^\d{1,4}$/.test(query.page) ? Number(query.page) : 0;
    const [result,clients] = await Promise.all([
      products.order("name").order("id").range(page*30,page*30+29),
      supabase.from("crm_clients").select("id,legal_name").order("legal_name").limit(200),
    ]);
    const ids = (result.data ?? []).map(row => row.id);
    const versions = ids.length ? await supabase.from("os_latest_project_sources").select("project_id,number,id,framework,entry_path,reviewed_at").in("project_id",ids) : null;
    type Version = NonNullable<NonNullable<typeof versions>["data"]>[number];
    const byProject = new Map<string,Version>();
    for (const row of versions?.data ?? []) if (!byProject.has(row.project_id)) byProject.set(row.project_id,row);
    const pageHref = (n:number) => `?${new URLSearchParams({q,client,category,page:String(n)})}`;
    content = <>
      <p>{t("Abre la versión importada de un producto, revisa su fuente y prepara una continuación para Claude Code o Codex. El contexto conserva el producto y la versión seleccionados.","Open a product's imported version, review its source and prepare a continuation for Claude Code or Codex. The context keeps the selected product and version.")}</p>
      {link(LIBRARY,t("Importar o abrir Biblioteca","Import or open Library"))}
      <form className={s.form}><label>{t("Buscar por producto","Search products")}<input name="q" defaultValue={q} maxLength={100}/></label>
        <label>{t("Cliente","Client")}<select name="client" defaultValue={client}><option value="">{t("Todos","All")}</option>{client && !clients.data?.some(c => c.id === client) && <option value={client}>{t("Cliente seleccionado","Selected client")}</option>}{clients.data?.map(c => <option key={c.id} value={c.id}>{c.legal_name}</option>)}</select></label>
        <label>{t("Categoría","Category")}<select name="category" defaultValue={category}><option value="">{t("Todas","All")}</option>{MODULE_KEYS.map(key => <option key={key} value={key}>{({website:"Website",ecommerce:"E-commerce",crm_creator:"CRM Creator",receptionist:"AI Receptionist",chatbots:"AI Chatbots",marketing:"Marketing"})[key]}</option>)}</select></label>
        <button>{t("Filtrar","Filter")}</button></form>
      {result.error || versions?.error ? <p role="status">{t(...UNKNOWN)}</p> : null}
      {clients.error && <p role="status">{t("No se pudo cargar la lista de clientes. El filtro seleccionado se conserva; puedes buscar por producto.","The client list could not be loaded. The selected filter is preserved; you can search by product.")}</p>}
      {!result.error && !result.data?.length ? <p>{t("No hay productos con estos filtros.","No products match these filters.")}</p> : null}
      <div className={s.grid}>{result.data?.map(project => {
        const version = byProject.get(project.id);
        return <article className={s.card} key={project.id}>
          <h3>{project.name}</h3><p>{project.module} · {t("Producto","Product")} <code>{project.id}</code></p>
          {project.client_id && <Link href={`/admin/workspace/crm/clients/${project.client_id}`}>{t("Abrir cliente","Open client")}</Link>}
          <p>{versions?.error ? t(...UNKNOWN) : version ? `v${version.number} · ${version.framework}${version.entry_path ? " · "+version.entry_path : ""}` : t("Sin fuente importada","No source imported")}</p>
          {version && <p>{version.reviewed_at ? t("Revisión registrada","Review recorded")+" · "+version.reviewed_at : t("Pendiente de revisión de fuente","Source review pending")}</p>}
          {link(sourceHref(project.id)+(version ? `?version=${version.id}` : ""),t("Archivos, versiones y respaldo","Files, versions and backup"))}
          {link(`/admin/dev-bridge/products/${project.id}`+(version ? `?version=${version.id}` : ""),t("Ver continuidad en Dev Bridge","View continuity in Dev Bridge"))}
        </article>;
      })}</div>
      {page>0 && link(pageHref(page-1),t("Anterior","Previous"))}
      {(result.count ?? 0)>(page+1)*30 && link(pageHref(page+1),t("Siguiente","Next"))}
    </>;
  } else if (section === "repositories" || section === "superpowers") {
    content = <Catalog lang={lang} repositories={section === "repositories"} query={query} db={supabase}/>;
  } else if (section === "infrastructure") {
    content = <Infrastructure lang={lang}/>;
  } else if (section === "deployments") {
    const [site,projects] = await Promise.all([
      snapshot().catch(() => null),
      supabase.from("os_project_deployments").select("id,project_id,target,vercel_project,state,url,checked_at,created_at").order("created_at",{ascending:false}).limit(40),
    ]);
    content = <div className={s.grid}><article className={s.card}><h3>Avalon OS</h3>
      {site && <p>{freshness(site.vercel).status} · {site.vercel.verified_at ?? "N/D"}</p>}
      {site?.vercel.data?.length ? <ul>{site.vercel.data.slice(0,12).map(d => <li key={d.id}>{d.environment} · {d.state} · <code>{d.sha || "N/D"}</code></li>)}</ul> : <p>{t(...UNKNOWN)}</p>}
      {link("/admin/dev-bridge","Dev Bridge")}</article>
      <article className={s.card}><h3>{t("Productos de clientes","Client products")}</h3>
        {projects.error ? <p>{t(...UNKNOWN)}</p> : !projects.data?.length ? <p>{t("Sin despliegues registrados.","No deployments recorded.")}</p> :
          <ul>{projects.data.map(d => <li key={d.id}><Link href={sourceHref(d.project_id)}>{d.vercel_project}</Link> · {d.target} · {d.state} · {d.checked_at ?? d.created_at}
            {d.state === "ready" && d.url && https(d.url) && <> · <a href={https(d.url)!} rel="noreferrer" target="_blank">{t("Abrir","Open")}</a></>}</li>)}</ul>}
      </article></div>;
  } else if (section === "recovery") {
    const recovery = await supabase.from("os_source_recoveries").select("project_id,version_id,recorded_at").order("recorded_at",{ascending:false}).limit(1).maybeSingle();
    content = <section className={s.card}><h3>{t("Accesos y respaldo","Access and backup")}</h3>
      <p>{t("Exporta la versión exacta, guarda el ZIP en almacenamiento privado y verifica una reimportación aislada. El historial de versiones no reemplaza ese respaldo.","Export the exact version, store the ZIP privately and verify an isolated re-import. Version history does not replace that backup.")}</p>
      <p>{t("Verificar un ZIP localmente","Verify a ZIP locally")} · <code>node scripts/project-bridge/verify-export.cjs &lt;ZIP&gt; [SHA-256]</code></p>
      <p>{t("Última recuperación registrada","Latest recorded recovery")} · {recovery.error ? "N/D" : recovery.data ? <Link href={sourceHref(recovery.data.project_id)+"?version="+recovery.data.version_id}>{recovery.data.recorded_at}</Link> : t("Sin registro","No record")}</p>
      <div className={s.nav}>{link("/admin/security",t("Seguridad y MFA","Security and MFA"))}{link(`${LIBRARY}/tokens`,t("Tokens del bridge","Bridge tokens"))}{link(`${DEV_MODE}/source`,t("Recuperar código fuente","Recover source code"))}</div>
    </section>;
  } else {
    content = <Activity lang={lang} db={supabase}/>;
  }
  return <><h2>{t(nav[1],nav[2])}</h2>{content}</>;
}

async function Activity({lang,db}:{lang:Lang;db:Awaited<ReturnType<typeof requireOwner>>["supabase"]}) {
  const [events,owners,reviews,audit] = await Promise.all([
    db.from("os_project_events").select("id,project_id,action,actor,created_at").order("id",{ascending:false}).limit(30),
    loadOwnerDirectory(db),
    db.from("os_source_reviews").select("project_id,version_id,reviewed_at,reviewed_by").order("reviewed_at",{ascending:false}).limit(30),
    db.from("os_audit").select("id,project_id,table_name,operation,actor_id,created_at").in("table_name",["os_dev_catalog","os_source_recoveries","os_project_api_tokens"]).order("created_at",{ascending:false}).limit(30),
  ]);
  const rows = [
    ...(events.data ?? []).map(e => ({ id: String(e.id), project:e.project_id, label:e.action, actor:e.actor, at:e.created_at })),
    ...(audit.data ?? []).map(row => ({
      id:"audit-"+row.id,project:row.project_id,actor:row.actor_id,at:row.created_at,
      label:row.table_name === "os_dev_catalog"
        ? pick(lang,"Cambio en catálogo","Catalog change")
        : row.table_name === "os_source_recoveries"
          ? pick(lang,"Evidencia de recuperación","Recovery evidence")
          : pick(lang,"Lectura delegada de referencia","Delegated reference read"),
    })),
    ...(reviews.data ?? []).map(r => ({ id:r.version_id, project:r.project_id, label:pick(lang,"Revisión de código fuente","Source review"), actor:r.reviewed_by, at:r.reviewed_at })),
  ].sort((a,b) => b.at.localeCompare(a.at)).slice(0,40);
  return <section className={s.card}>
    {(events.error || reviews.error || audit.error) && <p role="status">{pick(lang,...UNKNOWN)}</p>}
    {!rows.length && !events.error && !reviews.error && !audit.error && <p>{pick(lang,"Sin actividad registrada.","No activity recorded.")}</p>}
    <ul>{rows.map(e => <li key={e.id}>{e.at} · {ownerName(owners.data ?? [],e.actor)} · {e.label}{e.project && <> · <Link href={sourceHref(e.project)}>{pick(lang,"Ver proyecto","View project")}</Link></>}</li>)}</ul>
  </section>;
}
