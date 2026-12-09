// Registers Fair Drop's operations with the agent runtime (agent-manifest.json → actions.module).
// Only the names in actions.agentTools become model tools, called website_<name>.
import { App } from "./claims.js";

class SiteActions {
  /**
   * Register every site action with the runtime.
   *
   * :param actions: The runtime registry facade with a register(definition) method.
   */
  static registerActions(actions) {
    actions.register({
      name: "get_claim_list",
      description: "Read Fair Drop's claim list: each wallet, its amount and its review status, what would be paid now, and the payout rule. Call it before answering about the list, and again in each turn that needs it: the visitor can also use the page.",
      effect: "read",
      inputSchema: { type: "object", properties: {}, additionalProperties: false },
      execute: () => App.page.getState(),
    });
    actions.register({
      name: "set_claim_status",
      description: "Mark one wallet of the claim list as verified_human, not_verified or unchecked, with short evidence. Use verified_human only when ZeroBots said that wallet is a verified human. Changes only the page's review column, which the visitor can reset. Call it only when the visitor asks to review or mark wallets.",
      effect: "write",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["wallet", "status"],
        properties: {
          wallet: { type: "string", minLength: 42, maxLength: 42, description: "A wallet from website_get_claim_list, exactly as listed." },
          status: { type: "string", enum: ["verified_human", "not_verified", "unchecked"], description: "The review result." },
          reason: { type: "string", maxLength: 160, description: "Short evidence from ZeroBots' answer, such as its HumanScore and Agent ID." },
        },
      },
      execute: (args) => App.page.setStatus(args.wallet, args.status, args.reason),
    });
  }
}

// The runtime calls the module's registerActions export.
export const registerActions = SiteActions.registerActions;
