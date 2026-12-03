import Link from "next/link";
import { requireOwner } from "@/lib/auth/session";
import { snapshot } from "@/lib/dev-bridge/runtime";
import { freshness } from "@/lib/dev-bridge/core";
import { countRows } from "@/lib/os/data";
import { DEV_MODE } from "@/lib/dev-mode/registry";
import { getLang } from "@/lib/i18n-server";
import { pick } from "@/lib/i18n";
import { RecordedActivity, loadRecordedActivity } from "./recorded-activity";
import s from "./dev-mode.module.css";

export default async function DevDashboard() {
  const { supabase } = await requireOwner();
  const lang = await getLang();
  const t = (es: string, en: string) => pick(lang,es,en);
  const [data, products, reviews, catalog, activity] = await Promise.all([
    snapshot().catch(() => null), countRows(supabase,"os_projects"),
    supabase.from("os_source_reviews").select("version_id", { count: "exact" }).range(0, 0),
    countRows(supabase,"os_dev_catalog"),
    loadRecordedActivity(supabase, Date.now()),
  ]);
  const label = (status?: string) => status === "VERIFIED" ? t("Verificado","Verified") : status === "STALE" ? t("Desactualizado","Stale") : t("Desconocido","Unknown");
  const provider = (key: "github" | "supabase" | "vercel") => data ? [label(freshness<unknown>(data[key]).status),data[key].verified_at].filter(Boolean).join(" · ") : label();
  return <>
    <section className={s.intro} aria-labelledby="dev-mode-start">
      <h2 id="dev-mode-start">{t("¿Qué quieres continuar?", "What do you want to continue?")}</h2>
      <p>{t("Abre un producto para trabajar con su versión exacta, evalúa un recurso antes de integrarlo o revisa la evidencia técnica y los próximos pasos del equipo.", "Open a product to work with its exact version, assess a resource before integrating it, or review the team's technical evidence and next steps.")}</p>
      <div className={s.actions}>
        <Link className={s.link} href={`${DEV_MODE}/source`}>{t("Continuar un producto", "Continue a product")}</Link>
        <Link className={s.link} href={`${DEV_MODE}/repositories`}>{t("Evaluar repositorios", "Assess repositories")}</Link>
        <Link className={s.link} href="/admin/dev-bridge">Dev Bridge</Link>
      </div>
      <p className={s.meta}>{t("Las fichas y la evidencia registrada no instalan herramientas, no ejecutan agentes ni publican cambios por sí solas.", "Entries and recorded evidence do not install tools, run agents or publish changes by themselves.")}</p>
    </section>
    <RecordedActivity rows={activity} lang={lang} />
    <section className={s.card}><h2>{t("Estado de integraciones","Integration status")}</h2>
      <ul><li>GitHub · {provider("github")}</li><li>Supabase · {provider("supabase")}</li><li>Vercel · {provider("vercel")}</li></ul>
      <p className={s.meta}>{t("Verificado describe una lectura de metadatos. No confirma por sí solo que el sitio, un correo o un flujo comercial funcionen.", "Verified describes a metadata read. It does not by itself confirm that the site, an email or a commercial workflow works.")}</p>
      <Link className={s.link} href={`${DEV_MODE}/bridges`}>{t("Consultar bridges","Browse bridges")}</Link>
    </section>
    <div className={s.grid}>
      {[[t("Productos registrados","Registered products"),products.count,"source"],
        [t("Versiones con revisión de fuente","Source-reviewed versions"),reviews.error ? null : reviews.count,"source"],
        [t("Recursos del catálogo","Catalog resources"),catalog.count,"superpowers"]].map(([title,count,section]) =>
        <section className={s.card} key={title}><h2>{title}</h2><p className={s.metric}>{count ?? "N/D"}</p>{count === null && <p role="status" className={s.meta}>{t("No se pudo consultar este total.", "This total could not be read.")}</p>}<Link className={s.link} href={`${DEV_MODE}/${section}`}>{t("Abrir","Open")}</Link></section>)}
    </div>
  </>;
}
