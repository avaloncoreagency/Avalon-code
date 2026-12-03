export const DEV_MODE = "/admin/settings/dev-mode";
export const LIBRARY = "/admin/workspace/library";
export const SECTIONS = [
  ["overview", "Panel técnico", "Dev Dashboard"],
  ["source", "Código fuente", "Source Code Center"],
  ["superpowers", "Superpoderes", "Avalon Superpowers"],
  ["repositories", "Repositorios", "Repositories"],
  ["bridges", "Bridges", "Bridges"],
  ["infrastructure", "Infraestructura", "Infrastructure"],
  ["deployments", "Despliegues", "Deployments"],
  ["recovery", "Seguridad y recuperación", "Security & Recovery"],
  ["activity", "Actividad", "Activity & Logs"],
] as const;
export const BRIDGES = [
  ["Dev Bridge", "/admin/dev-bridge", "PR, CI y handoffs de ingeniería.", "Engineering PRs, CI and handoffs."],
  ["Project Bridge", LIBRARY, "Importaciones privadas, versiones y restauración.", "Private imports, versions and restoration."],
  ["Creative Bridge", "/admin/creative-bridge", "Recursos creativos, evidencias y referencias.", "Creative assets, evidence and references."],
] as const;
export const CATEGORIES = ["vision", "voice", "automation", "memory", "builder", "guardian", "hunter", "creative"] as const;
export const REVIEW = ["discovered", "evaluating", "approved", "blocked", "archived"] as const;
export const sourceHref = (id: string) => `${LIBRARY}/${id}`;

/** Legacy bridge URLs belong to Dev Mode without breaking existing handoff links. */
export function devModeSection(pathname: string) {
  const path = pathname.replace(/\/+$/, "");
  if (path === "/admin/dev-bridge" || path.startsWith("/admin/dev-bridge/")) return "bridges";
  if (path === DEV_MODE) return "overview";
  return SECTIONS.find(([key]) => key !== "overview" && path === `${DEV_MODE}/${key}`)?.[0] ?? null;
}

export function repositorySlug(input: string) {
  const match = /^https:\/\/github\.com\/([\w-]+)\/([\w.-]+?)\/?$/i.exec(input.trim());
  if (!match) return null;
  const slug = match[1] + "/" + match[2].replace(/\.git$/i, "");
  return /^[\w-]{1,39}\/[\w.-]{1,100}$/.test(slug) && !/\/\.{1,2}$/.test(slug) ? slug.toLowerCase() : null;
}
