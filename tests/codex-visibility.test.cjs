const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");

const source = (file) => fs.readFileSync(file, "utf8");

test("Avalon OS presents the existing Codex-backed tools with current names", () => {
  const modules = source("src/components/suite/modules.ts");
  const dashboard = source("src/app/admin/dashboard/page.tsx");

  assert.match(modules, /name: "Website Designer"/);
  assert.doesNotMatch(modules, /name: "Website Hunter"/);
  for (const path of [
    "/admin/workspace/crm/clients",
    "/admin/workspace/crm/leads",
    "/admin/security",
  ]) {
    assert.ok(dashboard.includes(`href="${path}"`), `Missing quick access: ${path}`);
  }
  const registry = source("src/lib/dev-mode/registry.ts");
  assert.match(registry, /\["Dev Bridge", "\/admin\/dev-bridge"/);
  assert.match(registry, /\["Project Bridge", LIBRARY/);
  assert.match(registry, /\["Creative Bridge", "\/admin\/creative-bridge"/);
  assert.match(source("src/app/admin/settings/page.tsx"), /href=\{DEV_MODE\}/);
  const tools = source("src/components/suite/workspace-navigation.tsx");
  assert.doesNotMatch(tools, /item\("\/admin\/(dev-bridge|creative-bridge)"/);
  // Radar is hibernated (owner directive 2026-11-20): listed only when the server-side switch is explicitly enabled.
  assert.match(source("src/components/suite/suite.tsx"), /radarEnabled=\{radarExternalEnabled\(\)\}/);
  assert.match(tools, /radarEnabled \? \[radarTool\] : \[\]/);
  assert.ok(tools.includes("${crm}/inbound"), "website inquiries are reachable from CRM operations");
});

test("Dev Bridge defaults to the actual deployed main branch", () => {
  const code = source("src/lib/dev-bridge/core.ts");
  const occurrences = code.match(/process\.env\.BRIDGE_CODE_REF\?\?'main'/g) ?? [];
  assert.equal(occurrences.length, 2, "GitHub commits and tree must share main default");
  assert.doesNotMatch(code, /BRIDGE_CODE_REF\?\?'feature\/avalon-dev-bridge'/);
});
