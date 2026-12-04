import type { SupabaseClient } from "@supabase/supabase-js";
import Link from "next/link";
import { buildSourceHandoff, type HandoffVersion, type SourceHandoffData } from "@/lib/dev-mode/source-handoff";
import { CopyHandoff } from "./copy-handoff";
import s from "./dev-mode.module.css";

export async function SourceHandoffPanel({db,lang,project,version,versionUnavailable,review}:{db:SupabaseClient;lang:"es"|"en";project:SourceHandoffData["project"];version:HandoffVersion|null;versionUnavailable:boolean;review:SourceHandoffData["review"]}) {
  const ref=await db.from("os_project_source_refs").select("repository_id,visibility,branch,commit_sha,source_path").eq("project_id",project.id).maybeSingle();
  const repo=ref.data ? await db.from("os_dev_catalog").select("repository_slug").eq("id",ref.data.repository_id).eq("kind","repository").maybeSingle() : null;
  const repository=ref.data && repo?.data?.repository_slug ? {
    slug:repo.data.repository_slug,visibility:ref.data.visibility,branch:ref.data.branch,
    commit_sha:ref.data.commit_sha,source_path:ref.data.source_path,
  } : null;
  const recovered=version ? await db.from("os_source_recoveries").select("recorded_at").eq("project_id",project.id).eq("version_id",version.id).order("recorded_at",{ascending:false}).limit(1).maybeSingle() : null;
  const recovery:SourceHandoffData["recovery"]={
    state:versionUnavailable?"unavailable":!version?"no_version":recovered?.error?"unavailable":recovered?.data?"recorded":"pending",
    recorded_at:recovered?.data?.recorded_at ?? null,
  };
  const text=buildSourceHandoff({
    project,version,versionState:versionUnavailable?"unavailable":version?"recorded":"missing",
    repository,repositoryState:ref.error||repo?.error||(ref.data&&!repository)?"unavailable":repository?"reported":"missing",
    review,recovery,
  },lang);
  const es=lang==="es";
  return <section className={s.card} aria-labelledby="source-handoff-heading">
    <h2 id="source-handoff-heading">{es?"Continuar desarrollo":"Continue development"}</h2>
    <p>{es?"Genera el contexto de este producto y la versión seleccionada. No concede permisos ni ejecuta agentes. Compártelo únicamente en una sesión autorizada.":"Generate context for this product and the selected version. This does not grant access or execute agents. Share only in an authorized session."}</p>
    <Link className={s.link} href={`/admin/dev-bridge/products/${project.id}${version ? "?version=" + version.id : ""}`}>
      {es ? "Ver continuidad en Dev Bridge" : "View continuity in Dev Bridge"}
    </Link>
    <CopyHandoff key={version?.id??project.id} text={text} lang={lang}/>
    {version && <Link className={s.link} href={"/admin/workspace/library/"+project.id+"/export?version="+version.id}>{es?"Exportar código privado de esta versión":"Export private source for this version"}</Link>}
  </section>;
}
