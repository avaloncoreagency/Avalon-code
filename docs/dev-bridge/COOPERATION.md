# Avalon Dev Bridge — cooperation protocol for Miguel, Samuel, Codex and Claude

**Scope:** read-only coordination, isolated branches, reviewable handoffs. GitHub Issues + PRs + exact commit SHAs are the shared source of truth. Two different ChatGPT/Codex/Claude sessions **do not share their private chat history**. They can, however, reconstruct and continue committed work from the same repository.

## What changed for both owners
- The owner-only `/admin/dev-bridge` page shows both workspaces, **unassigned PRs**, overlap of changed paths, live CI and related Higgsfield work. Unassigned != inactive. Never infer ownership from a branch name, AI model, commit author, or the agent's claim.
- The private page refreshes every five minutes while visible; the app-level cache is also five minutes. GitHub Actions `Dev Bridge sync` runs hourly **best effort** after this PR is integrated into `main`. GitHub's scheduler can delay/skip; no always-on sync is promised.
- `npm run bridge:brief -- --read-only` asks GitHub for a new read-only snapshot and prints a bounded JSON summary: verified main SHA, open PRs grouped by **actual Issue owner labels**, unassigned PRs, overlapping file paths and Higgsfield bridge PRs. This can reuse an existing `gh auth login` or a GitHub token in the agent's environment (`GH_TOKEN` or `BRIDGE_GITHUB_TOKEN`) with read access. An assistant's connector authorization is **not automatically available** in a local shell. Never paste tokens in prompts, commits, logs, JSON handoffs or public Issues.
- The brief and dashboard distinguish GitHub Actions tests (`PASSED`, `FAILED`, `PENDING`, `UNKNOWN`) from Vercel deployment state. A Vercel Preview that fails closed because it points at production Supabase is **not** a unit-test failure, and passing tests is not browser QA.

## No-token private dashboard (safe partial information)
Because Avalon's GitHub repository is currently public, the owner-only UI can query GitHub's public REST endpoints without a configured Vercel GitHub token. This **limited read** uses three bounded calls (open Issues, open PRs, main SHA). It shows identities that have explicit Issue labels and a list of unassigned work, while marking CI, changed-file overlap, mergeability, migrations and resume as **UNKNOWN**. The public fallback does **not** provide a valid handoff package. Authenticated full detail still requires a scoped server-side GitHub token; agents may use their existing `gh auth login` for `bridge:brief`. A public repository may be made private later; then the anonymous fallback becomes UNKNOWN and no authorization is silently bypassed. Public reads are cached for 15 minutes to respect GitHub rate limits. Synthetic HTTP tests explicitly disable this external read.

## Every session: start from the same checkpoint
1. Open this document, `AGENTS.md`, and `docs/dev-bridge/AI_CONTEXT.md`. `PROJECT_STATE.md` is explicitly **historical**, not evidence of current deployment or code. Issue #8 is the closed historical Dev Bridge implementation.
2. Check the clean local worktree (`git status --porcelain`) and fetch the current remote state (`git fetch origin`). Compare `origin/main`, your branch, and any PR head by **full SHA**. Never reset/force-push the other's branch.
3. Run `npm run bridge:brief -- --read-only`. If GitHub is unavailable, report `BLOCKED / UNKNOWN`, inspect historical docs only, and **do not resume or modify another person's work based on cached data**. A connected GitHub MCP can be used for equivalent live read-only inspection instead of the CLI.
4. Identify one small task, its exact source PR and Issue, changed files, CI status, dependencies and overlaps. If ownership is `UNKNOWN`, ask for a canonical Issue with a unique `owner:miguel` or `owner:samuel` label; **do not claim the work belongs to that owner** until recorded.
5. Work in a separate branch or git worktree from the verified SHA; add tests and open a PR referencing the Issue. Prefer a new PR over editing either person's branch. Never auto-merge, deploy production or change RLS/Auth/secret/billing/client data.


## Automatic PR preflight (read-only)
A new `.github/workflows/dev-bridge-pr-preflight.yml` runs on every same-repository PR open/edit/commit. It reads the PR's linked Issue metadata and changed file names using a short-lived **read-only** GitHub Actions token. It reports the exact head SHA, explicit owner label, and whether the Issue has a literal `Next action:` line; it warns about shared auth/suite/schema paths and truncated file lists. Missing labels or old closed Issues produce `NEEDS_HANDOFF` advisory metadata, **not automatic assignment or a merge**. The check does not block legacy PRs while they are being organized. For safety, it does not run an external fork's checkout with internal credentials, nor put full Issue bodies into public Actions summaries. No customer data, passwords, OAuth scopes or new Vercel infrastructure are required.

## One small durable handoff per PR
The author or authorized owner uses a **canonical GitHub Issue**, with one owner label, a `module:...` label, branch, head SHA, linked PR and a literal line:

`Next action: <one reproducible action, owner, acceptance evidence>`

The PR body must include `Refs #<issue>` or `Closes #<issue>`, risk, tests on the **exact PR SHA**, Preview status, and overlap notes. `npm run bridge:handoff -- --issue N --as samuel --state Ready --publish` is available **only with authorized GitHub Issues write scope and after passing CI**; the inverse is `--as miguel`. This writes a small public metadata comment, **not client details or secrets**. `Ready` is a reported handoff; `Accepted` requires explicit acceptance by the resuming owner.

A receiving agent runs `npm run bridge:resume -- --issue N --as samuel` (or `miguel`) after live GitHub verification. It generates a validated package with a worktree command pinned to the source SHA. If more than one PR claims the same Issue, ownership is ambiguous or the SHA advanced, stop, inspect and regenerate intentionally. Do not erase local changes.

## Higgsfield intersects the same workflow
Higgsfield has **two different outputs**, not one magic integration:
1. **Visuals for Avalon itself:** Codex/Claude must commit or import real authorized image/video/UI files and code into the requested Next.js route, open a normal visual PR, and verify desktop/mobile Preview at its exact SHA. A Higgsfield prompt or generated preview is **not** installed UI.
2. **Products for a client:** After a real finished website, ecommerce or CRM, prepare the strictly validated handoff described in PR [#87](https://github.com/avaloncoreagency/Avalon-code/pull/87). Its intended `website`, `ecommerce` and `crm_creator` destinations share the Avalon library and CRM identity. Until that PR's reviewed SQL, isolated staging Auth and dedicated HMAC keys are configured and E2E proven, registration remains **inactive**. A `reference_only` receipt links a source URL; it does not copy binary assets/source code or publish a client's site.
For a Higgsfield-related PR, record the safe **source job ID (not personal details)**, changed code paths, target module, exact SHA, E2E evidence and one pending action in the canonical Issue. Do not put client names, tokens or private URLs in the public repository.

## Costs, ownership and rollback
This uses existing GitHub Actions, no new subscription. Hourly checks may consume the repository's Actions quota; disable or revert the scheduled workflow if budgets become material. Public repo: do not publish customer or sensitive internal data. The UI and briefing are read-only. A rollback reverts this feature branch/PR; no Supabase migration, Auth/roles/secret, Vercel production deploy, or asset generation is performed here.

## Product continuity

Open **Settings → Developer Mode → Bridges → Continuity by product**. Select a product from Source Code Center or use **View continuity in Dev Bridge** on its Library record. Both paths retain the product ID and the selected sealed version. Use the existing Library controls for version history, ZIP download, recovery, private preview, and copyable Claude Code or Codex handoffs.

The server checks the registered GitHub repository's numeric ID, private visibility, ownership by the configured GitHub organization ID, branch ancestry, and each owner's effective permissions. Configure `AVALON_PRODUCT_GITHUB_READ_TOKEN` as a server-side secret only, scoped to approved product repositories with the read permissions GitHub requires for repository metadata, branches, commits, and collaborator permission lookups. Set `AVALON_GITHUB_MIGUEL_LOGIN` and `AVALON_GITHUB_SAMUEL_LOGIN` to independently confirmed GitHub usernames. A denied provider read or missing configuration gives an unverified state. GitHub access remains managed by the organization.

The Project Bridge preview and recovery evidence belong to a sealed ZIP version. The GitHub reference belongs to the product. Verify the artifact-to-commit match independently before marking a delivery verified. A Project Bridge deployment also requires its own server credential and approved Vercel scope. Never reuse deployment access for repository verification.

### Incorporar un website en cinco pasos

1. Miguel o Samuel habilita un repositorio **privado de la organización Avalon** y da acceso de escritura al otro propietario con su propia cuenta. Ambos comprueban que pueden clonar y abrir una rama. Claude Code o Codex trabaja en esa copia y entrega un PR con el commit exacto. El repositorio público de Avalon OS no recibe código privado.
2. En **Project Bridge**, importa un ZIP del commit en el producto existente y vincúlalo a Clients 360. Usa un ZIP del repositorio con su raíz de archivo o registra la subcarpeta exacta del producto. Evita exportaciones que cambien los archivos, como artefactos de build mezclados con la fuente.
3. Registra el repositorio, rama, SHA, ruta y siguiente tarea desde la ficha. Revisa el código y abre la Preview privada sellada. Para una aplicación que requiera build, revisa la evidencia aislada del build antes de pedir publicación. Este flujo de publicación admite sitios estáticos.
4. Descarga el ZIP de la versión, guárdalo en almacenamiento privado independiente, comprueba su SHA-256 y reimpórtalo en un destino aislado. Registra la recuperación sobre la versión original solo después de comparar el manifiesto restaurado. Comparte el handoff copiable con el otro propietario.
5. En **Dev Bridge → Continuidad del producto**, elige **Comprobar incorporación**. Para productos inscritos en el piloto, Project Bridge repite la comprobación antes de aceptar una nueva aprobación o iniciar una publicación en producción. La Preview privada sigue disponible para corregir pendientes. Publicar conserva la aprobación existente de una versión exacta y el uso único del permiso.

El servidor consulta el archivo del commit en GitHub y compara su contenido con el manifiesto sellado. Utiliza `AVALON_PRODUCT_GITHUB_READ_TOKEN` con permiso de lectura de contenido además de los permisos de metadatos necesarios. En Vercel, contempla un entorno Preview seguro con Supabase aislado y la credencial de publicación de cliente únicamente cuando exista un proyecto cliente autorizado dentro del presupuesto. Una Preview privada comprobada no sustituye una prueba del dominio ni un despliegue de Vercel. La recuperación registrada corresponde a evidencia de un ensayo de los propietarios.


### Piloto con una organización de GitHub Free

La cuenta que aloja Avalon-code es una cuenta GitHub de tipo User. Conserva Avalon-code donde está. Crea una organización empresarial con otro nombre disponible y elige [GitHub Free](https://github.com/account/organizations/new?plan=free). Miguel crea la organización con su cuenta, invita a Samuel como propietario de la organización y Samuel acepta desde su propia cuenta. Desde [Nuevo repositorio](https://github.com/new), elige la organización como propietaria y **Private** como visibilidad. Usa un proyecto sintético. Un repositorio privado de una cuenta personal o de una organización diferente queda fuera del piloto.

En [Variables de Avalon en Vercel](https://vercel.com/avalon-core-agency/avalon-core-agency/settings/environment-variables), usa exclusivamente la rama Preview del piloto y una base Supabase aislada. También se puede ejecutar el mismo piloto en local con el entorno aislado existente.

| Variable del servidor | Valor |
| --- | --- |
| `AVALON_PRODUCT_GITHUB_ORG_ID` | ID numérico devuelto por `gh api orgs/NOMBRE --jq .id`, no el usuario ni el nombre visible |
| `AVALON_PRODUCT_GITHUB_READ_TOKEN` | [Token fine-grained](https://github.com/settings/personal-access-tokens/new) con la organización como Resource owner, solo el repositorio piloto y permisos Contents y Metadata de lectura. Apruébalo en la organización si GitHub lo marca pendiente. |
| `AVALON_GITHUB_MIGUEL_LOGIN` y `AVALON_GITHUB_SAMUEL_LOGIN` | Los dos nombres de usuario usados para aceptar la invitación |
| `AVALON_PRODUCT_CONTINUITY_PROJECT_IDS` | El UUID del producto piloto que aparece en su URL de Biblioteca. Se admiten UUID separados por comas para ampliar el piloto. |

GitHub Free permite repositorios privados, con límites en funciones avanzadas. No habilites servicios de pago ni workflows para este ensayo. No hace falta `AVALON_VERCEL_DEPLOY_TOKEN` para la Preview privada de Project Bridge. No cambies Production ni transfieras repositorios durante el piloto. La comprobación de incorporación está disponible en Dev Bridge y el bloqueo nuevo solo afecta los UUID inscritos en el entorno. Los demás productos siguen usando la revisión de fuente y la aprobación de una sola versión existentes. Para revertir el piloto, retira solo su UUID del entorno aislado.
