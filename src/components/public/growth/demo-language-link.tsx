"use client";
import { useEffect, useState, type ReactNode } from "react";
import { readDemoLink } from "./share-link";
import { SERVICE_ORDER, type Lang } from "../landing/copy";

const PUBLIC_ANCHORS = new Set([
  "#contenido", "#arbol", "#industria", "#demos", "#recorrido", "#historia",
  "#cinema-ignition", "#cinema-launch", "#cinema-engine", "#cinema-tree", "#cinema-horizon",
  "#soluciones", "#como-funciona", "#proyectos", "#preguntas", "#cotizacion",
]);

/** Switch language without dropping the visitor's public quote/showroom context.
 * Only public catalog keys and known anchors survive; no arbitrary params or form values. */
function languageHref(lang: Lang, path: string, search = "", hash = "") {
  const next = lang === "es" ? "en" : "es";
  const params = new URLSearchParams();
  if (next === "en") params.set("lang", next);
  if (path !== "/") return path + (params.toString() ? "?" + params : "");

  const input = new URLSearchParams(search);
  const hasDemo = input.has("demo") || input.has("industry");
  if (hasDemo) {
    const selection = readDemoLink(search);
    params.set("lang", next);
    params.set("industry", selection.industry);
    params.set("demo", selection.demo);
  }
  // Match the homepage's existing bounded service parser and canonical ordering.
  const selected = new Set(input.getAll("services").join(",").slice(0, 160).split(","));
  const services = SERVICE_ORDER.filter(key => selected.has(key));
  if (services.length) params.set("services", services.join(","));

  const anchor = PUBLIC_ANCHORS.has(hash) ? hash : services.length ? "#cotizacion" : hasDemo ? "#demos" : "";
  const query = params.toString();
  return path + (query ? "?" + query : "") + anchor;
}

export function DemoLanguageLink({ lang, path, className, label, children }: { lang: Lang; path: string; className: string; label: string; children: ReactNode }) {
  const [href, setHref] = useState(() => languageHref(lang, path));
  useEffect(() => {
    const refresh = () => setHref(languageHref(lang, path, window.location.search, window.location.hash));
    refresh();
    window.addEventListener("hashchange", refresh);
    window.addEventListener("popstate", refresh);
    return () => {
      window.removeEventListener("hashchange", refresh);
      window.removeEventListener("popstate", refresh);
    };
  }, [lang, path]);

  // Use native navigation with the current URL, including a fragment changed since hydration.
  return <a className={className} href={href} hrefLang={lang === "es" ? "en" : "es"} aria-label={label}
    onClick={event => { event.currentTarget.href = languageHref(lang, path, window.location.search, window.location.hash); }}>
    {children}
  </a>;
}
