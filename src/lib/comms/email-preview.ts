import "server-only";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { cache } from "react";
import { esc } from "./email";

// The sandboxed preview has an opaque origin and cannot load a CORP same-origin image.
// Embed the existing public mark for this illustration only; outbound mail keeps its HTTPS URL.
const previewLogo = cache(async () => {
  const bytes = await readFile(join(process.cwd(), "public/brand/email/avalon-mark.png"));
  return `data:image/png;base64,${bytes.toString("base64")}`;
});

export async function inlineEmailPreviewLogo(html: string, origin: string): Promise<string> {
  const source = `src="${esc(`${origin.replace(/\/$/, "")}/brand/email/avalon-mark.png`)}"`;
  if (!html.includes(source)) return html;
  return html.replace(source, `src="${await previewLogo()}"`);
}
