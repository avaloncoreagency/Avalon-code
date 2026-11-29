"use client";
import { useRef, useState } from "react";
import s from "./dev-mode.module.css";

export function CopyHandoff({text,lang}:{text:string;lang:"es"|"en"}) {
  const input = useRef<HTMLTextAreaElement>(null);
  const [status,setStatus] = useState<"idle"|"copied"|"manual">("idle");
  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setStatus("copied");
    } catch {
      input.current?.focus();
      input.current?.select();
      setStatus("manual");
    }
  }
  const es=lang==="es";
  return <div className={s.form}>
    <label>{es?"Contexto técnico privado":"Private technical context"}
      <textarea ref={input} readOnly value={text} rows={12} spellCheck={false}/>
    </label>
    <div>
      <button type="button" onClick={copy}>{es?"Copiar prompt para Claude Code o Codex":"Copy prompt for Claude Code or Codex"}</button>
      <p role="status">{status==="copied"?(es?"Contexto copiado.":"Context copied."):status==="manual"?(es?"Texto seleccionado; cópialo manualmente.":"Text selected; copy it manually."):""}</p>
    </div>
  </div>;
}
