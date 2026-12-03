import Link from "next/link";
import type { SupabaseClient } from "@supabase/supabase-js";
import { OWNER_NAMES } from "@/lib/identity/owners";
import { formatDate, pick, type Lang } from "@/lib/i18n";
import s from "./dev-mode.module.css";

const OWNERS = ["miguel", "samuel"] as const;

/** A compact owner-scoped read; the complete ledger remains on its own page. */
export async function loadRecordedActivity(db: SupabaseClient, now: number) {
  const since = new Date(now - 7 * 86400000).toISOString();
  return Promise.all(OWNERS.map(async owner => {
    const [sessions, event] = await Promise.all([
      db.from("dev_bridge_sessions").select("id,title,status,started_at,next_action", { count: "exact" })
        .eq("owner", owner).is("ended_at", null).in("status", ["active", "paused", "blocked"])
        .order("started_at", { ascending: false }).limit(2),
      db.from("dev_bridge_events").select("title,occurred_at")
        .eq("owner", owner).gte("occurred_at", since).lte("occurred_at", new Date(now).toISOString())
        .order("occurred_at", { ascending: false }).limit(1).maybeSingle(),
    ]);
    return { owner, sessions, event };
  }));
}

export function RecordedActivity({ rows, lang }: { rows: Awaited<ReturnType<typeof loadRecordedActivity>>; lang: Lang }) {
  const t = (es: string, en: string) => pick(lang, es, en);
  return <section className={s.card} aria-labelledby="recorded-development">
    <h2 id="recorded-development">{t("Actividad de desarrollo registrada", "Recorded development activity")}</h2>
    <p className={s.meta}>{t("Sesiones abiertas y último evento de los últimos siete días. El registro no demuestra una conexión actual; no tener registros no significa inactividad.", "Open sessions and the latest event from the past seven days. The ledger does not prove a current connection; no records does not mean inactivity.")}</p>
    <div className={s.grid}>{rows.map(({ owner, sessions, event }) => <article key={owner} className={s.card}>
      <h3>{OWNER_NAMES[owner]}</h3>
      {sessions.error ? <p role="status">{t("No se pudieron consultar las sesiones.", "Sessions could not be read.")}</p> : <>
        <p>{sessions.count ?? sessions.data?.length ?? 0} {t("sesiones abiertas registradas", "recorded open sessions")}</p>
        {sessions.data?.map(session => <div key={session.id}>
          <p><strong>{session.title}</strong> · {session.status === "blocked" ? t("Bloqueada", "Blocked") : session.status === "paused" ? t("En pausa", "Paused") : t("Abierta", "Open")}<br />
            <span className={s.meta}>{t("Desde", "Since")} <time dateTime={session.started_at}>{formatDate(lang, session.started_at, true)}</time></span></p>
          {session.next_action && <p className={s.meta}>{t("Próximo paso reportado", "Reported next action")}: {session.next_action}</p>}
        </div>)}
        {(sessions.count ?? 0) > 2 && <p className={s.meta}>{t("Se muestran las dos más recientes; el resto está en el registro.", "Showing the two most recent; the rest are in the ledger.")}</p>}
      </>}
      {event.error ? <p role="status">{t("No se pudo consultar el último evento.", "The latest event could not be read.")}</p> : event.data
        ? <p className={s.meta}>{t("Último evento", "Latest event")}: {event.data.title} · <time dateTime={event.data.occurred_at}>{formatDate(lang, event.data.occurred_at, true)}</time></p>
        : <p className={s.meta}>{t("Sin eventos registrados en los últimos siete días.", "No events recorded in the past seven days.")}</p>}
    </article>)}</div>
    <p><Link className={s.link} href="/admin/dev-bridge/ledger">{t("Abrir registro de desarrollo", "Open development ledger")}</Link></p>
  </section>;
}
