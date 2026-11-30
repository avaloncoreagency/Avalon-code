"use client";

import { useActionState, useEffect, useRef, useState, type FormEvent } from "react";
import { unstable_rethrow } from "next/navigation";
import { JOB_TITLES } from "@/lib/auth/staff-roles";
import { commercialPermissions } from "@/lib/staff/commercial-permissions";
import { lockPageScroll } from "@/lib/ui/page-scroll-lock";
import s from "@/components/sales/sales.module.css";
import styles from "./employee-controls.module.css";

type Access = {
  active: boolean; can_create_casefiles: boolean; can_message: boolean; can_create_events: boolean;
  commercial_permissions: string[]; job_title: string; updated_at: string;
};
type Result = { error?: string; updatedAt?: string };
type Action = (form: FormData) => Promise<Result | void>;
const TITLE_EN: Record<string, string> = {
  seller: "Seller", account_executive: "Account executive", operator: "Operator", support: "Customer support",
  designer: "Designer", developer: "Developer", marketing: "Marketing", external: "External collaborator",
};
const ERRORS: Record<string, readonly [string, string]> = {
  invalid: ["Revisa el nombre y el cargo antes de guardar.", "Check the name and job title before saving."],
  denied: ["No se puede modificar esa cuenta desde el control de empleados.", "This account cannot be changed through employee management."],
  failed: ["No se pudo confirmar el cambio. Tus datos siguen aquí; puedes reintentar.", "The change could not be confirmed. Your entries are still here; you can retry."],
  "directory-failed": ["Los permisos se guardaron, pero no se pudo confirmar el nombre en la libreta. El nombre que escribiste sigue aquí; vuelve a guardar para reintentarlo.",
    "Permissions were saved, but the directory name could not be confirmed. Your entered name is still here; save again to retry."],
  "employee-stale": ["Otro cambio actualizó esta ficha. Recarga la página y revisa su estado antes de continuar.", "This employee record has changed. Reload the page and review its current state before continuing."],
  "employee-activation-review": ["Confirma que revisaste los permisos y las asignaciones antes de activar el acceso.", "Confirm that you reviewed permissions and assignments before enabling access."],
  "employee-removal-confirmation": ["La baja requiere las dos confirmaciones. Cancela y vuelve a empezar.", "Removing access requires both confirmations. Cancel and start again."],
  "employee-removal-required": ["Para dar de baja el acceso, usa Eliminar del equipo y completa las dos confirmaciones.", "To revoke access, use Remove from team and complete both confirmations."],
};

async function submit(action: Action, form: FormData): Promise<Result> {
  try { return (await action(form)) ?? {}; }
  catch (error) { unstable_rethrow(error); return { error: "failed" }; }
}

/** Owner controls; removal is an access revocation with two distinct confirmations, never an Auth deletion. */
export function EmployeeControls({ id, name, email, access, lang, saveAction, removeAction }: {
  id: string; name: string; email: string; access?: Access; lang: "es" | "en"; saveAction: Action; removeAction: Action;
}) {
  const text = (es: string, en: string) => lang === "es" ? es : en;
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState({ displayName: name, active: access?.active ?? false, jobTitle: access?.job_title ?? "operator",
    casefiles: access?.can_create_casefiles ?? false, messages: access?.can_message ?? false, events: access?.can_create_events ?? false,
    commercial: access?.commercial_permissions ?? [], activationReviewed: false });
  const [reviewedVersion, setReviewedVersion] = useState(access?.updated_at ?? "");
  const [saveState, save, saving] = useActionState(async (_: Result, form: FormData) => {
    const result = await submit(saveAction, form);
    if (result.updatedAt) setReviewedVersion(result.updatedAt);
    return result;
  }, {});
  const [removeState, remove, removing] = useActionState(async (_: Result, form: FormData) => submit(removeAction, form), {});
  const [removeStep, setRemoveStep] = useState<0 | 1 | 2>(0);
  const [firstConfirmed, setFirstConfirmed] = useState(false);
  const [phrase, setPhrase] = useState("");
  const [removalAttempted, setRemovalAttempted] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null), nameInput = useRef<HTMLInputElement>(null), phraseInput = useRef<HTMLInputElement>(null);
  const saveError = useRef<HTMLParagraphElement>(null), removeError = useRef<HTMLParagraphElement>(null);
  const saveInFlight = useRef(false), removeInFlight = useRef(false);
  const keyword = lang === "es" ? "ELIMINAR" : "REMOVE";
  const removalOpen = removeStep > 0;
  const errorText = (code: string) => ERRORS[code]?.[lang === "es" ? 0 : 1] ?? ERRORS.failed[lang === "es" ? 0 : 1];
  const needsActivationReview = draft.active && access?.active !== true;

  useEffect(() => { if (editing) nameInput.current?.focus(); }, [editing]);
  useEffect(() => { if (!saving) saveInFlight.current = false; }, [saving, saveState]);
  useEffect(() => { if (!removing) removeInFlight.current = false; }, [removing, removeState]);
  useEffect(() => { if (saveState.error) saveError.current?.focus(); }, [saveState]);
  useEffect(() => { if (removeState.error) removeError.current?.focus(); }, [removeState]);
  useEffect(() => { if (removeStep === 2) phraseInput.current?.focus(); }, [removeStep]);
  useEffect(() => {
    if (removalOpen) return lockPageScroll();
  }, [removalOpen]);

  const guardSubmit = (event: FormEvent<HTMLFormElement>, inFlight: { current: boolean }) => {
    if (inFlight.current) event.preventDefault();
    else inFlight.current = true;
  };
  const resetRemoval = () => { setRemoveStep(0); setFirstConfirmed(false); setPhrase(""); setRemovalAttempted(false); };
  const closeRemoval = () => { if (!removing) { dialog.current?.close(); resetRemoval(); } };
  const openRemoval = () => {
    setRemoveStep(1); setFirstConfirmed(false); setPhrase(""); setRemovalAttempted(false);
    requestAnimationFrame(() => { if (dialog.current && !dialog.current.open) dialog.current.showModal(); });
  };

  return <div className={styles.controls}>
    <div className={s.actions}>
      <button type="button" className={s.button} aria-expanded={editing} aria-controls={`employee-edit-${id}`}
        disabled={saving || removing} onClick={() => setEditing(!editing)}>{text("Editar", "Edit")}</button>
      <button type="button" className={`${s.button} ${styles.danger}`} disabled={saving || removing} onClick={openRemoval}>
        {text("Eliminar del equipo", "Remove from team")}
      </button>
    </div>
    {editing && <form id={`employee-edit-${id}`} action={save} className={s.form}
      aria-label={text(`Editar empleado ${name}`, `Edit employee ${name}`)} onSubmit={event => guardSubmit(event, saveInFlight)}>
      <input type="hidden" name="employee_id" value={id} />
      <input type="hidden" name="expected_updated_at" value={reviewedVersion} />
      {saveState.error && <p ref={saveError} tabIndex={-1} role="alert" className={styles.error}>{errorText(saveState.error)}</p>}
      <fieldset disabled={saving} className={styles.fields}>
        <label className={s.field}>{text("Nombre visible a compañeros", "Name shown to colleagues")}
          <input ref={nameInput} name="display_name" value={draft.displayName} maxLength={80} required
            onChange={event => setDraft({ ...draft, displayName: event.target.value })} />
        </label>
        {access?.active ? <div>
          <input type="hidden" name="active" value="yes" />
          <p>{text("Acceso al portal: activo", "Portal access: active")}</p>
          <p className={s.muted}>{text("Para revocar el acceso, usa Eliminar del equipo y completa las dos confirmaciones.",
            "To revoke access, use Remove from team and complete both confirmations.")}</p>
        </div> : <div className={s.field}>
          <label htmlFor={`employee-access-${id}`}>{text("Acceso al portal", "Portal access")}</label>
          <select id={`employee-access-${id}`} name="active" value={draft.active ? "yes" : "no"} onChange={event => setDraft({ ...draft, active: event.target.value === "yes", activationReviewed: false })}>
            <option value="no">{text("Sin acceso", "No access")}</option><option value="yes">{text("Activo", "Active")}</option>
          </select>
        </div>}
        <label className={s.field}>{text("Cargo (no concede permisos por sí solo)", "Job title (does not grant permissions by itself)")}
          <select name="job_title" value={draft.jobTitle} onChange={event => setDraft({ ...draft, jobTitle: event.target.value })}>
            {JOB_TITLES.map(([value, label]) => <option key={value} value={value}>{lang === "es" ? label : TITLE_EN[value]}</option>)}
          </select>
        </label>
        <fieldset className={s.fieldset} disabled={!draft.active}>
          <legend>{text("Permisos del portal", "Portal permissions")}</legend>
          <label className={styles.check}><input type="checkbox" name="can_create_casefiles" value="yes" checked={draft.casefiles}
            onChange={event => setDraft({ ...draft, casefiles: event.target.checked })} />{text("Crear expedientes privados", "Create private casefiles")}</label>
          <label className={styles.check}><input type="checkbox" name="can_message" value="yes" checked={draft.messages}
            onChange={event => setDraft({ ...draft, messages: event.target.checked })} />{text("Mensajería privada", "Private messaging")}</label>
          <label className={styles.check}><input type="checkbox" name="can_create_events" value="yes" checked={draft.events}
            onChange={event => setDraft({ ...draft, events: event.target.checked })} />{text("Crear actividades propias en su calendario", "Create activities in their own calendar")}</label>
        </fieldset>
        <fieldset className={s.fieldset} disabled={!draft.active}>
          <legend>{text("Permisos comerciales", "Commercial permissions")}</legend>
          {commercialPermissions.map(([key, es, en]) => <label key={key} className={styles.check}>
            <input type="checkbox" name="commercial_permissions" value={key} checked={draft.commercial.includes(key)}
              onChange={event => setDraft({ ...draft, commercial: event.target.checked ? [...draft.commercial, key] : draft.commercial.filter(value => value !== key) })} />
            {text(es, en)}
          </label>)}
        </fieldset>
        {needsActivationReview && <div className={styles.review}>
          <p>{text("Al activar el acceso volverá a ver los clientes, leads y actividades que sigan asignados. Revisa las asignaciones antes de continuar.",
            "Enabling access restores visibility of clients, leads and activities still assigned to this person. Review assignments before continuing.")}</p>
          <nav className={s.actions} aria-label={text("Revisar asignaciones", "Review assignments")}>
            <a href="#staff-clients">{text("Clientes", "Clients")}</a><a href="#seller-assign">{text("Leads de vendedores", "Seller leads")}</a>
            <a href="#staff-leads">{text("Leads compartidos", "Shared leads")}</a><a href="#agent-calendars">{text("Calendario", "Calendar")}</a>
          </nav>
          <label className={styles.check}><input type="checkbox" name="confirm_activation" value="yes" required checked={draft.activationReviewed}
            onChange={event => setDraft({ ...draft, activationReviewed: event.target.checked })} />
            {text("Revisé los permisos y las asignaciones; confirmo la activación del acceso.", "I reviewed permissions and assignments and confirm enabling access.")}
          </label>
        </div>}
        {!draft.active && <p className={s.muted}>{text("Guardar sin acceso revoca todos los permisos del portal y comerciales. El historial y las asignaciones se conservan.",
          "Saving without access revokes all portal and commercial permissions. History and assignments are retained.")}</p>}
        <div className={s.actions}>
          <button type="submit" className={s.button} aria-busy={saving}>{saving ? text("Guardando…", "Saving…") : text("Guardar cambios", "Save changes")}</button>
          <button type="button" className={s.button} onClick={() => setEditing(false)}>{text("Cerrar edición", "Close editor")}</button>
        </div>
      </fieldset>
    </form>}
    <dialog ref={dialog} className={styles.dialog} aria-labelledby={`employee-remove-title-${id}`} aria-describedby={`employee-remove-description-${id}`}
      onClose={resetRemoval} onCancel={event => { if (removing) event.preventDefault(); }}>
      {removeStep > 0 && <>
        <p className={s.eyebrow}>{text(`Confirmación ${removeStep} de 2`, `Confirmation ${removeStep} of 2`)}</p>
        <h2 id={`employee-remove-title-${id}`}>{text(`Eliminar del equipo a ${name}`, `Remove ${name} from the team`)}</h2>
        <p className={s.muted}>{email}</p>
        <p id={`employee-remove-description-${id}`}>{text("Se revoca su acceso y se vacían sus permisos. La cuenta, las ventas, las comisiones y el historial se conservan. La ficha quedará en «Sin acceso / bajas» y podrá reactivarse desde Editar.",
          "Access is revoked and permissions are cleared. The account, sales, commissions and history are retained. The record moves to “No access / offboarded” and can be reactivated through Edit.")}</p>
        <p className={s.muted}>{text("Las asignaciones se conservan para revisarlas o reasignarlas desde sus controles actuales.",
          "Assignments are retained so they can be reviewed or reassigned through their existing controls.")}</p>
        {removeStep === 1 ? <div className={s.actions}>
          <button type="button" className={s.button} onClick={closeRemoval} autoFocus>{text("Cancelar", "Cancel")}</button>
          <button type="button" className={s.button} onClick={() => { setFirstConfirmed(true); setRemoveStep(2); }}>
            {text("Sí, continuar a la segunda confirmación", "Yes, continue to the second confirmation")}
          </button>
        </div> : <form action={remove} className={s.form} onSubmit={event => {
          guardSubmit(event, removeInFlight); if (!event.defaultPrevented) setRemovalAttempted(true);
        }}>
          <input type="hidden" name="employee_id" value={id} />
          <input type="hidden" name="expected_updated_at" value={reviewedVersion} />
          <input type="hidden" name="confirm_remove_access" value={firstConfirmed ? "yes" : ""} />
          {removalAttempted && !removing && removeState.error && <p ref={removeError} tabIndex={-1} role="alert" className={styles.error}>{errorText(removeState.error)}</p>}
          <fieldset disabled={removing} className={styles.fields}>
            <label className={s.field}>{text("Escribe ELIMINAR para confirmar", "Type REMOVE to confirm")}
              <input ref={phraseInput} name="confirm_remove_team" value={phrase} autoComplete="off" required
                onChange={event => setPhrase(event.target.value)} />
            </label>
            <div className={s.actions}>
              <button type="button" className={s.button} onClick={closeRemoval}>{text("Cancelar", "Cancel")}</button>
              <button type="submit" className={`${s.button} ${styles.danger}`} aria-busy={removing}
                disabled={!firstConfirmed || phrase.trim().toUpperCase() !== keyword}>
                {removing ? text("Revocando acceso…", "Revoking access…") : text("Confirmar baja del equipo", "Confirm removal from team")}
              </button>
            </div>
          </fieldset>
        </form>}
      </>}
    </dialog>
  </div>;
}
