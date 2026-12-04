import { repositorySlug } from "../dev-mode/registry";
import { inspectFiles } from "../project-bridge/inspect";
import { BRIDGE_LIMITS } from "../project-bridge/policy";
import { readZip } from "../project-bridge/zip";

export function compareProductArchive(bytes: Uint8Array, root: string, digest: string): boolean {
  const zip = readZip(bytes);
  if (!zip.ok || !zip.entries.length || !/^[a-f0-9]{64}$/.test(digest)) return false;
  // GitHub ZIPs wrap the tree in a generated directory. Preserve everything inside the registered source path.
  const wrapper = zip.entries[0].path.split("/")[0] + "/";
  if (!zip.entries.every(entry => entry.path.startsWith(wrapper))) return false;
  const prefix = wrapper + (root ? root + "/" : "");
  const files = zip.entries.filter(entry => entry.path.startsWith(prefix))
    .map(entry => ({ path: entry.path.slice(prefix.length), bytes: entry.bytes }));
  const result = inspectFiles(files, true);
  return result.ok && result.inspection.contentDigest === digest;
}

export async function matchGitHubArchive(
  repository: string, commit: string, root: string, digest: string, token: string,
  transport: typeof fetch = fetch,
): Promise<"matched" | "mismatch" | "unavailable"> {
  const slug = repositorySlug("https://github.com/" + repository);
  if (!slug ||
      !/^[a-f0-9]{40}$/.test(commit) ||
      (root && root.split("/").some(part => !part || part === "." || part === ".." || part.includes("\\")))) return "unavailable";
  const signal = AbortSignal.timeout(12000);
  const init = { cache: "no-store", redirect: "manual", signal } as const;
  try {
    const location = await transport(`https://api.github.com/repos/${slug}/zipball/${commit}`, {
      ...init, headers: { Authorization: "Bearer " + token, Accept: "application/vnd.github+json" },
    });
    const signedUrl = new URL(location.headers.get("location") ?? "");
    if (location.status !== 302 || signedUrl.origin !== "https://codeload.github.com" || signedUrl.username || signedUrl.password) return "unavailable";
    // The redirect is signed by GitHub. Never send the API credential to the archive host.
    const archive = await transport(signedUrl.href, init);
    if (!archive.ok || !archive.body) return "unavailable";
    const reader = archive.body.getReader();
    const chunks: Uint8Array[] = [];
    let total = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > BRIDGE_LIMITS.archiveBytes) {
        await reader.cancel();
        return "unavailable";
      }
      chunks.push(value);
    }
    return compareProductArchive(Buffer.concat(chunks), root, digest) ? "matched" : "mismatch";
  } catch { return "unavailable"; }
}
