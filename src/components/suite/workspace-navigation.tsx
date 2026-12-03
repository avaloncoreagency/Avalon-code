"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ComponentProps } from "react";
import { pick, type Lang } from "@/lib/i18n";
import { Icon } from "./icons";
import { modules } from "./modules";
import s from "./suite.module.css";

type IconName = ComponentProps<typeof Icon>["name"];
type Destination = {
  href: string;
  label: [string, string];
  icon: IconName;
};
type Group = { label: [string, string]; icon: IconName; links: Destination[] };

const crm = "/admin/workspace/crm";
const item = (href: string, es: string, en: string, icon: IconName): Destination => ({ href, label: [es, en], icon });

const daily = [
  item("/admin/dashboard", "Inicio", "Home", "dashboard"),
  item(`${crm}/leads`, "Leads Pipeline", "Leads Pipeline", "crm"),
  item(`${crm}/quotes`, "Cotizaciones", "Quotes", "blueprint"),
  item(`${crm}/sales`, "Ventas", "Sales", "store"),
  item(`${crm}/clients`, "Clientes 360°", "Clients 360°", "profile"),
  item("/admin/search", "Buscar", "Search", "search"),
];

const team: Group = { label: ["Equipo", "Team"], icon: "communications", links: [
  item(`${crm}/calendar`, "Calendario", "Calendar", "clock"),
  item(`${crm}/tasks`, "Tareas", "Tasks", "check"),
  item(`${crm}/messages`, "Mensajes internos", "Internal messages", "chatbots"),
  item(`${crm}/notifications`, "Avisos", "Notifications", "bell"),
  item(`${crm}/activity`, "Centro de actividad", "Activity center", "dashboard"),
] };

const operations: Group = { label: ["Operaciones CRM", "CRM operations"], icon: "crm", links: [
  item(`${crm}/inbound`, "Solicitudes del sitio", "Website inquiries", "website"),
  item(`${crm}/onboarding`, "Onboarding y entregas", "Onboarding & delivery", "check"),
  item(`${crm}/documents`, "Biblioteca documental", "Document library", "blueprint"),
  item(`${crm}/communications`, "Comunicaciones", "Communications", "communications"),
  item(`${crm}/desk`, "Bandeja comercial", "Sales desk", "crm"),
  item(`${crm}/overview`, "Resumen y consumo", "Overview and usage", "dashboard"),
  item(`${crm}/sales/new`, "Registrar venta", "Record sale", "plus"),
  item(`${crm}/kpis`, "Estadísticas", "Analytics", "dashboard"),
  item(`${crm}/ai-usage`, "Uso de IA", "AI usage", "spark"),
  item(`${crm}/settings`, "Configuración del CRM", "CRM settings", "settings"),
  item("/admin/settings/communications", "Comunicaciones con clientes", "Client communications", "communications"),
] };

const products: Group = { label: ["Productos", "Products"], icon: "blueprint", links: [
  ...modules.filter(module => module.key !== "crm").map(module => item(module.href, module.name, module.name, module.icon)),
  item("/admin/workspace/library", "Biblioteca de productos", "Product library", "blueprint"),
] };

const account = [
  item("/admin/staff", "AGENT PORTAL", "AGENT PORTAL", "crm"),
  item("/admin/settings", "Configuración", "Settings", "settings"),
  item("/admin/security", "Seguridad", "Security", "shield"),
  item("/admin/profile", "Perfil", "Profile", "profile"),
];

const radarTool = item(`${crm}/hunter`, "Radar / Lead Hunter", "Radar / Lead Hunter", "search");
const aliases = [
  [`${crm}/lead`, `${crm}/leads`],
  ["/admin/workspace/ai-receptionist", "/admin/workspace/ai-communications"],
  ["/admin/workspace/ai-chatbots", "/admin/workspace/ai-communications"],
  ["/admin/dev-bridge", "/admin/settings"],
] as const;

function containsPath(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function WorkspaceNavigation({ lang, radarEnabled }: { lang: Lang; radarEnabled: boolean }) {
  const pathname = usePathname();
  const currentPath = aliases.find(([from]) => containsPath(pathname, from))?.[1] ?? pathname;
  const groups = [team, { ...operations, links: [...operations.links, ...(radarEnabled ? [radarTool] : [])] }, products];
  const current = [...daily, ...groups.flatMap(group => group.links), ...account].reduce<Destination | undefined>((selected, destination) =>
    containsPath(currentPath, destination.href) && (!selected || destination.href.length > selected.href.length) ? destination : selected, undefined);

  const links = (destinations: Destination[]) => destinations.map(destination => {
    const label = pick(lang, ...destination.label);
    return <li key={destination.href}>
      <Link className={s.navItem} href={destination.href} title={label} aria-label={label} aria-current={current === destination ? "page" : undefined}>
        <Icon name={destination.icon} /><span className={s.navLabel}>{label}</span>
      </Link>
    </li>;
  });

  return <nav aria-label={pick(lang, "Navegación principal", "Main navigation")} className={s.nav}>
    <ul className={s.navList}>{links(daily)}</ul>
    <div className={s.navSections}>
      {groups.map(group => {
        const label = pick(lang, ...group.label);
        const active = current !== undefined && group.links.includes(current);
        return <details key={`${group.label[1]}-${active}`} open={active || undefined} className={s.navSection}>
          <summary className={s.navSummary} title={label} aria-label={label}>
            <Icon name={group.icon} /><span className={s.navLabel}>{label}</span><Icon name="chevron" size={14} className={s.navChevron} />
          </summary>
          <ul className={`${s.navList} ${s.navSectionLinks}`}>{links(group.links)}</ul>
        </details>;
      })}
    </div>
    <p className={s.navGroup}>{pick(lang, "Administración", "Administration")}</p>
    <ul className={s.navList}>{links(account)}</ul>
  </nav>;
}
