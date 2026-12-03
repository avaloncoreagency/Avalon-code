const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");

const source = (file) => fs.readFileSync(file, "utf8");

test("Avalon OS presents the existing Codex-backed tools with current names", () => {
  const modules = source("src/components/suite/modules.ts");
  const dashboard = source("src/app/admin/dashboard/page.tsx");
  const suite = source("src/components/suite/suite.tsx");

  assert.match(modules, /name: "Website Designer"/);
  assert.doesNotMatch(modules, /name: "Website Hunter"/);
  for (const path of [
    "/admin/workspace/crm/clients",
    "/admin/workspace/crm/leads",
    "/admin/security",
  ]) {
    assert.ok(dashboard.includes(`href="${path}"`), `Missing quick access: ${path}`);
  }
  assert.doesNotMatch(suite, /href="\/admin\/(dev-bridge|creative-bridge|workspace\/library)"/);
  const registry = source("src/lib/dev-mode/registry.ts");
  assert.match(registry, /\["Dev Bridge", "\/admin\/dev-bridge"/);
  assert.match(registry, /\["Project Bridge", LIBRARY/);
  assert.match(registry, /\["Creative Bridge", "\/admin\/creative-bridge"/);
  assert.match(source("src/app/admin/settings/page.tsx"), /href=\{DEV_MODE\}/);
  const tools = source("src/components/crm/navigation.tsx");
  // Radar is hibernated (owner directive 2026-11-20): listed only when the server-side switch is explicitly enabled.
  assert.match(tools, /const showRadar = radar \?\? radarExternalEnabled\(\);/, "Radar appears only behind the server switch");
  assert.match(tools, /showRadar \? \[radarTool\] : \[\]/);
  assert.ok(tools.includes("/admin/workspace/crm/inbound"), "website inquiries are reachable from secondary CRM tools");
});

test("Dev Bridge defaults to the actual deployed main branch", () => {
  const code = source("src/lib/dev-bridge/core.ts");
  const occurrences = code.match(/process\.env\.BRIDGE_CODE_REF\?\?'main'/g) ?? [];
  assert.equal(occurrences.length, 2, "GitHub commits and tree must share main default");
  assert.doesNotMatch(code, /BRIDGE_CODE_REF\?\?'feature\/avalon-dev-bridge'/);
});
