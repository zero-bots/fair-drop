// Checks Fair Drop's network, manifest and page actions with the real runtime and a scripted model. No LLM, no network.
// Run: node --test "tests/*.test.mjs"
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { ActionRegistry } from "../runtime/actions.js";
import { AgentNetwork, validateNetwork } from "../runtime/kernel.js";
import { buildToolTable, runAgent } from "../runtime/runner.js";
import { TraceBus } from "../runtime/trace.js";
import { StubDocument } from "./stub_document.mjs";
import { ScriptedModel } from "./scripted_model.mjs";

const BASE = "http://localhost:8081";
const ZEROBOTS = "https://zerobots.network/agentic/zerobots";
const HUMAN = "0x7C31435E13391D793452a5F2ddeaFCf01aE885b6";
globalThis.document = StubDocument.fromHtml(await readFile(new URL("../index.html", import.meta.url), "utf8"), `${BASE}/`);
const { registerActions } = await import("../site-actions.js");
const { App } = await import("../claims.js");
const scope = { base: BASE, network: "fair_drop" };

async function load() {
  const config = JSON.parse(await readFile(new URL("../fair_drop.network.json", import.meta.url), "utf8"));
  const manifest = JSON.parse(await readFile(new URL("../agent-manifest.json", import.meta.url), "utf8"));
  return { config, manifest, network: new AgentNetwork(config, "fair_drop") };
}
async function registry() {
  const r = new ActionRegistry();
  await registerActions({ register: r.register.bind(r, scope) });
  return r;
}
async function run(reg, name, args) {
  const ref = reg.catalog(scope).find((e) => e.name === name).ref;
  return (await reg.execute(reg.prepare({ kind: "action", action: ref, arguments: args }), async () => true, "test"))[0];
}

test("network is valid and calls ZeroBots as a partner network, with partner rules and a consent label", async () => {
  const loaded = await load();
  assert.deepEqual(validateNetwork(loaded.network).errors, []);
  const front = loaded.network.getAgentSpec("fair_drop_assistant");
  assert.deepEqual(front.tools, [ZEROBOTS]);
  assert.equal(loaded.network.classifyTool(ZEROBOTS).kind, "remote");
  assert.ok(front.instructions.includes("Partner tools ask another site's assistant"));
  assert.ok(front.instructions.includes("This demo site cannot send tokens"));
  assert.equal(loaded.config.link_labels[ZEROBOTS], "ZeroBots");
  assert.deepEqual(loaded.manifest.allowed_peers, ["https://zerobots.network"]);
  assert.equal(loaded.manifest.peer_policy.mode, "closed");
});

test("front agent is offered the ZeroBots partner tool and both page actions", async () => {
  const loaded = await load();
  const reg = await registry();
  const ctx = { network: loaded.network, manifest: loaded.manifest, actions: reg, baseOrigin: BASE, displayOrigin: "localhost:8081",
    trace: new TraceBus(), isTop: true, frontMan: "fair_drop_assistant", history: [], llm: new ScriptedModel([]), confirmWebsiteActions: async () => true };
  const table = await buildToolTable(ctx, loaded.network.getAgentSpec("fair_drop_assistant"), [], null);
  for (const name of ["agentic_zerobots", "website_get_claim_list", "website_set_claim_status"]) {
    assert.ok(table.toolByName.has(name), `missing tool ${name}`);
  }
});

test("set_claim_status marks a listed wallet, refuses others without change, and reset undoes it", async () => {
  const reg = await registry();
  const v = App.page.getState().version;
  const off = await run(reg, "set_claim_status", { wallet: "0x1234567890123456789012345678901234567890", status: "verified_human" });
  assert.equal(off.result.ok, false);
  assert.equal(App.page.getState().version, v);
  const ok = await run(reg, "set_claim_status", { wallet: HUMAN.toLowerCase(), status: "verified_human", reason: "ZeroBots: HumanScore 66" });
  assert.equal(ok.result.ok, true);
  const state = (await run(reg, "get_claim_list", {})).result;
  assert.equal(state.claims[0].status, "verified_human");
  assert.match(state.wouldPay, /^1 of 4 wallets, 500 DROP/);
  assert.equal(state.partnerLinks.ZeroBots, "https://zerobots.network/agentic");
  App.page.reset();
  assert.ok(App.page.getState().claims.every((c) => c.status === "unchecked"));
});

test("a model reply that reads the list runs through the page action", async () => {
  const loaded = await load();
  const reg = await registry();
  const model = new ScriptedModel([{ tool: "website_get_claim_list", arguments: {} }, { text: "There are 4 wallets." }]);
  const ctx = { network: loaded.network, manifest: loaded.manifest, actions: reg, baseOrigin: BASE, displayOrigin: "localhost:8081",
    trace: new TraceBus(), isTop: true, frontMan: "fair_drop_assistant", history: [], llm: model, confirmWebsiteActions: async () => true };
  const result = await runAgent(ctx, "fair_drop_assistant", "What is on the list?", null, []);
  assert.equal(model.toolResults(1)[0].status, "succeeded");
  assert.equal(model.toolResults(1)[0].result.claims.length, 4);
  assert.match(result.text, /4 wallets/);
});
