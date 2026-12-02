import Link from "next/link";
import { freshness, type Fact } from "@/lib/dev-bridge/core";
import { snapshot } from "@/lib/dev-bridge/runtime";
import { DEV_MODE } from "@/lib/dev-mode/registry";
import { pick, type Lang } from "@/lib/i18n";
import s from "./dev-mode.module.css";

export async function Infrastructure({ lang }: { lang: Lang }) {
  const t = (es: string, en: string) => pick(lang, es, en);
  const data = await snapshot().catch(() => null);
  const db = data?.supabase.data;
  const git = data?.github.data;
  const recent = data?.vercel.data;
  const latest = (environment: string) =>
    recent?.filter(item => item.environment === environment).sort((a, b) => b.created - a.created)[0];
  const unavailable = t("Sin datos verificados", "No verified data");

  function status(fact?: Fact<unknown>) {
    const state = fact && freshness(fact).status;
    return <p>
      {state === "VERIFIED" ? t("Lectura verificada", "Verified read") :
        state === "STALE" ? t("Última lectura desactualizada", "Last read is stale") : unavailable}
      {fact?.verified_at && <> · <time dateTime={fact.verified_at}>{fact.verified_at}</time></>}
    </p>;
  }

  return <>
    <nav className={s.nav} aria-label={t("Operaciones de infraestructura", "Infrastructure operations")}>
      <Link href={`${DEV_MODE}/deployments`}>{t("Despliegues y versiones", "Deployments and versions")}</Link>
      <Link href={`${DEV_MODE}/recovery`}>{t("Seguridad y recuperación", "Security and recovery")}</Link>
      <Link href={`${DEV_MODE}/activity`}>{t("Actividad registrada", "Recorded activity")}</Link>
    </nav>
    <section aria-labelledby="connection-center">
      <h3 id="connection-center">{t("Centro de conexiones", "Connection Center")}</h3>
      <div className={s.grid}>
        <article className={s.card}>
          <h3>Supabase</h3>
          {status(data?.supabase)}
          {db && <p>
            {t("Proyecto observado", "Observed project")} <code>{db.ref}</code> ·{" "}
            {t("Última migración", "Latest migration")} <code>{db.migrations.at(-1) ?? "—"}</code> ·{" "}
            RLS {db.rls.filter(table => table.enabled).length}/{db.rls.length} · Edge Functions {db.functions.length}
          </p>}
          <p className={s.meta}>{t(
            "Requiere lectura de metadatos. Comprueba Auth, Storage, SMTP, respaldos y acceso PostgreSQL en la consola.",
            "Requires metadata read access. Check Auth, Storage, SMTP, backups and PostgreSQL access in the console.",
          )}</p>
          <a className={s.link} href={db ? `https://supabase.com/dashboard/project/${encodeURIComponent(db.ref)}` : "https://supabase.com/dashboard/projects"}>
            {t("Abrir Supabase", "Open Supabase")}
          </a>
        </article>
        <article className={s.card}>
          <h3>Vercel</h3>
          {status(data?.vercel)}
          <ul>{["production", "preview"].map(environment => {
            const deployment = latest(environment);
            return <li key={environment}>{environment} · {deployment ? <>{deployment.state} · <code>{deployment.sha || "—"}</code></> : unavailable}</li>;
          })}</ul>
          <p className={s.meta}>{t(
            "Requiere acceso de lectura al proyecto. Consulta dominios, logs, variables y rollback en Vercel.",
            "Requires project read access. Check domains, logs, environment variables and rollback in Vercel.",
          )}</p>
          <a className={s.link} href="https://vercel.com/avalon-core-agency/avalon-core-agency">{t("Abrir Vercel", "Open Vercel")}</a>
        </article>
        <article className={s.card}>
          <h3>GitHub</h3>
          {status(data?.github)}
          {git && <p>{git.pulls.length} PR · {git.coverage === "summary" ? t("Lectura pública resumida", "Public summary") : t("Lectura de repositorio y CI", "Repository and CI read")}</p>}
          <p className={s.meta}>{t(
            "La lectura detallada requiere acceso al repositorio y sus controles. Consulta ramas, CI y conflictos en Dev Bridge.",
            "Detailed reads require access to the repository and checks. See branches, CI and conflicts in Dev Bridge.",
          )}</p>
          <Link className={s.link} href="/admin/dev-bridge">{t("Abrir Dev Bridge", "Open Dev Bridge")}</Link>
        </article>
        <article className={s.card}>
          <h3>Cloudflare</h3>
          <p>{unavailable}</p>
          <p className={s.meta}>{t(
            "Consulta DNS, certificados y Turnstile en la cuenta autorizada. El acceso requiere permisos sobre el dominio o servicio correspondiente.",
            "Check DNS, certificates and Turnstile in the authorized account. Access requires permissions for the relevant domain or service.",
          )}</p>
          <a className={s.link} href="https://dash.cloudflare.com/">{t("Abrir Cloudflare", "Open Cloudflare")}</a>
        </article>
      </div>
    </section>
  </>;
}
