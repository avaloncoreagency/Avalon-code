import Link from "next/link";
import type { ReactNode } from "react";
import { Suite } from "@/components/suite/suite";
import { PageHeader } from "@/components/os/ui";
import { requireOwner } from "@/lib/auth/session";
import { DEV_MODE, SECTIONS } from "@/lib/dev-mode/registry";
import { pick } from "@/lib/i18n";
import { getLang } from "@/lib/i18n-server";
import s from "./dev-mode.module.css";

export const dynamic = "force-dynamic";

export default async function Layout({ children }: { children: ReactNode }) {
  await requireOwner();
  const lang = await getLang();
  return <Suite active="settings">
    <PageHeader eyebrow={pick(lang,"Solo propietarios","Owners only")} title="Developer Mode"
      crumbs={[{ href: "/admin/settings", label: pick(lang,"Configuración","Settings") }]} />
    <nav className={s.nav} aria-label={pick(lang,"Herramientas de ingeniería","Engineering tools")}>
      {SECTIONS.map(([key, es, en]) => <Link key={key} href={key === "overview" ? DEV_MODE : `${DEV_MODE}/${key}`}>{pick(lang,es,en)}</Link>)}
    </nav>
    <div className={s.body}>{children}</div>
  </Suite>;
}
