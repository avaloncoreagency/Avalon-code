"use client";

import Script from "next/script";
import { useEffect, useRef, useState } from "react";
import styles from "./login-panel.module.css";
import type { Lang } from "@/lib/i18n";

type ChallengeStatus = "loading" | "ready" | "verified" | "retry";
type HumanAction = "avalon_login" | "avalon_quote" | "avalon_funnel";
type TurnstileApi = {
  render: (container: HTMLElement, options: {
    sitekey: string;
    action: HumanAction;
    theme: "dark";
    size: "flexible";
    language: Lang;
    execution: "render";
    appearance: "always";
    retry: "auto";
    "refresh-expired": "auto";
    "refresh-timeout": "auto";
    "response-field": false;
    callback: (token: string) => void;
    "error-callback": () => boolean;
    "expired-callback": () => void;
    "timeout-callback": () => void;
  }) => string;
  remove: (widgetId: string) => void;
};

function turnstileClient(): TurnstileApi | null {
  if (typeof window === "undefined") return null;
  return (window as Window & { turnstile?: TurnstileApi }).turnstile ?? null;
}

/**
 * Render Cloudflare's own managed widget as soon as its script is ready.
 * Cloudflare decides when its native checkbox is necessary; Avalon never
 * inserts a second "verify" button or skips server-side Siteverify.
 * The one-time token is submitted with the existing form action.
 */
export function HumanVerification({
  siteKey,
  language,
  onToken,
  action = "avalon_login",
}: {
  siteKey: string;
  language: Lang;
  onToken: (token: string) => void;
  /** Must match the server's verifyHumanToken(action). */
  action?: HumanAction;
}) {
  const [scriptReady, setScriptReady] = useState(false);
  const [scriptFailed, setScriptFailed] = useState(false);
  const [status, setStatus] = useState<ChallengeStatus>("loading");
  const container = useRef<HTMLDivElement>(null);
  const onTokenRef = useRef(onToken);
  useEffect(() => { onTokenRef.current = onToken; }, [onToken]);

  useEffect(() => {
    if (!scriptReady) return;
    const api = turnstileClient();
    const host = container.current;
    if (!api || !host) {
      onTokenRef.current("");
      setStatus("retry");
      return;
    }

    let widgetId: string | null = null;
    const invalidate = () => {
      onTokenRef.current("");
      setStatus("retry");
    };
    try {
      onTokenRef.current("");
      let completed = false;
      widgetId = api.render(host, {
        sitekey: siteKey,
        action,
        theme: "dark",
        size: "flexible",
        language,
        execution: "render",
        appearance: "always",
        retry: "auto",
        "refresh-expired": "auto",
        "refresh-timeout": "auto",
        "response-field": false,
        callback: (token) => {
          if (typeof token !== "string" || !token || token.length > 2048) {
            invalidate();
            return;
          }
          completed = true;
          onTokenRef.current(token);
          setStatus("verified");
        },
        "error-callback": () => {
          invalidate();
          return true;
        },
        "expired-callback": invalidate,
        "timeout-callback": invalidate,
      });
      if (!widgetId) throw new Error("Turnstile did not create a widget");
      if (!completed) setStatus("ready");
    } catch {
      invalidate();
    }
    return () => {
      onTokenRef.current("");
      if (widgetId) {
        try { api.remove(widgetId); } catch { /* The server never trusts a token without Siteverify. */ }
      }
    };
  }, [scriptReady, siteKey, action, language]);

  const es = language === "es";
  return (
    <div className={styles.turnstile} data-testid="human-verification">
      <Script
        src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"
        strategy="afterInteractive"
        onReady={() => { setScriptReady(true); setScriptFailed(false); }}
        onError={() => {
          setScriptFailed(true);
          onTokenRef.current("");
          setStatus("retry");
        }}
      />
      <div
        ref={container}
        className={styles.turnstileChallenge}
        data-testid="turnstile-native-container"
        aria-label={es ? "Verificación de Cloudflare" : "Cloudflare verification"}
      />
      {(scriptFailed || status === "retry") && (
        <p className={styles.turnstileStatus} role="status" aria-live="polite">
          {scriptFailed
            ? (es ? "Cloudflare no pudo cargar. Recarga la página." : "Cloudflare could not load. Refresh the page.")
            : (es ? "Cloudflare está renovando la verificación. Si no aparece, recarga la página." : "Cloudflare is refreshing verification. If it does not appear, refresh the page.")}
        </p>
      )}
    </div>
  );
}
