/* eslint-disable @next/next/no-img-element -- pre-optimized static WebP with srcset/sizes; avoids the Vercel image-optimization quota. */
import type { Metadata, Viewport } from "next";
import { QuoteForm } from "@/components/public/quote-form";
import { publicTurnstileSiteKey } from "@/lib/security/turnstile";
import { COPY, GROUPS, SERVICE_ORDER, type Lang } from "@/components/public/landing/copy";
import { Icon } from "@/components/public/landing/icons";
import { AmbientVideo, Effects } from "@/components/public/landing/effects";
import { GrowthExperience } from "@/components/public/growth/experience";
import { INTRO_GUARD, LaunchIntro } from "@/components/public/growth/intro";
import { Journey, Reveal } from "@/components/public/landing/interactive";
import { UNIVERSE } from "@/components/public/landing/universe/copy";
import u from "@/components/public/landing/universe/universe.module.css";
import { SiteChrome, qs } from "@/components/public/landing/site-chrome";
import s from "@/components/public/landing/landing.module.css";

/** Canonical public origin. Previews and the admin host never set it: only the production site is indexable. */
const SITE_ORIGIN = "https://avaloncoreagency.com";
const META = {
  es: {
    title: "Avalon Core Agency | Agencia de IA y desarrollo digital",
    description: "Páginas web, CRM, marketing y recepcionistas con IA para contratistas, profesionales y empresas. Cuéntanos qué quieres mejorar.",
    og: "Más oportunidades. Menos tareas. Tu negocio, mejor conectado.", locale: "es_ES",
  },
  en: {
    title: "Avalon Core Agency | Websites, CRM & AI for Business",
    description: "Websites, CRM, marketing and AI receptionists for contractors, independent professionals and businesses. Tell us what you want to improve.",
    og: "More opportunities. Less busywork. A better-connected business.", locale: "en_US",
  },
} as const;

/**
 * Title, description and Open Graph locale follow the page language (?lang=en).
 * No canonical/hreflang here on purpose: Next.js strips the query string from `alternates`, which would point every
 * language at "/" and tell search engines the English page is a duplicate. The language relation is declared in
 * sitemap.xml instead, where the full URLs are kept.
 */
export async function generateMetadata({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }): Promise<Metadata> {
  const lang = (await searchParams).lang === "en" ? "en" : "es";
  const m = META[lang];
  return {
    metadataBase: new URL(SITE_ORIGIN),
    title: m.title,
    description: m.description,
    robots: { index: true, follow: true },
    openGraph: { title: "Avalon Core Agency", description: m.og, type: "website", siteName: "Avalon Core Agency", locale: m.locale },
  };
}

export const viewport: Viewport = { themeColor: "#050610", colorScheme: "dark", viewportFit: "cover" };

const WORK_ART = ["/brand/devices-960.webp", "/brand/automation-720.webp", "/brand/ecommerce-720.webp"];

/**
 * Reuses approved Higgsfield cinematic masters. Narrative is illustrative, not a customer case or outcome claim.
 * Server-rendered text + locally hosted optimized images: no generation API, player or heavy JS on page load.
 */
const CINEMA = {
  es: {
    eyebrow: "Una historia de crecimiento",
    title: "Todo empieza con una oportunidad.",
    intro: "Recorre cinco momentos de un negocio que empieza a conectar sus ideas, personas y herramientas.",
    label: "Explorar capítulo",
    explore: "Explora el universo",
    chapters: [
      { key: "ignition", number: "01", kicker: "La chispa", title: "Alguien descubre tu negocio.", body: "El primer contacto importa. Una experiencia digital clara convierte la curiosidad en una conversación posible.", detail: "De una primera impresión a una puerta abierta.", image: "ignition", action: "Ver soluciones", target: "#soluciones" },
      { key: "launch", number: "02", kicker: "El despegue", title: "Una idea empieza a moverse.", body: "Un website y una experiencia de compra bien diseñados ayudan a las personas a descubrir lo que ofreces y dar el siguiente paso.", detail: "Menos fricción. Más claridad.", image: "launch", action: "Probar experiencias", target: "#demos" },
      { key: "engine", number: "03", kicker: "El motor", title: "Las piezas trabajan conectadas.", body: "Organizar contactos, propuestas y seguimiento te permite ver el recorrido comercial sin perder contexto.", detail: "Cada herramienta tiene una función.", image: "engine", action: "Explorar el recorrido", target: "#como-funciona" },
      { key: "tree", number: "04", kicker: "La evolución", title: "El crecimiento se cultiva.", body: "Las buenas experiencias se construyen, se miden y se mejoran. Descubre nuestro árbol interactivo y explora las posibilidades.", detail: "Una metáfora interactiva, no una promesa de ingresos.", image: "tree", action: "Explorar el árbol", target: "#arbol" },
      { key: "horizon", number: "05", kicker: "El horizonte", title: "El siguiente capítulo empieza contigo.", body: "Cada negocio tiene una historia distinta. Avalon une diseño, experiencias digitales y procesos conectados para que puedas construir la tuya con claridad.", detail: "Una visión ilustrativa de posibilidades, sin prometer resultados específicos.", image: "horizon", action: "Contar nuestra historia", target: "#cotizacion" },
    ],
  },
  en: {
    eyebrow: "A story of growth",
    title: "Every journey starts with an opportunity.",
    intro: "Travel through five moments of a business connecting its ideas, people, and tools.",
    label: "Explore chapter",
    explore: "Explore the universe",
    chapters: [
      { key: "ignition", number: "01", kicker: "The spark", title: "Someone discovers your business.", body: "First impressions matter. A clear digital experience can turn curiosity into a conversation.", detail: "From a first impression to an open door.", image: "ignition", action: "See solutions", target: "#soluciones" },
      { key: "launch", number: "02", kicker: "The launch", title: "An idea starts moving.", body: "A thoughtfully designed website and shopping experience help people discover what you offer and take the next step.", detail: "Less friction. More clarity.", image: "launch", action: "Try experiences", target: "#demos" },
      { key: "engine", number: "03", kicker: "The engine", title: "The pieces work together.", body: "Organizing contacts, proposals, and follow-ups gives you a clearer picture of the customer journey.", detail: "Every tool has a purpose.", image: "engine", action: "See the process", target: "#como-funciona" },
      { key: "tree", number: "04", kicker: "The evolution", title: "Growth takes care.", body: "Great experiences are built, measured, and improved. Explore our interactive tree and discover what is possible.", detail: "An interactive metaphor, not an earnings promise.", image: "tree", action: "Explore the tree", target: "#arbol" },
      { key: "horizon", number: "05", kicker: "The horizon", title: "Your next chapter starts here.", body: "Every business has a different story. Avalon brings together design, digital experiences and connected processes to help you create yours with clarity.", detail: "An illustrative vision of possibilities, not a promise of specific outcomes.", image: "horizon", action: "Tell our story", target: "#cotizacion" },
    ],
  },
} as const;


export default async function Home({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const lang: Lang = params.lang === "en" ? "en" : "es";
  const rawServices = (Array.isArray(params.services) ? params.services.join(",") : params.services ?? "").slice(0, 160);
  const selected = new Set(rawServices.split(","));
  const initialServices = SERVICE_ORDER.filter(key => selected.has(key));
  const t = COPY[lang], q = qs(lang), U = UNIVERSE[lang];
  return (
    <SiteChrome lang={lang} scene="universe">
      <script dangerouslySetInnerHTML={{ __html: INTRO_GUARD }} />
      <LaunchIntro lang={lang} />
      <Effects />
      {/* I · THE IGNITION — the commercial message is server-rendered text (LCP); the 3D core lives in the backdrop. */}
      <section className={u.hero} data-universe-section="ignition" aria-labelledby="h-hero">
        <div className={u.heroInner}>
          <div className={u.heroCopy}>
            <p className={u.eyebrow}>{U.hero.eyebrow}</p>
            <h1 id="h-hero" className={u.title}><span>{U.hero.line1}</span> <span className={u.accent}>{U.hero.line2}</span></h1>
            <p className={u.sub}>{U.hero.sub}</p>
            <div className={u.heroCtas}>
              <a className={u.cta} data-magnet href="#cotizacion">{U.hero.primary}<Icon name="arrow" size={18} /></a>
              <a className={u.ctaGhost} href="#demos">{U.hero.secondary}</a>
            </div>
          </div>
        </div>
        <a className={u.scrollCue} href="#arbol"><span>{U.hero.scroll}</span><i aria-hidden="true" /></a>
      </section>

      {/* AVALON ULTIMATE 2.0 — the Business Growth Experience: tree → industry → demos → integrated journey. */}
      <GrowthExperience lang={lang} />

      {/* Higgsfield cinematic narrative: five swipeable chapters. */}
      <section id="historia" className={s.cinemaStory} aria-labelledby="h-cinema">
        <div className={s.cinemaIntro}>
          <p className={s.cinemaEyebrow}>{CINEMA[lang].eyebrow}</p>
          <h2 id="h-cinema">{CINEMA[lang].title}</h2>
          <p>{CINEMA[lang].intro}</p>
          <nav className={s.cinemaNav} aria-label={CINEMA[lang].label}>
            {CINEMA[lang].chapters.map(chapter => (
              <a key={chapter.key} href={`#cinema-${chapter.key}`}>{chapter.number}<span>{chapter.kicker}</span></a>
            ))}
          </nav>
        </div>
        <div className={s.cinemaRail} tabIndex={0} role="region" aria-label={CINEMA[lang].explore}>
          {CINEMA[lang].chapters.map((chapter, index) => (
            <article key={chapter.key} id={`cinema-${chapter.key}`} className={s.cinemaChapter} data-chapter={chapter.key} aria-labelledby={`cinema-title-${chapter.key}`}>
              <div className={s.cinemaVisual} aria-hidden="true">
                <picture>
                  <source media="(max-width: 699px)" srcSet={`/brand/u/${chapter.image}-m-720.webp`} />
                  <source media="(min-width: 1500px)" srcSet={`/brand/u/${chapter.image}-2400.webp`} />
                  <img src={`/brand/u/${chapter.image}-1280.webp`} alt="" width={1280} height={720} loading="lazy" decoding="async" />
                </picture>
                {chapter.key === "horizon" && <AmbientVideo src="/brand/u/horizon-loop.mp4" poster="/brand/u/horizon-1280.webp" />}
                <span className={s.cinemaHalo} />
                <span className={s.cinemaOrbit} />
                <span className={s.cinemaArtworkNumber}>{chapter.number}</span>
              </div>
              <div className={s.cinemaCopy}>
                <p className={s.cinemaOverline}><span>{chapter.number} / {String(CINEMA[lang].chapters.length).padStart(2, "0")}</span> {chapter.kicker}</p>
                <h3 id={`cinema-title-${chapter.key}`}>{chapter.title}</h3>
                <p className={s.cinemaBody}>{chapter.body}</p>
                <p className={s.cinemaDetail}>{chapter.detail}</p>
                <a href={chapter.target} className={s.cinemaAction}>{chapter.action}<Icon name="arrow" size={17} /></a>
                <span className={s.cinemaProgress} aria-hidden="true" style={{ "--chapter-progress": `${((index + 1) / CINEMA[lang].chapters.length) * 100}%` } as React.CSSProperties} />
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* Services explained by the result they produce. */}
      <section id="soluciones" className={s.section} aria-labelledby="h-eco">
        <div className={s.wrap}>
          <Reveal className={s.head}><p className={s.eyebrow}>{t.eco.eyebrow}</p><h2 id="h-eco" className={s.h2}>{t.eco.title}</h2><p className={s.sub}>{t.eco.lead}</p></Reveal>
          <div className={s.groups}>{GROUPS.map(g => <div key={g.key}>
            <p className={s.groupTitle}>{t.eco.groups[g.key]}</p>
            <div className={s.cards}>{g.services.map((k, i) => { const v = t.services[k]; return (
              <Reveal key={k} className={s.card} delay={i * 80} spot>
                <span className={s.cardIcon}><Icon name={k} /></span>
                <h3>{v.name}</h3><p>{v.short}</p>
                <ul className={s.benefits}>{v.benefits.map(b => <li key={b}><Icon name="check" size={16} />{b}</li>)}</ul>
                <div className={s.cardLinks}><a href={`/soluciones/${k}${q}`}>{t.eco.explore}<Icon name="arrow" size={16} /></a><a href={`/?${lang === "en" ? "lang=en&" : ""}services=${k}#cotizacion`}>{t.eco.propose}</a></div>
              </Reveal>); })}</div>
          </div>)}</div>
        </div>
      </section>

      {/* Working with Avalon */}
      <section id="como-funciona" className={`${s.section} ${s.journeySec}`} aria-labelledby="h-journey">
        <div className={s.wrap}>
          <Reveal className={s.head}><p className={s.eyebrow}>{t.journey.eyebrow}</p><h2 id="h-journey" className={s.h2}>{t.journey.title}</h2></Reveal>
          <Journey lang={lang} />
        </div>
      </section>

      {/* Examples (clearly labelled until real, authorized cases exist) */}
      <section id="proyectos" className={s.section} aria-labelledby="h-work">
        <div className={s.wrap}>
          <Reveal className={s.head}><p className={s.eyebrow}>{t.work.eyebrow}</p><h2 id="h-work" className={s.h2}>{t.work.title}</h2><p className={s.sub}>{t.work.lead}</p></Reveal>
          <div className={s.workGrid}>{t.work.items.map(([h, p], i) => <Reveal key={h} className={s.work} delay={i * 90} spot>
            <div className={s.workArt}><img src={WORK_ART[i]} alt="" width={960} height={600} loading="lazy" decoding="async" /></div>
            <div className={s.workBody}><span className={s.badge}>{t.work.badge}</span><h3>{h}</h3><p>{p}</p></div>
          </Reveal>)}</div>
        </div>
      </section>

      {/* 07 · FAQ — native details keep the answers accessible without JavaScript. */}
      <section id="preguntas" className={s.section} aria-labelledby="h-faq">
        <div className={s.wrap}>
          <Reveal className={s.head}><p className={s.eyebrow}>{t.faq.eyebrow}</p><h2 id="h-faq" className={s.h2}>{t.faq.title}</h2></Reveal>
          <div className={s.faqGrid}>{t.faq.items.map(([question, answer]) => <details key={question} className={s.faqItem}>
            <summary>{question}</summary><p>{answer}</p>
          </details>)}</div>
        </div>
      </section>

      {/* 08 · Contact */}
      <section id="cotizacion" className={s.section} aria-labelledby="h-quote">
        <div className={s.wrap}>
          <div className={s.contact}>
            <div className={s.contactArt} aria-hidden="true">
              <picture>
                <source media="(max-width: 760px)" srcSet="/brand/u/observatory-mobile.webp" />
                <img className={s.contactBg} src="/brand/u/observatory-wide.webp" alt="" width={1920} height={824} loading="lazy" decoding="async" />
              </picture>
              <AmbientVideo className={s.contactMotion} src="/brand/u/observatory-loop.mp4" />
            </div>
            <div className={s.contactGrid}>
              <div><p className={s.eyebrow}>{t.contact.eyebrow}</p><h2 id="h-quote" className={s.h2}>{t.contact.title}</h2><p className={s.lead}>{t.contact.lead}</p>
                <ul className={s.points}>{t.contact.points.map(x => <li key={x}><Icon name="check" size={18} />{x}</li>)}</ul>
                <p className={s.needs}>{t.contact.other}</p></div>
              <div className={s.formCard}><QuoteForm lang={lang} initialServices={initialServices} turnstileSiteKey={publicTurnstileSiteKey()} /></div>
            </div>
          </div>
        </div>
      </section>
    </SiteChrome>
  );
}
