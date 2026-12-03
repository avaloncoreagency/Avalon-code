import Link from "next/link";
import type { SupabaseClient } from "@supabase/supabase-js";
import { pick, type Lang } from "@/lib/i18n";
import { DEV_MODE } from "@/lib/dev-mode/registry";
import { saveSourceReference } from "./actions";
import s from "./dev-mode.module.css";

export async function SourceReference({db,lang,projectId}:{db:SupabaseClient;lang:Lang;projectId:string}) {
  const t = (es:string,en:string) => pick(lang,es,en);
  const [ref,repos] = await Promise.all([
    db.from("os_project_source_refs").select("repository_id,visibility,branch,commit_sha,source_path,next_step,updated_at").eq("project_id",projectId).maybeSingle(),
    db.from("os_dev_catalog").select("id,name,repository_slug,state").eq("kind","repository").order("name").limit(300),
  ]);
  const value = ref.data;
  const repo = repos.data?.find(row => row.id === value?.repository_id);
  return <section className={s.card}><h2>{t("Referencia del repositorio","Repository reference")}</h2>
    {ref.error || repos.error ? <p role="status">{t("No se pudo cargar la referencia.","Could not load the reference.")}</p> : <>
      {value && repo ? <>
        <p>{t("Referencia registrada · acceso por verificar","Recorded reference · access unverified")}</p>
        <p><code>{repo.repository_slug} @ {value.commit_sha} / {value.source_path || "."} ({value.branch})</code></p>
        <p><code>{projectId}</code> · {value.visibility} · {value.updated_at}</p>
        {value.next_step && <p>{t("Próxima tarea","Next task")} · {value.next_step}</p>}
        <a rel="noreferrer" href={`https://github.com/${repo.repository_slug}/tree/${value.commit_sha}${value.source_path ? "/"+value.source_path.split("/").map(encodeURIComponent).join("/") : ""}`}>{t("Abrir commit en GitHub","Open commit on GitHub")}</a>
      </> : <p>{t("Sin repositorio asociado.","No repository linked.")}</p>}
      <details><summary>{t("Vincular repositorio autorizado","Link authorized repository")}</summary>
        <p><Link href={`${DEV_MODE}/repositories`}>{t("Administrar repositorios registrados","Manage registered repositories")}</Link></p>
        <form className={s.form} action={saveSourceReference}>
          <input type="hidden" name="project" value={projectId}/>
          <label>{t("Repositorio","Repository")}<select name="repository" required defaultValue={value?.repository_id ?? ""}><option value="">{t("Selecciona","Select")}</option>{repos.data?.filter(row => row.state !== "archived" || row.id === value?.repository_id).map(row => <option value={row.id} key={row.id}>{row.name} · {row.repository_slug}</option>)}</select></label>
          <label>{t("Visibilidad declarada","Reported visibility")}<select name="visibility" defaultValue={value?.visibility ?? "unknown"}>{[["private","Privado","Private"],["public","Público","Public"],["unknown","Desconocido","Unknown"]].map(([key,es,en]) => <option key={key} value={key}>{t(es,en)}</option>)}</select></label>
          <label>{t("Rama","Branch")}<input name="branch" maxLength={160} required defaultValue={value?.branch}/></label>
          <label>Commit SHA<input name="commit" pattern="[a-fA-F0-9]{40}" maxLength={40} required defaultValue={value?.commit_sha}/></label>
          <label>{t("Ruta dentro del repositorio (vacía para raíz)","Repository path (blank for root)")}<input name="path" maxLength={240} defaultValue={value?.source_path}/></label>
          <label>{t("Próxima tarea técnica","Next engineering task")}<textarea name="next" maxLength={1000} defaultValue={value?.next_step}/></label>
          <button>{t("Guardar referencia","Save reference")}</button>
        </form>
      </details>
    </>}
  </section>;
}
