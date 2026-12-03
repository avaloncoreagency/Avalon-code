"use client";

import Link from "next/link";
import { useTransition } from "react";
import { useIsClient } from "@/lib/ui/page-scroll-lock";
import s from "./route-error.module.css";

/** A recoverable route error with an explicit next step in the selected language. */
export function RouteError({ reset, crm = false }: { reset: () => void; crm?: boolean }) {
  const es = !useIsClient() || document.documentElement.lang !== "en";
  const [pending, start] = useTransition();
  return <section className={s.panel} role="alert" aria-labelledby="route-error-title" aria-busy={pending}>
    <p className={s.eyebrow}>AVALON OS</p>
    <h1 id="route-error-title">{crm ? (es ? "No se pudo abrir el CRM" : "Could not open the CRM") : (es ? "No pudimos cargar esta sección" : "We could not load this section")}</h1>
    <p>{es ? "Comprueba tu conexión y vuelve a intentarlo. Si estabas guardando un cambio, revisa su estado antes de repetir la acción." : "Check your connection and try again. If you were saving a change, check its status before repeating the action."}</p>
    <div className={s.actions}>
      <button type="button" disabled={pending} onClick={() => start(reset)}>{pending ? (es ? "Reintentando…" : "Retrying…") : (es ? "Reintentar" : "Try again")}</button>
      <Link href="/admin/dashboard">{es ? "Volver a inicio" : "Back to home"}</Link>
    </div>
  </section>;
}
