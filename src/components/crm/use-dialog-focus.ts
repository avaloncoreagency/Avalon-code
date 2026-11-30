"use client";

import { useEffect, useRef } from "react";

/** Trap keyboard focus while a modal is open, then return it to its opener. */
export function useDialogFocus(open: boolean) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    if (!open || !dialog) return;
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const available = (element: HTMLElement) => element.getClientRects().length > 0
      && !element.matches(":disabled") && !element.closest("[hidden], [inert]")
      && window.getComputedStyle(element).visibility !== "hidden";
    const candidates = () => Array.from(dialog.querySelectorAll<HTMLElement>(
      'button, a[href], input:not([type="hidden"]), select, textarea, summary, [tabindex], [contenteditable="true"]',
    )).filter(element => element.tabIndex >= 0 && available(element));
    const initial = dialog.querySelector<HTMLElement>("[data-initial-focus]");
    (initial && available(initial) ? initial : candidates()[0] ?? dialog).focus({ preventScroll: true });
    const keydown = (event: KeyboardEvent) => {
      if (event.key !== "Tab" || event.defaultPrevented) return;
      const list = candidates();
      const first = list[0], last = list[list.length - 1];
      if (!first) { event.preventDefault(); dialog.focus({ preventScroll: true }); return; }
      const outside = !dialog.contains(document.activeElement) || document.activeElement === dialog;
      if (event.shiftKey && (outside || document.activeElement === first)) {
        event.preventDefault(); last.focus();
      } else if (!event.shiftKey && (outside || document.activeElement === last)) {
        event.preventDefault(); first.focus();
      }
    };
    document.addEventListener("keydown", keydown, true);
    return () => { document.removeEventListener("keydown", keydown, true); if (opener?.isConnected) opener.focus({ preventScroll: true }); };
  }, [open]);
  return ref;
}
