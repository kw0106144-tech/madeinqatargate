/* «اقفل المصدر» — owner decision 2026-12-17 (khaled: «اقفل لي مصدر في المناقصات وطلبات عروض الاسعار لاي مناقصه في كل ميد ان»,
   «العميل ما يشوفش المصدر», «انت تاخد كل حاجه من المصدر وتحطها عندنا").
   No visitor and no member ever sees where a tender came from (an RFQ keeps its source: owner correction the same day): not the source's name, not its link (source_url,
   detail_url, the official-link column, «via», any url / link field), not on a page, in a public data file, in the members' API
   (/api/opps), in Sheikha's / Sultan's index or in an e-mail. Every other detail (title, issuing entity, value, fees, bond, dates,
   quantities, description) stays on the platform's own page.
   The repository's data/*.js keep the source for the team (tools/daily_media/merge.py writes it as before, so the daily updates
   need no change): the build drops it from everything it publishes (tools/opps_split.mjs, tools/build_index.mjs) and the server
   drops it again from every answer (scrubOpps below), so a field a later daily update adds is hidden too. */

/* a field of a tender / RFQ record that names or links its source */
export const SOURCE_FIELD = /source|url|link|official|^via$|^portal$|^origin$/i;
/* the columns of the array lists: data/oldtend.js MIGTEND 11 = the official link; data/oldrfq.js MIGRFQ 8 = the link */
/* pr 15 = a project's source («الخبر الأصلي»): hidden from everyone, members included, as on the UAE site since 2026-12-20 */
export const SOURCE_COL = Object.freeze({ tend: [11], pr: [15] });
/* the kinds of /api/opps that are tenders or RFQs (aw = awards, pr = projects, nw = news are not) */
/* tenders (tend, rt, ri), RFQs (rfq) and the awards of tenders (aw: a tender's result, its notice is the tender's source) */
export const SOURCE_KINDS = Object.freeze(["tend", "rt", "ri", "aw", "pr"]);
/* the web opportunities (functions/_lib/webopps.js) that are tenders or RFQs: their issuing site and link are the source */
export const WEB_SOURCE_KINDS = Object.freeze(["tenders", "tender"]);

/* owner correction 2026-12-17 (khaled: «طلبات عروض اسعار عادي ... دي للعملاء كده عشان بيتواصلوا»): an RFQ keeps its source as before;
   only tenders (government, semi-government, any other) and their awards hide it. A radar row filed as an RFQ (category "rfq") among
   REAL.tenders / tenders_intl carries _r in its members' details, so the server keeps its link too. */
export const keepsSource = x => !!x && typeof x === "object" && !Array.isArray(x) && x.category === "rfq";
export function isSourceKey(kind, key) {
  if (key === "_t" || key === "_m" || key === "_r") return false;
  if (/^\d+$/.test(key)) return (SOURCE_COL[kind] || []).includes(Number(key));
  return SOURCE_FIELD.test(key);
}
/* a copy of one record's details without its source */
export function scrubPatch(kind, p) {
  if (!p || typeof p !== "object" || !SOURCE_KINDS.includes(kind) || p._r) return p;
  const o = {};
  for (const k of Object.keys(p)) if (!isSourceKey(kind, k)) o[k] = p[k];
  return o;
}
/* the whole answer of /api/opps: {<kind>: {<key>: patch}} */
export function scrubOpps(d) {
  if (!d || typeof d !== "object") return d;
  const out = {};
  for (const kind of Object.keys(d)) {
    const src = d[kind];
    if (!src || typeof src !== "object" || !SOURCE_KINDS.includes(kind)) { out[kind] = src; continue; }
    const o = {}; for (const key of Object.keys(src)) o[key] = scrubPatch(kind, src[key]);
    out[kind] = o;
  }
  return out;
}
/* a web opportunity's member details (webopps.js details()): a tender / RFQ keeps its summary and dates only */
export function scrubWeb(kind, det) {
  if (!det || !WEB_SOURCE_KINDS.includes(String(kind || ""))) return det;
  const o = { ...det };
  delete o.url; delete o.entity;
  for (const k of Object.keys(o)) if (SOURCE_FIELD.test(k)) delete o[k];
  return o;
}
