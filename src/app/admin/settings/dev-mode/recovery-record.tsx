import Link from "next/link";
import type { SupabaseClient } from "@supabase/supabase-js";
import { pick, type Lang } from "@/lib/i18n";
import { LIBRARY } from "@/lib/dev-mode/registry";
import { recordSourceRecovery } from "@/app/admin/workspace/library/actions";
import s from "./dev-mode.module.css";

export async function RecoveryRecord({db,lang,project,version}:{db:SupabaseClient;lang:Lang;project:string;version:string}) {
  const t = (es:string,en:string) => pick(lang,es,en);
  const r = await db.from("os_source_recoveries").select("backup_label,archive_sha256,recorded_at").eq("project_id",project).eq("version_id",version).order("recorded_at",{ascending:false}).limit(5);
  return <section className={s.card}><h2>{t("Continuidad y respaldo","Continuity and backup")}</h2>
    <div className={s.nav}>
      <Link href={`${LIBRARY}/tokens?project=${project}&version=${version}`}>{t("Delegar referencia (MFA)","Delegate reference (MFA)")}</Link>
      <Link href={`${LIBRARY}/${project}/export?version=${version}`}>{t("Descargar ZIP de esta versión","Download this version’s ZIP")}</Link>
    </div>
    {r.error ? <p role="status">{t("Registro de recuperación no disponible.","Recovery registry unavailable.")}</p> : <>
      {r.data?.length ? <ul>{r.data.map(item => <li key={item.archive_sha256}>
        {item.backup_label} · {item.recorded_at} <code>{item.archive_sha256}</code>
      </li>)}</ul> : <p>{t("Sin comprobación de respaldo independiente registrada.","No independent backup check recorded.")}</p>}
      <details><summary>{t("Registrar una recuperación comprobada","Record a recovery check")}</summary>
        <p>{t("Guarda el ZIP en almacenamiento privado separado y comprueba su recuperación aislada antes de registrarla.","Save the ZIP in separate private storage and check its recovery in isolation before recording it.")}</p>
        <form className={s.form} action={recordSourceRecovery}>
          <input type="hidden" name="project_id" value={project}/><input type="hidden" name="version_id" value={version}/>
          <label>{t("Referencia privada (sin claves ni enlaces de acceso)","Private reference (omit keys and access links)")}<input name="backup_label" minLength={4} maxLength={160} required/></label>
          <label>SHA-256 ZIP<input name="archive_sha256" pattern="[A-Fa-f0-9]{64}" maxLength={64} required/></label>
          <label>{t("Evidencia de restauración","Restore evidence")}<textarea name="evidence" minLength={12} maxLength={2000} required/></label>
          <label><input name="restored" type="checkbox" value="yes" required/>{t("Comprobé la recuperación aislada desde la copia independiente.","I checked recovery in isolation from the independent copy.")}</label>
          <button>{t("Guardar evidencia","Save evidence")}</button>
        </form>
      </details>
    </>}
  </section>;
}
