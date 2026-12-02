"use client";

import { useState } from "react";
import { useFormStatus } from "react-dom";
import { signIn } from "@/app/login/actions";
import { LanguageSwitch } from "@/components/suite/language-switch";
import { HumanVerification } from "./human-verification";
import type { Lang } from "@/lib/i18n";
import styles from "./login-panel.module.css";

const copy = {
  en: {
    pending: "Signing in…", email: "Email address", password: "Password", login: "Log in",
    callback: "Sign-in could not be completed. Please start again.", unauthorized: "This account is not authorized to access the admin portal.", invalid: "Unable to sign in. Check your email and password.", unavailable: "Avalon could not connect to authentication right now. Your password has not been rejected; please try again shortly.", throttled: "Too many attempts. Please wait a few minutes and try again.",
    human: "Human verification was not completed. Please verify and try again.", humanUnavailable: "Human verification is temporarily unavailable. Please retry shortly.",
  },
  es: {
    pending: "Iniciando sesión…", email: "Correo electrónico", password: "Contraseña", login: "Iniciar sesión",
    callback: "No se pudo completar el acceso. Inicia el proceso de nuevo.", unauthorized: "Esta cuenta no está autorizada para acceder al portal administrativo.", invalid: "No se pudo iniciar sesión. Comprueba tu correo y contraseña.", unavailable: "Avalon no pudo conectar con el servicio de acceso. Esto no significa que tu contraseña sea incorrecta. Inténtalo de nuevo en un momento.", throttled: "Demasiados intentos. Espera unos minutos e inténtalo de nuevo.",
    human: "No se completó la verificación humana. Verifícate e inténtalo otra vez.", humanUnavailable: "La verificación humana no está disponible por ahora. Inténtalo nuevamente en un momento.",
  },
};

function Submit({ label, pendingLabel, humanVerified }: { label: string; pendingLabel: string; humanVerified: boolean }) {
  const { pending } = useFormStatus();
  return <button className={styles.submit} type="submit" disabled={pending || !humanVerified} aria-busy={pending}>
    <span>{pending ? pendingLabel : label}</span><span aria-hidden="true">→</span>
  </button>;
}

export function LoginPanel({ error, updated, initialLanguage = "es", turnstileSiteKey }: { error?: string; updated?: boolean; initialLanguage?: Lang; turnstileSiteKey?: string }) {
  const [showPassword, setShowPassword] = useState(false);
  const [humanToken, setHumanToken] = useState("");
  const [language, setLanguage] = useState<Lang>(initialLanguage);
  const t = copy[language];
  const message = error ? ({ callback: t.callback, unauthorized: t.unauthorized, invalid: t.invalid, throttled: t.throttled, unavailable: t.unavailable, human: t.human, "human-unavailable": t.humanUnavailable }[error] ?? t.callback) : null;

  return <main className={styles.scene} lang={language}>
    <LanguageSwitch lang={language} className={styles.languages} onChange={setLanguage} />
    <header className={styles.brand}><div className={styles.wordmark}>AVALON</div><div className={styles.agency}>CORE AGENCY</div></header>
    <section className={styles.panel} aria-labelledby="admin-login">
      <svg className={styles.emblem} viewBox="0 0 140 130" aria-hidden="true"><defs><linearGradient id="avalon-mark" x1="0" y1="1" x2="1" y2="0"><stop stopColor="#00eaff"/><stop offset=".48" stopColor="#6750ff"/><stop offset="1" stopColor="#fa59ff"/></linearGradient></defs><circle cx="70" cy="64" r="57" fill="none" stroke="#7334d0" opacity=".5"/><path d="M70 12 131 112H99L70 62 40 112H9ZM70 79 91 115H49Z" fill="url(#avalon-mark)"/></svg>
      <h1 id="admin-login">Admin Login</h1>
      {updated && <p role="status">{language === "es" ? "Contraseña guardada. Inicia sesión; el acceso requiere autorización." : "Password saved. Sign in; access requires authorization."}</p>}
      {message && <p className={styles.error} role="alert" id="login-error">{message}</p>}
      <form action={signIn} className={styles.passwordForm}>
        <label htmlFor="email">{t.email}</label><input id="email" name="email" type="email" autoComplete="username" inputMode="email" autoCapitalize="none" spellCheck={false} maxLength={320} required aria-invalid={error === "invalid" || undefined} aria-describedby={message ? "login-error" : undefined} />
        <label htmlFor="password">{t.password}</label>
        <div className={styles.passwordWrap}>
          <input id="password" name="password" type={showPassword ? "text" : "password"} autoComplete="current-password" maxLength={1024} required aria-invalid={error === "invalid" || undefined} aria-describedby={message ? "login-error" : undefined} />
          <button type="button" className={styles.reveal} aria-controls="password" aria-pressed={showPassword} onClick={() => setShowPassword(!showPassword)}>
            {language === "es" ? (showPassword ? "Ocultar" : "Mostrar") : (showPassword ? "Hide" : "Show")}<span className="sr-only">{language === "es" ? " contraseña" : " password"}</span>
          </button>
        </div>
        <a className={styles.forgot} href="/admin/forgot-password">{language === "es" ? "Olvidé mi contraseña" : "Forgot password"}</a>
        {turnstileSiteKey && <>
          <HumanVerification siteKey={turnstileSiteKey} language={language} onToken={setHumanToken} />
          <input type="hidden" name="cf-turnstile-response" value={humanToken} readOnly />
        </>}
        <Submit label={t.login} pendingLabel={t.pending} humanVerified={!turnstileSiteKey || Boolean(humanToken)} />
      </form>
      <a className={styles.activation} href="/admin/signup">{language === "es" ? "Activar cuenta por invitación" : "Activate invited account"}</a>
    </section>
  </main>;
}
