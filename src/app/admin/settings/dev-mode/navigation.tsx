"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { DEV_MODE, SECTIONS, devModeSection } from "@/lib/dev-mode/registry";
import { pick, type Lang } from "@/lib/i18n";
import s from "./dev-mode.module.css";

export function DevModeNavigation({ lang }: { lang: Lang }) {
  const active = devModeSection(usePathname());
  return <nav className={s.nav} aria-label={pick(lang, "Herramientas de ingeniería", "Engineering tools")}>
    {SECTIONS.map(([key, es, en]) => <Link key={key} href={key === "overview" ? DEV_MODE : `${DEV_MODE}/${key}`}
      aria-current={active === key ? "page" : undefined}>{pick(lang, es, en)}</Link>)}
  </nav>;
}
