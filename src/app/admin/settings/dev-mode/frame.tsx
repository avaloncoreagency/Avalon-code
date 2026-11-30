import type { ReactNode } from "react";
import { Suite } from "@/components/suite/suite";
import { PageHeader } from "@/components/os/ui";
import { requireOwner } from "@/lib/auth/session";
import { getLang } from "@/lib/i18n-server";
import { pick } from "@/lib/i18n";
import { DevModeNavigation } from "./navigation";
import s from "./dev-mode.module.css";

export async function DevModeFrame({ children }: { children: ReactNode }) {
  await requireOwner();
  const lang = await getLang();
  return <Suite active="settings">
    <PageHeader eyebrow={pick(lang, "Opciones de desarrollo · solo propietarios", "Development options · owners only")} title="Developer Mode"
      description={pick(lang, "Código, recursos, bridges y continuidad del trabajo en un mismo lugar.", "Source, resources, bridges and work continuity in one place.")}
      crumbs={[{ href: "/admin/settings", label: pick(lang, "Configuración", "Settings") }]} />
    <DevModeNavigation lang={lang} />
    <div className={s.body}>{children}</div>
  </Suite>;
}
