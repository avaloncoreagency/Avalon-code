"use client";

import { useActionState, useEffect, useId, useRef, useState } from "react";
import { unstable_rethrow } from "next/navigation";
import { pick, type Lang } from "@/lib/i18n";
import { CATEGORIES, REVIEW } from "@/lib/dev-mode/registry";
import { saveEntry, type CatalogSaveState } from "./actions";
import type { Entry, Kind } from "./catalog";
import s from "./dev-mode.module.css";

const LABELS = { discovered:["Descubierto","Discovered"], evaluating:["En evaluación","Evaluating"], approved:["Aprobado para integrar","Approved for integration"], blocked:["Bloqueado","Blocked"], archived:["Archivado","Archived"] } as const;

export function EntryForm({ lang, kind, row }: { lang: Lang; kind: Kind; row?: Entry }) {
  const t = (es: string, en: string) => pick(lang, es, en);
  const repo = kind === "repository";
  const [draft, setDraft] = useState({ name:row?.name ?? "", url:"", ownership:row?.ownership ?? "external", category:row?.category ?? CATEGORIES[0],
    state:row?.state ?? "discovered", version_ref:row?.version_ref ?? "", license:row?.license ?? "", notes:row?.notes ?? "", evidence:row?.evidence ?? "" });
  const [result, action, pending] = useActionState<CatalogSaveState, FormData>(async (previous, form) => {
    try { return await saveEntry(previous, form); }
    catch (error) { unstable_rethrow(error); return { error: "save" }; }
  }, {});
  const inFlight = useRef(false);
  const message = useRef<HTMLParagraphElement>(null);
  const hint = useId();
  useEffect(() => { if (result.error) message.current?.focus(); }, [result]);
  useEffect(() => { if (!pending) inFlight.current = false; }, [pending, result]);
  const approved = draft.state === "approved";
  const change = (key: keyof typeof draft, value: string) => setDraft(current => ({ ...current, [key]:value }));
  const error = result.error === "approval" ? t("Para aprobar, añade evidencia de al menos 8 caracteres y, en repositorios, versión y licencia.", "Approval requires at least 8 characters of evidence and, for repositories, a version and license.")
    : result.error === "duplicate" ? t("Este repositorio ya está registrado. Tu borrador sigue aquí; revisa la ficha existente.", "This repository is already registered. Your draft is still here; review its existing entry.")
    : result.error === "invalid" ? t("Revisa los campos y sus límites. El borrador se conserva.", "Check the fields and their limits. Your draft is preserved.")
    : t("No se pudo confirmar el guardado. El borrador se conserva; comprueba el catálogo antes de reintentar.", "The save could not be confirmed. Your draft is preserved; check the catalog before retrying.");
  return <form action={action} className={s.form} aria-busy={pending} onSubmit={event => {
    if (inFlight.current) event.preventDefault();
    else inFlight.current = true;
  }}>
    {result.error && <p className={`${s.notice} ${s.formStatus}`} role="alert" tabIndex={-1} ref={message}>{error}</p>}
    <p className={`${s.meta} ${s.formStatus}`} id={hint}>{t("Aprobar requiere evidencia de revisión (mínimo 8 caracteres). Un repositorio aprobado también necesita versión y licencia. Esta ficha no ejecuta ni instala el recurso.", "Approval requires review evidence (at least 8 characters). An approved repository also needs a version and license. This entry does not run or install the resource.")}</p>
    <fieldset disabled={pending}>
      <input type="hidden" name="kind" value={kind} />
      {row && <input type="hidden" name="id" value={row.id} />}
      <label>{t("Nombre","Name")}<input name="name" value={draft.name} onChange={e => change("name",e.target.value)} maxLength={120} required /></label>
      {repo && !row && <label>GitHub URL<input type="url" name="url" value={draft.url} onChange={e => change("url",e.target.value)} placeholder="https://github.com/owner/repo" maxLength={180} required /></label>}
      {repo && <label>{t("Origen","Origin")}<select name="ownership" value={draft.ownership} onChange={e => change("ownership",e.target.value)}><option value="external">{t("Externo","External")}</option><option value="avalon">Avalon</option></select></label>}
      {kind === "superpower" && !row && <label>{t("Categoría","Category")}<select name="category" value={draft.category} onChange={e => change("category",e.target.value)}>{CATEGORIES.map(c => <option key={c} value={c}>{c.toUpperCase()}</option>)}</select></label>}
      <label>{t("Estado de revisión","Review status")}<select name="state" value={draft.state} onChange={e => change("state",e.target.value)} aria-describedby={hint}>{REVIEW.map(state => <option key={state} value={state}>{pick(lang,LABELS[state][0],LABELS[state][1])}</option>)}</select></label>
      <label>{t("Versión o commit","Version or commit")}<input name="version_ref" maxLength={160} value={draft.version_ref} onChange={e => change("version_ref",e.target.value)} required={repo && approved} /></label>
      <label>{t("Licencia","License")}<input name="license" maxLength={160} value={draft.license} onChange={e => change("license",e.target.value)} required={repo && approved} /></label>
      <label>{t("Evaluación, dependencias y permisos","Assessment, dependencies and permissions")}<textarea name="notes" maxLength={4000} value={draft.notes} onChange={e => change("notes",e.target.value)} /></label>
      <label>{t("Evidencia de revisión","Review evidence")}<textarea name="evidence" maxLength={2000} minLength={approved ? 8 : undefined} required={approved} value={draft.evidence} onChange={e => change("evidence",e.target.value)} aria-describedby={hint} /></label>
      <button type="submit">{pending ? t("Guardando…","Saving…") : row ? t("Guardar cambios","Save changes") : t("Registrar","Register")}</button>
    </fieldset>
  </form>;
}
