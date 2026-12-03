import type { SupabaseClient } from "@supabase/supabase-js";
import { Badge } from "@/components/os/ui";
import s from "@/components/os/os.module.css";
import { pick, type Lang } from "@/lib/i18n";
import { appOrigin, loadCompany, signerForUser } from "@/lib/comms/company-server";
import { renderAgentInvite } from "@/lib/comms/email";
import { inlineEmailPreviewLogo } from "@/lib/comms/email-preview";
import { updateInviteSender } from "./invite-actions";

/**
 * AGENT PORTAL · invitation identity. Mounted inside the Agent Portal (`/admin/staff`) next to «Invitar agente».
 * Shows Avalon's sender record and evidence reported by an owner, never inferred SMTP health.
 * The illustrative signature comes from the SIGNED-IN owner (resolved server-side, never from a browser parameter).
 * Supabase Auth uses its own SMTP settings and invitation template for the real e-mail.
 */
export async function AgentInvitationPanel({ supabase, userId, lang, status }: { supabase: SupabaseClient; userId: string; lang: Lang; status?: string | null }) {
  const t = (es: string, en: string) => pick(lang, es, en);
  const [company, signer] = await Promise.all([loadCompany(supabase), signerForUser(supabase, userId, lang)]);
  const origin = appOrigin(), row = company.ready ? company.row : null;
  const invite = row && signer ? renderAgentInvite({ lang, inviter: signer, inviteeName: t("Nombre del agente", "Agent name"), roleLabel: t("Agente comercial", "Sales agent"),
    actionUrl: `${origin}/admin/signup`, expiresHours: 24, company: company.contact, origin }) : null;
  const previewHtml = invite ? await inlineEmailPreviewLogo(invite.html, origin).catch(() => null) : null;
  const senderState = !row ? "unavailable" : row.invite_sender_status === "failed" ? "failed"
    : row.invite_sender_status === "verified" && row.invite_sender_evidence.trim().length >= 10 ? "evidence-recorded" : "pending";
  const senderLabel = {
    pending: t("Verificación pendiente", "Verification pending"),
    failed: t("Verificación fallida", "Verification failed"),
    "evidence-recorded": t("Evidencia registrada", "Evidence recorded"),
    unavailable: t("Estado no disponible", "Status unavailable"),
  }[senderState];

  return <section className={s.panel} aria-labelledby="agent-invite-identity" data-agent-invite-identity={senderState}>
    <div className={s.panelHead}><h2 id="agent-invite-identity">{t("Identidad de las invitaciones", "Invitation identity")}</h2></div>
    {status === "saved" && <p className={s.flash} data-tone="ok" role="status">{t("Registro del remitente guardado en Avalon. La configuración SMTP no ha cambiado.", "Sender record saved in Avalon. SMTP settings have not changed.")}</p>}
    {status === "invalid" && <p className={s.flash} data-tone="error" role="alert">{t("Revisa el correo y el estado. Para registrar evidencia, describe la comprobación real con al menos 10 caracteres.", "Check the email and status. To record evidence, describe the real verification in at least 10 characters.")}</p>}
    {status === "save-failed" && <p className={s.flash} data-tone="error" role="alert">{t("No se pudo confirmar el guardado. Comprueba los valores del registro antes de volver a intentarlo.", "The save could not be confirmed. Check the recorded values before trying again.")}</p>}
    <dl data-invite-identity style={{ display: "grid", gap: 12, margin: "0 0 12px" }}>
      <div data-sender="invite"><dt className={s.meta}>{t("Remitente registrado en Avalon", "Sender recorded in Avalon")}</dt>
        <dd style={{ margin: 0, overflowWrap: "anywhere" }}>{row ? row.invite_sender_email : t("No disponible", "Unavailable")}{" "}
          <Badge tone={senderState === "failed" ? "danger" : senderState === "evidence-recorded" ? "info" : senderState === "unavailable" ? "neutral" : "warn"}>{senderLabel}</Badge></dd></div>
      <div><dt className={s.meta}>{t("Firma del propietario (referencia)", "Owner signature (reference)")}</dt>
        <dd style={{ margin: 0, overflowWrap: "anywhere" }}>{signer ? <><strong>{signer.name}</strong>{signer.title ? ` · ${signer.title} | Avalon Core Agency` : ""}</> : <Badge tone="warn">{t("Propietario no identificado", "Owner not identified")}</Badge>}</dd></div>
    </dl>
    <p className={s.meta}>{t("Guardar este registro no cambia el remitente ni la configuración SMTP de Supabase Auth. El estado refleja la evidencia registrada en Avalon; no comprueba ni bloquea el envío de invitaciones.",
      "Saving this record does not change the sender or SMTP settings in Supabase Auth. This status reflects the evidence recorded in Avalon; it does not check or block invitation delivery.")}</p>
    {senderState === "failed" && <p className={s.meta}>{t("Un propietario registró una comprobación fallida. Revisa la causa y actualiza la evidencia cuando se haya resuelto.", "An owner recorded a failed verification. Review the cause and update the evidence once it is resolved.")}</p>}
    {senderState === "evidence-recorded" && <p className={s.meta}>{t("Un propietario registró evidencia. Esto no confirma el estado actual de SMTP ni garantiza la entrega de una nueva invitación.", "An owner recorded evidence. This does not confirm current SMTP health or guarantee delivery of a new invitation.")}</p>}
    <details className={s.details}><summary>{t("Cómo comprobar el remitente", "How to verify the sender")}</summary>
      <ol className={s.meta}>
        <li>{t("Comprueba en Supabase Auth que la configuración SMTP y la dirección «De» correspondan al remitente que quieres usar.", "In Supabase Auth, check that the SMTP settings and From address match the sender you intend to use.")}</li>
        <li>{t("Revisa un correo real recibido: remitente, fecha y resultados SPF/DKIM de sus cabeceras. Si aún no tienes esa evidencia, mantén la verificación pendiente.", "Review a real received email: sender, date and SPF/DKIM results in its headers. Keep verification pending until you have that evidence.")}</li>
        <li>{t("Registra aquí un resumen de la comprobación y su resultado. No incluyas contraseñas, códigos ni enlaces de activación.", "Record a summary of the check and its result here. Do not include passwords, codes or activation links.")}</li>
      </ol>
    </details>
    {!row ? <p className={s.meta} role="status">{t("No se pudo cargar el registro del remitente. Vuelve a abrir esta página para comprobarlo; no se ha determinado el estado de SMTP.", "The sender record could not be loaded. Reopen this page to check it; SMTP status has not been determined.")}</p> :
    <details className={s.details} open={status === "invalid" || status === "save-failed"}><summary>{t("Cambiar remitente o registrar evidencia", "Change sender or record evidence")}</summary>
      <form action={updateInviteSender} className={s.form} data-invite-sender-form>
        <label className={s.field}>{t("Remitente de invitaciones", "Invitation sender")}<input className={s.input} name="invite_sender_email" type="email" required maxLength={254} defaultValue={row.invite_sender_email} /></label>
        <label className={s.field}>{t("Estado del registro", "Record status")}<select className={s.select} name="invite_sender_status" defaultValue={row.invite_sender_status}>
          <option value="unverified">{t("Verificación pendiente", "Verification pending")}</option><option value="verified">{t("Evidencia registrada por un propietario", "Evidence recorded by an owner")}</option><option value="failed">{t("Verificación fallida", "Verification failed")}</option></select></label>
        <label className={s.field}>{t("Resumen de la evidencia real", "Summary of real evidence")}<textarea className={s.textarea} name="invite_sender_evidence" maxLength={1000} rows={3} defaultValue={row.invite_sender_evidence} /></label>
        <button className={s.btnPrimary} type="submit">{t("Guardar registro del remitente", "Save sender record")}</button>
      </form>
    </details>}
    <details className={s.details} open><summary>{t("Vista ilustrativa de la invitación", "Illustrative invitation preview")}</summary>
      {invite ? <><p className={s.meta}>{t("Esta muestra usa tu nombre y cargo del perfil. El correo real utiliza la plantilla y el SMTP de Supabase Auth; su firma y remitente pueden diferir. Aquí no se envía una invitación.", "This sample uses your profile name and title. The real email uses the Supabase Auth template and SMTP settings; its signature and sender may differ. No invitation is sent here.")}</p>
        <p className={s.meta}>{t("Asunto de ejemplo", "Sample subject")}: <strong>{invite.subject}</strong></p>
        {previewHtml ? <iframe title={invite.subject} sandbox="" srcDoc={previewHtml} data-preview="invite" style={{ width: "100%", height: 620, border: 0, borderRadius: 12, background: "#fff" }} />
          : <p className={s.meta} role="status">{t("No se pudo cargar la vista ilustrativa. Vuelve a abrir la página para reintentarlo.", "The illustrative preview could not be loaded. Reopen this page to retry.")}</p>}</>
        : <p className={s.meta}>{!row ? t("La vista ilustrativa estará disponible cuando se pueda leer el registro del remitente.", "The illustrative preview will be available when the sender record can be read.") : t("No se pudo identificar al propietario conectado: no se muestra una firma inventada.", "Could not identify the signed-in owner: no invented signature is shown.")}</p>}
    </details>
  </section>;
}
