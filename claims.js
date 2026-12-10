// Fair Drop's page: a demo airdrop claim list. The page's own buttons and the assistant's actions call the same
// App.page methods. A reviewer marks each wallet; only wallets marked "verified human" are sent tokens at the end.
// Demo only: no tokens move, and nothing leaves this browser except what the assistant sends to its AI provider.

const STATUSES = ["unchecked", "verified_human", "not_verified"];
const LABELS = { unchecked: "Not checked", verified_human: "Verified human", not_verified: "Not verified" };

// The demo list. The first wallet is ZeroBots' public demo wallet; the others are well-known non-player addresses.
const CLAIMS = [
  { wallet: "0x7C31435E13391D793452a5F2ddeaFCf01aE885b6", amount: 500 },
  { wallet: "0x000000000000000000000000000000000000dEaD", amount: 500 },
  { wallet: "0x0000000000000000000000000000000000000001", amount: 500 },
  { wallet: "0x8894E0a0c962CB723c1976a4421c95949bE2D4E3", amount: 500 },
];

class Page {
  constructor() {
    this.version = 0;
    this.rows = CLAIMS.map((c) => ({ ...c, status: "unchecked", reason: "" }));
  }

  /** The claim list and what the page shows, as plain JSON copies. */
  getState() {
    const verified = this.rows.filter((r) => r.status === "verified_human");
    return {
      version: this.version,
      claims: this.rows.map((r) => ({ ...r, statusLabel: LABELS[r.status] })),
      tokensPerClaim: 500,
      wouldPay: `${verified.length} of ${this.rows.length} wallets, ${verified.reduce((s, r) => s + r.amount, 0)} DROP (demo tokens, nothing is sent)`,
      partnerLinks: { ZeroBots: "https://zerobots.network/agentic" },
      rule: "Only wallets marked verified_human are paid. Mark a wallet verified_human only from a ZeroBots answer that says it is a verified human.",
    };
  }

  /**
   * Mark one wallet of the list.
   *
   * :param wallet: A wallet that is on the list.
   * :param status: "verified_human", "not_verified" or "unchecked".
   * :param reason: Short evidence, such as "ZeroBots: HumanScore 66, Agent ID yes".
   * :return: {ok: true, version, claim} or a refusal that changes nothing.
   */
  setStatus(wallet, status, reason = "") {
    const row = this.rows.find((r) => r.wallet.toLowerCase() === String(wallet || "").trim().toLowerCase());
    if (!row) {
      return { ok: false, field: "wallet", reason: "That wallet is not on this claim list." };
    }
    if (!STATUSES.includes(status)) {
      return { ok: false, field: "status", reason: `Status must be one of ${STATUSES.join(", ")}.` };
    }
    row.status = status;
    row.reason = String(reason || "").trim().slice(0, 160);
    this.version += 1;
    this.render();
    return { ok: true, version: this.version, claim: { ...row, statusLabel: LABELS[row.status] } };
  }

  /** Put every wallet back to "Not checked". */
  reset() {
    for (const row of this.rows) {
      row.status = "unchecked";
      row.reason = "";
    }
    this.version += 1;
    this.render();
    return { ok: true, version: this.version };
  }

  /** Draw the claim list and the payout summary. Text only, no innerHTML. */
  render() {
    if (typeof document === "undefined") {
      return;
    }
    const list = document.getElementById("claims-body");
    if (!list) {
      return;
    }
    const el = (tag, cls, text) => {
      const n = document.createElement(tag);
      if (cls) n.className = cls;
      if (text !== undefined) n.textContent = text;
      return n;
    };
    list.replaceChildren();
    for (const row of this.rows) {
      const li = el("li", `claim ${row.status}`);
      const top = el("div", "claim-top");
      const code = el("code", "", `${row.wallet.slice(0, 6)}…${row.wallet.slice(-4)}`);
      code.title = row.wallet;
      top.append(code, el("span", "amount", `${row.amount} DROP`), el("span", `pill ${row.status}`, LABELS[row.status]));
      li.append(top);
      if (row.reason) li.append(el("small", "why", row.reason));
      list.append(li);
    }
    const verified = this.rows.filter((r) => r.status === "verified_human");
    document.getElementById("pay-count").textContent = `${verified.length} of ${this.rows.length}`;
    document.getElementById("pay-total").textContent = `${verified.reduce((s, r) => s + r.amount, 0)} DROP`;
    document.getElementById("payout").textContent = `Would pay: ${this.getState().wouldPay}.`;
  }
}

export class App {
  static page = new Page();
}

if (typeof document !== "undefined") {
  App.page.render();
  // "Reset review", "Connect your AI" (opens the runtime's settings) and the sample prompts (fill the chat box).
  document.addEventListener?.("click", (e) => {
    const t = e.target.closest?.("#reset, [data-open-settings], [data-prompt]");
    if (!t) return;
    if (t.id === "reset") return App.page.reset();
    if (t.matches("[data-open-settings]")) {
      const box = document.querySelector("#agent-app .ns-settings");
      if (box) box.open = true;
      (box || document.getElementById("assistant")).scrollIntoView({ behavior: "smooth", block: "center" });
      document.getElementById("ns-key")?.focus({ preventScroll: true });
      return;
    }
    const input = document.getElementById("ns-input");
    if (!input) return;
    input.value = t.dataset.prompt;
    input.dispatchEvent(new Event("input", { bubbles: true }));
    input.focus();
  });
}

// Theme switch, same as zerobots.network: a tap flips light/dark and is remembered in zb.theme.
if (typeof document !== "undefined") {
  const btn = document.getElementById?.("theme-toggle");
  const show = () => { const on = document.documentElement?.dataset?.theme === "light"; btn?.classList?.toggle("on", on); btn?.setAttribute?.("aria-pressed", String(on)); };
  show();
  btn?.addEventListener?.("click", () => {
    const n = document.documentElement.dataset.theme === "light" ? "dark" : "light";
    document.documentElement.dataset.theme = n;
    try { localStorage.setItem("zb.theme", n); } catch {}
    document.querySelectorAll('meta[name="theme-color"]').forEach((m) => m.setAttribute("content", n === "light" ? "#F6F7F9" : "#0B0E11"));
    show();
  });
}

// Empty state: the suggestion chips sit inside the chat, under the greeting; CSS hides them after the first question.
if (typeof MutationObserver !== "undefined") {
  const chips = document.getElementById("chips");
  const place = () => { const bar = document.querySelector("#agent-app .ns-inputbar"); if (!chips || !bar) return false; bar.before(chips); return true; };
  if (chips && !place()) { const mo = new MutationObserver(() => { if (place()) mo.disconnect(); }); mo.observe(document.getElementById("agent-app"), { childList: true, subtree: true }); }
}

// Scroll reveal, as on the main site: each .sr section sharpens in once when it enters the view.
if (typeof IntersectionObserver !== "undefined" && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
  const io = new IntersectionObserver((es) => es.forEach((x) => { if (x.isIntersecting) { x.target.classList.add("in"); io.unobserve(x.target); } }), { rootMargin: "0px 0px -8% 0px" });
  document.documentElement.classList.add("sr-on");
  document.querySelectorAll(".sr").forEach((e) => io.observe(e));
}
