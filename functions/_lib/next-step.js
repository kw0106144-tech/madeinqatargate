/* «الخطوة الجاية» — the ONE concrete action every answer of Maryam's / Jassim's data tool ends with (owner 2026-11-29: «المساعدين اغبيه
   مش عارفين يقنعوا اي عميل بالتسجيل», and his «موافق» to the same rules as Made in Egypt Gate's Janna, its PR #39: three calls in a row
   there ended with no request, no registration and no follow-up although the visitor had asked for a company, a distributor, a maker).
   PURE: no I/O. Used by lookup.js (`next_step` + one closing sentence of `text`, for the personas' tools only) and by the web tools'
   soft refusals (websearch.js: `next_step` only — their texts are spoken as they are).
   The actions are the platform's own tools: a buyer's request through the RFQ form (maryam_fill_rfq, free; routed to the REGISTERED
   companies whose activity matches — rfq-route.js), registration for a seller (maryam_navigate page=register + maryam_fill_registration:
   the full requests reach registered members only, a quote is sent only from the company's dashboard), the contact form
   (maryam_fill_contact: the team follows up). Jassim talks to members who are registered already: his steps are an e-mail he approves
   (jassim_draft_email) and his company profile, which feeds his daily report (jassim_save_profile). Nothing here promises a number of
   companies, a reply, a price or an award. */
export const RFQ_URL = "/contact.html#rfq-form", REGISTER_URL = "/register.html#basic";
const A = "maryam", B = "jassim";
/* the section → whose question it is: a buyer's (who makes / sells it?), a seller's (tenders, RFQs, projects, buyers), or news */
const BUYER = new Set(["factories", "products", "zones"]);
const SELLER = new Set(["tenders", "rfqs", "projects", "buyers"]);
export const stepKind = section => { const s = String(section || "").toLowerCase(); return BUYER.has(s) ? "rfq" : SELLER.has(s) ? "register" : s === "news" ? "follow" : "rfq"; };
/* the structured step (the model reads `text`; this is for the page, the reports and a model that looks for it) */
export function nextStep(section, { advisor = false } = {}) {
  const k = stepKind(section);
  if (advisor) return { rfq: { action: "rfq", tool: A + "_navigate", page: "contact", url: RFQ_URL, or: B + "_save_profile" },
    register: { action: "offer", tool: B + "_draft_email", or: B + "_save_profile" },
    follow: { action: "follow", tool: B + "_save_profile" } }[k];
  return { rfq: { action: "rfq", tool: A + "_fill_rfq", url: RFQ_URL, or: A + "_fill_registration" },
    register: { action: "register", tool: A + "_fill_registration", page: "register", url: REGISTER_URL, or: A + "_fill_rfq" },
    follow: { action: "follow", tool: A + "_fill_contact", or: A + "_fill_registration" } }[k];
}
/* the closing sentence of the lookup's `text`: Maryam's (a woman speaking, her tools) or Jassim's (a man, a member's advisor) */
const SAY = {
  ar: {
    rfq: "الخطوة الجاية (لازم تعرضينها في آخر ردك، بلغة العميل وبسؤال قصير): إذا يدوّر على مورّد أو مصنع، يرسل طلبه مجاناً من نموذج طلب عرض السعر في المنصة ويوصل للشركات المسجّلة اللي نشاطها مطابق، وتقدرين تعبّينه معاه الحين (" + A + "_fill_rfq) بعد موافقته. وإذا هو نفسه مصنع أو مورّد: التسجيل (" + A + "_navigate page=register ثم " + A + "_fill_registration)، لأن الطلبات كاملة توصل للأعضاء المسجّلين بس، وعرض السعر ينرسل من لوحة الشركة.",
    register: "الخطوة الجاية (لازم تعرضينها في آخر ردك، بلغة العميل وبسؤال قصير): إذا هو مصنع أو مورّد، يسجّل شركته في المنصة (" + A + "_navigate page=register ثم " + A + "_fill_registration)، وقولي له ليش بجملتين: الطلبات والتفاصيل كاملة للأعضاء المسجّلين بس، وعرض السعر ينرسل من لوحة شركته بس؛ وبعد التسجيل توصله طلبات المشترين المطابقة تلقائياً، ومناقصات وطلبات أسعار قطاعه، والتقرير اليومي، ويعدّل صفحة شركته بنفسه. وإذا هو يدوّر يشتري: طلب عرض سعر مجاني (" + A + "_fill_rfq).",
    follow: "الخطوة الجاية (لازم تعرضينها في آخر ردك، بلغة العميل وبسؤال قصير): يسجّل شركته عشان يوصله الجديد في قطاعه أول بأول بالتقرير اليومي (" + A + "_navigate page=register)، أو يترك بياناته في نموذج التواصل (" + A + "_fill_contact) والفريق يتواصل معه.",
  },
  en: {
    rfq: "Next step (offer it at the end of your reply, in the customer's language, as one short question): if he is looking for a supplier or a factory, his request goes free through the platform's RFQ form to the registered companies whose activity matches, and you can fill it with him now (" + A + "_fill_rfq) once he agrees. If he is a factory or a supplier himself: registration (" + A + "_navigate page=register, then " + A + "_fill_registration), because the full requests reach registered members only and a quote is sent only from the company's dashboard.",
    register: "Next step (offer it at the end of your reply, in the customer's language, as one short question): if he is a factory or a supplier, he registers his company (" + A + "_navigate page=register, then " + A + "_fill_registration); tell him why in two sentences: the requests and the full details are for registered members only and a quote is sent only from his dashboard; once registered, matching buyer requests reach him automatically, with his sector's tenders and RFQs, the daily report, and he edits his own company page. If he is the one buying: a free RFQ (" + A + "_fill_rfq).",
    follow: "Next step (offer it at the end of your reply, in the customer's language, as one short question): he registers so his sector's news reaches him in the daily report (" + A + "_navigate page=register), or he leaves his details in the contact form (" + A + "_fill_contact) and the team follows up.",
  },
  advisor_ar: {
    rfq: "الخطوة الجاية (اعرضها في آخر ردك بسؤال قصير): إذا يدوّر على مورّد، طلب عرض سعر من نموذج المنصة (" + A + "_navigate page=contact) يوصل للشركات المسجّلة اللي نشاطها مطابق؛ وإذا هو اللي يبيع، نحفظ منتجه في ملف شركته (" + B + "_save_profile) عشان توصله الفرص المطابقة في تقريره اليومي.",
    register: "الخطوة الجاية (اعرضها في آخر ردك بسؤال قصير): نجهّز له إيميل العرض أو الاستفسار للجهة (" + B + "_draft_email، يطلع على الشاشة وما ينرسل إلا بموافقته)، أو نحفظ المنتج في ملف شركته (" + B + "_save_profile) عشان توصله الفرص المطابقة في تقريره اليومي.",
    follow: "الخطوة الجاية (اعرضها في آخر ردك بسؤال قصير): نحفظ الموضوع في ملف شركته (" + B + "_save_profile) عشان يوصله الجديد في تقريره اليومي.",
  },
  advisor_en: {
    rfq: "Next step (offer it at the end of your reply as one short question): if he is looking for a supplier, an RFQ through the platform's form (" + A + "_navigate page=contact) reaches the registered companies whose activity matches; if he is the one selling, save his product in his company profile (" + B + "_save_profile) so matching opportunities reach his daily report.",
    register: "Next step (offer it at the end of your reply as one short question): prepare the offer or enquiry e-mail to the issuing body (" + B + "_draft_email, shown on the screen, sent only after his approval), or save the product in his company profile (" + B + "_save_profile) so matching opportunities reach his daily report.",
    follow: "Next step (offer it at the end of your reply as one short question): save the topic in his company profile (" + B + "_save_profile) so what is new reaches his daily report.",
  },
};
export const stepText = (section, { advisor = false, lang = "ar" } = {}) => SAY[(advisor ? "advisor_" : "") + (lang === "en" ? "en" : "ar")][stepKind(section)];
