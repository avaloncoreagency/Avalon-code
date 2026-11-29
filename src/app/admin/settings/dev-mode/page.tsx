import Link from "next/link";
import { requireOwner } from "@/lib/auth/session";
import { snapshot } from "@/lib/dev-bridge/runtime";
import { freshness } from "@/lib/dev-bridge/core";
import { countRows } from "@/lib/os/data";
import { DEV_MODE } from "@/lib/dev-mode/registry";
import { getLang } from "@/lib/i18n-server";
import { pick } from "@/lib/i18n";
import s from "./dev-mode.module.css";

export default async function DevDashboard() {
  const { supabase } = await requireOwner();
  const lang = await getLang();
  const t = (es: string, en: string) => pick(lang,es,en);
  const [data, products, reviews, catalog] = await Promise.all([
    snapshot().catch(() => null), countRows(supabase,"os_projects"), countRows(supabase,"os_source_reviews"), countRows(supabase,"os_dev_catalog"),
  ]);
  const label = (status?: string) => status === "VERIFIED" ? t("Verificado","Verified") : status === "STALE" ? t("Desactualizado","Stale") : t("Desconocido","Unknown");
  const provider = (key: "github" | "supabase" | "vercel") => data ? [label(freshness<unknown>(data[key]).status),data[key].verified_at].filter(Boolean).join(" · ") : label();
  return <>
    <section className={s.card}><h2>{t("Estado de integraciones","Integration status")}</h2>
      <ul><li>GitHub · {provider("github")}</li><li>Supabase · {provider("supabase")}</li><li>Vercel · {provider("vercel")}</li></ul>
      <Link className={s.link} href={`${DEV_MODE}/bridges`}>{t("Consultar bridges","Browse bridges")}</Link>
    </section>
    <div className={s.grid}>
      {[[t("Productos registrados","Registered products"),products.count,"source"],
        [t("Versiones con revisión de fuente","Source-reviewed versions"),reviews.count,"source"],
        [t("Recursos del catálogo","Catalog resources"),catalog.count,"superpowers"]].map(([title,count,section]) =>
        <section className={s.card} key={title}><h2>{title}</h2><p>{count ?? "N/D"}</p><Link className={s.link} href={`${DEV_MODE}/${section}`}>{t("Abrir","Open")}</Link></section>)}
    </div>
  </>;
}
