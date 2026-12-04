// After a LIVE payment: the member's plan for the paid period, through activatePlan() of the accounts module (functions/_lib/auth.js).
// A sandbox payment moves no money and never activates anything (anyone could pay with a test card while the gateway is in sandbox).
// Durable and idempotent: one ledger row per invoice in pay_events (event_key "activate:<invoice id>"): "activating" →
// "activating:<ISO end>" (the target, fixed BEFORE the plan is set, so a retry never extends twice) → "activated:<ISO end>" or
// "error:<code>"; an unfinished or failed activation is retried on the next return / webhook / invoice view.
// The end date (owner 2026-12-04, Made in Egypt Gate's rule, worker/src/payments.js targetExpiry):
//   - the SAME plan still in force → a renewal: the new period starts at its current end (nothing paid for is lost);
//   - otherwise (a new member, an ended plan, an upgrade) → the period starts at the payment;
//   - a HIGHER plan in force is never lowered by a payment for a lower one: it stays as it is, and the payment log says so for the team.
// The registration's claim of a directory profile («هل هذه منشأتك؟», functions/_lib/inquiries.js fields.claim) is written on the
// member's admin row as a claim for the team to verify (member_admin.note) — never published as ownership by itself.
import { activatePlan, effPlan } from "./auth.js";
import { line, now, iso } from "./db.js";

const DAY_MS = 86400000;
const LV = { visitor: 0, profile: 1, basic: 2, premium: 3, partner: 4, strategic: 5 };
export const activationKey = inv => "activate:" + inv.id;

export async function activationState(env, inv) {
  if (!inv || inv.status !== "paid" || inv.paid_mode !== "live") return null;
  let r = null; try { r = await env.DB.prepare("SELECT result FROM pay_events WHERE provider = 'ngenius' AND event_key = ?").bind(activationKey(inv)).first("result"); } catch (e) { r = null; }
  const m = /^activated:(.+)$/.exec(r || "");
  return m ? { status: "done", plan_until: m[1] } : { status: "pending", plan_until: "" };
}

/* the plan and end date a paid invoice gives this member (m = his members row or null) → {plan, until, held?} */
export function targetOf(m, inv, nowMs = Date.now()) {
  const days = +inv.period_days > 0 ? +inv.period_days : 365;
  const from = Math.max(Date.parse(inv.paid_at) || nowMs, nowMs - DAY_MS);
  const cur = effPlan(m, iso(nowMs)), curEnd = m ? Date.parse(m.plan_until || "") || 0 : 0;
  if ((LV[cur] || 0) > (LV[inv.plan] || 0)) return { plan: cur, until: curEnd > nowMs ? iso(curEnd) : iso(from + days * DAY_MS), held: true };
  const base = cur === inv.plan && curEnd > from ? curEnd : from;
  return { plan: inv.plan, until: iso(base + days * DAY_MS) };
}

/* → "activated:<iso>" | "error:<code>" | "skipped:<why>" (never throws: the payment itself is already recorded) */
export async function activate(env, inv) {
  if (!inv || inv.status !== "paid") return "skipped:not_paid";
  if (inv.paid_mode !== "live") return "skipped:sandbox";
  const key = activationKey(inv);
  try {
    const ledger = () => env.DB.prepare("SELECT result FROM pay_events WHERE provider = 'ngenius' AND event_key = ?").bind(key).first("result");
    let cur = await ledger();
    if (/^activated:/.test(cur || "")) return cur;
    if (!cur) { await env.DB.prepare("INSERT INTO pay_events (provider, event_key, kind, invoice_id, payment_id, result, created_at) VALUES ('ngenius', ?, 'activate', ?, '', 'activating', ?) ON CONFLICT(provider, event_key) DO NOTHING").bind(key, inv.id, now()).run(); cur = await ledger(); }
    if (/^activated:/.test(cur || "")) return cur;
    /* the target: fixed once (a retry after an interrupted try reuses it, so a renewal is never added twice) */
    let fixed = /^activating:(.+)$/.exec(cur || ""), until = fixed && Date.parse(fixed[1]) > Date.now() ? fixed[1] : "", held = false, plan = inv.plan;
    if (!until) {
      const m = await env.DB.prepare("SELECT plan, plan_until FROM members WHERE email = ?").bind(line(inv.email, 254).toLowerCase()).first().catch(() => null);
      const t = targetOf(m, inv);
      until = t.until; held = !!t.held; plan = t.plan;
      await env.DB.prepare("UPDATE pay_events SET result = ? WHERE provider = 'ngenius' AND event_key = ? AND result NOT LIKE 'activated:%'").bind("activating:" + until, key).run();
    } else {
      const m = await env.DB.prepare("SELECT plan, plan_until FROM members WHERE email = ?").bind(line(inv.email, 254).toLowerCase()).first().catch(() => null);
      const c = effPlan(m); if ((LV[c] || 0) > (LV[inv.plan] || 0)) { held = true; plan = c; }
    }
    let r;
    if (held) r = { ok: true }; // a higher plan in force stays as it is (never lowered)
    else { try { r = await activatePlan(env, inv.email, plan, until); } catch (e) { r = { ok: false, code: /no such table/i.test(String(e && e.message)) ? "accounts_off" : "exception", keep: true }; } }
    if (!r || !r.ok) {
      /* an exception may come after the plan was set: keep the fixed target so the retry sets the same end, never a second period */
      if (!(r && r.keep)) await env.DB.prepare("UPDATE pay_events SET result = ? WHERE provider = 'ngenius' AND event_key = ? AND result NOT LIKE 'activated:%'").bind("error:" + line((r && r.code) || "failed", 40), key).run();
      return "error:" + line((r && r.code) || "failed", 40);
    }
    const result = "activated:" + until;
    await env.DB.prepare("UPDATE pay_events SET result = ? WHERE provider = 'ngenius' AND event_key = ? AND result NOT LIKE 'activated:%'").bind(result, key).run();
    if (held) await note(env, inv, "activation_held_higher", `باقة أعلى سارية (${plan}) حتى ${until.slice(0, 10)}؛ لم تُخفَّض بدفع باقة أقل (${inv.plan}). يقرّر الفريق: استرداد أو تطبيق لاحق. / A higher plan (${plan}) is in force until ${until.slice(0, 10)}; it was not lowered by paying for a lower plan (${inv.plan}). The team decides: refund or apply later.`);
    await recordClaim(env, inv);
    return result;
  } catch (e) { console.warn("pay activation", inv.no, (e && e.message) || e); return "error:exception"; }
}

async function note(env, inv, action, detail) {
  try { await env.DB.prepare("INSERT INTO pay_audit (invoice_id, action, actor, detail, ip_hash, created_at) VALUES (?, ?, 'system', ?, '', ?)").bind(inv.id, action, line(detail, 500), now()).run(); } catch (e) { /* best effort */ }
}

/* the registration claimed a directory profile («هل هذه منشأتك؟» → /register.html?claim=…): the member's admin row gets a line for the
   team to verify (never the public profile link itself: the team sets «رابط ملفه في الدليل» once it has checked the claim). Once. */
export const claimLine = (ref, name) => `مطالبة بملف في الدليل (يتحقق منها الفريق قبل ربطه): ${ref}${name ? " — " + name : ""} / Claims directory profile (the team verifies before linking it)`;
export async function recordClaim(env, inv) {
  try {
    if (!inv.inquiry_ref) return false;
    const q = await env.DB.prepare("SELECT payload_json FROM inquiries WHERE ref = ? AND kind = 'signup'").bind(inv.inquiry_ref).first("payload_json");
    let f = {}; try { f = JSON.parse(q || "{}") || {}; } catch (e) { f = {}; }
    const ref = line(f.claim, 200); if (!ref) return false;
    const m = await env.DB.prepare("SELECT id FROM members WHERE email = ?").bind(line(inv.email, 254).toLowerCase()).first("id");
    if (!m) return false;
    const t = now();
    await env.DB.prepare("INSERT INTO member_admin (member_id, added_by, updated_at) VALUES (?, '', ?) ON CONFLICT(member_id) DO NOTHING").bind(m, t).run();
    const cur = (await env.DB.prepare("SELECT note FROM member_admin WHERE member_id = ?").bind(m).first("note")) || "";
    if (cur.includes(ref)) return true;
    const add = claimLine(ref, line(f.claim_name, 160));
    await env.DB.prepare("UPDATE member_admin SET note = ?, updated_at = ? WHERE member_id = ?").bind((cur ? cur + " · " : "") + add, t, m).run();
    await note(env, inv, "claim", add);
    return true;
  } catch (e) { return false; } // no member_admin / inquiries table yet: the team still has the claim in the registration e-mail
}
