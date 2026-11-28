/* The OFFICIAL company e-mail addresses of directory companies that are NOT registered on the platform (owner decision 2026-11-28):
   such a company may receive ONLY the short notice of a matching buyer request (its title, sector, municipality and closing date — never the
   buyer, a contact, a quantity or a value) with the registration link and a stop link, one per request, under a daily cap
   (functions/_lib/rfq-route.js). The full request goes only to registered members.

   The list is GENERATED from data/factories.js by tools/dir_contacts.py (python3 -I tools/dir_contacts.py; --check says whether it is
   current; a test compares the two): every directory row whose official_email is a generic mailbox the company publishes ITSELF on its
   own website, with official_email_src = that https page. The same official address is shown on the company's public profile
   (company.html#x-<slug>, owner decision 2026-11-28: official company contacts of directory profiles are public; a person's name,
   mobile or e-mail never). An entry has the shape:
     { name: "<the company's name as in the directory>", email: "info@<its domain>", website: "<its domain>",
       source_url: "https://<its domain>/<the page that shows the address>", sector: "<sector>", products: "<products, comma separated>",
       municipality: "<DOH|RAY|WAK|KHO|SHA|USL|DAA|SHH>" }
   officialEmail() refuses anything else: a person's address (only a generic mailbox such as info@, sales@, contact@, enquiries@ …),
   a free mail provider (gmail, hotmail, outlook, yahoo …), or an address whose domain is not the company's own website domain.
   Every address was read on the company's own page named in source_url (2026-11-28); nothing is guessed. */
export const DIRECTORY_CONTACTS = Object.freeze([
  {"name": "Qatar National Cement Company", "name_ar": "شركة قطر الوطنية لصناعة الأسمنت", "email": "info@qatarcement.com", "website": "qatarcement.com", "source_url": "https://www.qatarcement.com/", "sector": "مواد البناء والأسمنت", "products": "الأسمنت البورتلاندي العادي, الأسمنت البورتلاندي المقاوم للكبريتات, الجير, الرمل المغسول", "municipality": "SHH"},
  {"name": "Widam Food Company", "name_ar": "ودام للأغذية", "email": "contact@widam.com.qa", "website": "widam.com.qa", "source_url": "https://www.widam.com.qa/", "sector": "الأغذية واللحوم", "products": "اللحوم الطازجة والمبردة والمجمدة, لحم الإبل المحلي", "municipality": ""},
  {"name": "Al Shamal Food Factory", "name_ar": "مصنع الشمال للأغذية", "email": "info@alshamalfood.com", "website": "alshamalfood.com", "source_url": "https://www.alshamalfood.com/", "sector": "الأغذية والمشروبات", "products": "كاتشب الطماطم ومعجونها, الخل والصلصات, السكر المكعب, المكسرات والبذور, الدبس والشراب المركز", "municipality": ""},
  {"name": "DR Food Factory", "name_ar": "مصنع دي آر للأغذية", "email": "info@drfoodfactory.com", "website": "drfoodfactory.com", "source_url": "https://drfoodfactory.com/", "sector": "الأغذية والمشروبات", "products": "الوجبات الخفيفة, منتجات الشوفان والحبوب, منتجات الذرة, منتجات خالية من الغلوتين", "municipality": ""},
  {"name": "Doha National Food Industry W.L.L. (DNFI)", "name_ar": "الدوحة الوطنية للصناعات الغذائية ذ.م.م", "email": "info@dohanfi.qa", "website": "dohanfi.qa", "source_url": "https://dohanfi.qa/", "sector": "الأغذية واللحوم", "products": "صدور الدجاج المطرّاة, منتجات الدجاج المغطاة بالبقسماط, اللحوم الباردة والمرتديلا, الجبن المغطى بالبقسماط", "municipality": ""},
  {"name": "Agrico Agricultural Development", "name_ar": "أجريكو للتنمية الزراعية", "email": "info@agrico.qa", "website": "agrico.qa", "source_url": "https://agrico.qa/", "sector": "الزراعة والأعلاف", "products": "الخضروات المزروعة مائياً, الفطر, الخضروات الورقية, الروبيان, العسل والبيض", "municipality": ""}
]);

export const GENERIC_MAILBOXES = Object.freeze(["info", "sales", "contact", "contactus", "contact-us", "enquiry", "enquiries", "inquiry", "inquiries",
  "office", "export", "exports", "marketing", "procurement", "purchasing", "business", "bd", "trade", "orders", "order", "customerservice",
  "customer.service", "customercare", "cs", "support", "hello", "mail", "admin", "reception", "general", "uae", "dubai", "abudhabi", "sharjah"]);
const FREE = /(^|\.)(gmail|googlemail|hotmail|outlook|live|msn|yahoo|ymail|icloud|me|mac|aol|proton|protonmail|gmx|mail|yandex|zoho|municipalities\.net)\.[a-z.]+$/i;
const EMAIL_RX = /^([a-z0-9][a-z0-9._-]{0,40})@([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9-]{1,63})+)$/;
export const domainOf = w => String(w || "").trim().toLowerCase().replace(/^[a-z]+:\/\//, "").replace(/^www\d*\./, "").split(/[/?#:]/)[0];

/* → the lower-case address when it is a company's official generic mailbox on its own domain, else "" */
export function officialEmail(entry) {
  const e = String((entry && entry.email) || "").trim().toLowerCase(), m = EMAIL_RX.exec(e);
  if (!m || !GENERIC_MAILBOXES.includes(m[1]) || FREE.test(m[2])) return "";
  const site = domainOf(entry.website || entry.source_url);
  if (!site || !(m[2] === site || m[2].endsWith("." + site) || site.endsWith("." + m[2]))) return "";
  if (!/^https:\/\//i.test(String(entry.source_url || "")) || domainOf(entry.source_url) !== site && !domainOf(entry.source_url).endsWith("." + site)) return "";
  return e;
}
/* the usable entries (tests pass their own list) */
export function directoryContacts(list = DIRECTORY_CONTACTS) {
  const out = [], seen = new Set();
  for (const x of list || []) { const email = officialEmail(x); if (email && !seen.has(email) && String(x.name || "").trim()) { seen.add(email); out.push({ ...x, email }); } }
  return out;
}
