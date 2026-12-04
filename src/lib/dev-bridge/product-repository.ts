import { repositorySlug } from "../dev-mode/registry";

type Reference = { slug: string; branch: string; commit: string };
type Account = "miguel" | "samuel";
type Access = "ready" | "read_only" | "missing" | "unknown";
type Repository = { id: number; slug: string; private: boolean; defaultBranch: string };
type Result = {
  state: "unavailable" | "invalid" | "public" | "personal" | "organization_unconfigured" | "foreign" | "verified";
  repository: Repository | null;
  commitOnBranch: boolean | null;
  access: Record<Account, Access>;
};

export async function verifyProductRepository(
  reference: Reference,
  env: Record<string, string | undefined>,
  transport: typeof fetch = fetch,
): Promise<Result> {
  const result: Result = {
    state: "unavailable", repository: null, commitOnBranch: null,
    access: { miguel: "unknown", samuel: "unknown" },
  };
  const slug = repositorySlug("https://github.com/" + reference.slug);
  if (!slug || !/^[a-f0-9]{40}$/.test(reference.commit) || !reference.branch.trim()) {
    return { ...result, state: "invalid" };
  }
  // Use dedicated metadata permissions, never fallback to a CI token or deploy credentials.
  const token = env.AVALON_PRODUCT_GITHUB_READ_TOKEN?.trim();
  if (!token) return result;

  async function read(path: string) {
    try {
      const response = await transport("https://api.github.com/repos/" + slug + path, {
        headers: { Authorization: "Bearer " + token, Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28" },
        cache: "no-store", redirect: "error", signal: AbortSignal.timeout(5000),
      });
      return response.ok ? await response.json() : null;
    } catch { return null; }
  }

  const repo = await read("");
  if (!Number.isSafeInteger(repo?.id) || typeof repo?.full_name !== "string" ||
      repo.full_name.toLowerCase() !== slug || typeof repo?.default_branch !== "string" ||
      typeof repo?.private !== "boolean") return result;

  result.repository = { id: repo.id, slug: repo.full_name, private: repo.private, defaultBranch: repo.default_branch };
  if (repo.private !== true || repo.visibility !== "private") return { ...result, state: "public" };
  if (repo.owner?.type === "User") return { ...result, state: "personal" };
  const configuredOrg = env.AVALON_PRODUCT_GITHUB_ORG_ID?.trim();
  if (!configuredOrg || !/^[1-9][0-9]*$/.test(configuredOrg) || !Number.isSafeInteger(Number(configuredOrg))) {
    return { ...result, state: "organization_unconfigured" };
  }
  if (repo.owner?.type !== "Organization" || repo.owner.id !== Number(configuredOrg) ||
      String(repo.owner.login ?? "").toLowerCase() !== slug.split("/")[0]) {
    return { ...result, state: "foreign" };
  }

  async function permission(login: string | undefined): Promise<Access> {
    if (!login || !/^[a-z\d](?:[a-z\d-]{0,38})$/i.test(login)) return "unknown";
    const data = await read("/collaborators/" + encodeURIComponent(login) + "/permission");
    if (data?.permission === "none") return "missing";
    if (String(data?.user?.login ?? "").toLowerCase() !== login.toLowerCase() || data.user.type !== "User") return "unknown";
    if (["admin", "maintain", "write"].includes(data.permission)) return "ready";
    return ["read", "triage"].includes(data.permission) ? "read_only" : "unknown";
  }

  const miguel = env.AVALON_GITHUB_MIGUEL_LOGIN?.trim();
  const samuel = env.AVALON_GITHUB_SAMUEL_LOGIN?.trim();
  const distinctAccounts = !!miguel && !!samuel && miguel.toLowerCase() !== samuel.toLowerCase();
  async function checkBranch(): Promise<boolean | null> {
    const branch = await read("/branches/" + encodeURIComponent(reference.branch));
    const tip = branch?.commit?.sha;
    if (branch?.name !== reference.branch || typeof tip !== "string" || !/^[a-f0-9]{40}$/.test(tip)) return null;
    if (tip === reference.commit) return true;
    const comparison = await read("/compare/" + reference.commit + "..." + tip);
    if (comparison?.base_commit?.sha !== reference.commit || typeof comparison.status !== "string") return null;
    return comparison.status === "ahead" && comparison.merge_base_commit?.sha === reference.commit;
  }

  const [commitOnBranch, miguelAccess, samuelAccess] = await Promise.all([
    checkBranch(),
    permission(distinctAccounts ? miguel : undefined),
    permission(distinctAccounts ? samuel : undefined),
  ]);
  return {
    ...result, state: "verified", access: { miguel: miguelAccess, samuel: samuelAccess },
    commitOnBranch,
  };
}
