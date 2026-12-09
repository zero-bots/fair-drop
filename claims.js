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

  /** Draw the table and the payout line. Text only, no innerHTML. */
  render() {
    if (typeof document === "undefined") {
      return;
    }
    const body = document.getElementById("claims-body");
    if (!body) {
      return;
    }
    body.replaceChildren();
    for (const row of this.rows) {
      const tr = document.createElement("tr");
      const wallet = document.createElement("td");
      const code = document.createElement("code");
      code.textContent = row.wallet;
      wallet.append(code);
      const amount = document.createElement("td");
      amount.textContent = `${row.amount} DROP`;
      const status = document.createElement("td");
      const pill = document.createElement("span");
      pill.className = `pill ${row.status}`;
      pill.textContent = LABELS[row.status];
      status.append(pill);
      if (row.reason) {
        const why = document.createElement("small");
        why.textContent = row.reason;
        status.append(why);
      }
      tr.append(wallet, amount, status);
      body.append(tr);
    }
    document.getElementById("payout").textContent = `Would pay: ${this.getState().wouldPay}.`;
  }
}

export class App {
  static page = new Page();
}

if (typeof document !== "undefined") {
  App.page.render();
  document.getElementById("reset")?.addEventListener("click", () => App.page.reset());
}
