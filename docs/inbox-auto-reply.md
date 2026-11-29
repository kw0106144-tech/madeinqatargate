# الرد التلقائي على بريد المنصة · The automatic answer to the platform mailbox

## بالعربية

**ما هو:** كل من يراسل `info@madeinqatar.qa` يصله رد واحد تلقائي (عربي + إنجليزي) خلال دقيقة تقريباً. البريد نفسه يبقى كما هو على خادم البريد
(MX: `srv2142320.hstgr.cloud`) والفريق يقرأه ويرد عليه كالمعتاد؛ الرد التلقائي يعمل على **نسخة** من الرسالة فقط.

**ماذا يقول الرد:**
- لكل مرسل غير مسجّل: أن التسجيل في المنصة شرط (الردود وعروض الأسعار تُرسل من لوحة التحكم فقط)، رابط التسجيل
  `https://madeinqatar.qa/register.html`، مزايا التسجيل (طلبات المشترين المطابقة تصل تلقائياً، تعديل صفحة الشركة، متابعة المناقصات وطلبات عروض
  الأسعار، إرسال عروض الأسعار واستلام أوامر الشراء عبر المنصة، التقرير اليومي) **بدون أي سعر**، ورابط المكالمة المباشرة مع مريم
  `https://madeinqatar.qa/?live=1` لأي سؤال.
- من يطلب تحديث بيانات شركته: يصله أيضاً رابط صفحة شركته الحالية في الدليل إن وُجدت بثقة.
- المشتري: يصله أيضاً نموذج طلب عرض السعر `https://madeinqatar.qa/contact.html#rfq-form` ودليل المصانع.
- العضو المسجّل: يصله رابط الدخول `https://madeinqatar.qa/dashboard.html` بدل رابط التسجيل.
- الرد على الرسالة التلقائية يصل إلى `info@madeinqatar.qa` (Reply-To)، وهي مرتبطة بالرسالة الأصلية في نفس المحادثة.

**متى لا يُرسل رد:** أكثر من رد واحد لنفس العنوان خلال 7 أيام، أكثر من 100 رد في اليوم، عناوين المنصة نفسها، العناوين الآلية (no-reply،
mailer-daemon …)، القوائم البريدية والرسائل الآلية، فشل DMARC، المرفقات المشبوهة (امتداد مزدوج، مسافة قبل الامتداد، ملفات تنفيذية / html / ماكرو،
ملفات مضغوطة من غير الأعضاء)، وعبارات الاحتيال («Payment Successful» وأمثالها).

### خطوات المالك (مرة واحدة)

> ⚠️ **قطر: النطاق لم يُفعَّل بعد.** النطاق `madeinqatar.qa` ليس على Cloudflare حتى الآن (النطاق قيد النقل، 2026-11-29) وما زال يعرض الموقع القديم.
> الخطوة (0) ممكنة من الآن (نشر الـ Worker لا يحتاج النطاق). الخطوتان (أ) و(ب) تُنفَّذان **بعد** أن يصبح النطاق `madeinqatar.qa` نطاقاً فعّالاً
> (Active) في Cloudflare ويُحوَّل إلى الموقع الجديد: Email Routing لا يعمل إلا على نطاق فعّال في Cloudflare، وروابط الرد التلقائي تشير إلى
> `https://madeinqatar.qa`. إلى ذلك الحين لا يُرسل أي رد تلقائي، ولا يتغيّر شيء في البريد. للفحص قبل نقل النطاق استخدم
> `https://madeinqatargate.pages.dev/api/mail/health`.

**0) قبل كل شيء — صلاحية التوكن ثم النشر.** أضف إلى توكن Cloudflare المحفوظ في GitHub (`CLOUDFLARE_API_TOKEN`) الصلاحية **«Workers Scripts: Edit»**
(Cloudflare ← My Profile ← API Tokens ← التوكن ← Edit ← Account ← Workers Scripts ← Edit). بعد دمج التغيير في `main` يعمل الـ workflow
`deploy-inbox` وينشر الـ Worker باسم **`madeinqatargate-inbox`** (إن نقصت الصلاحية يفشل ويكتب ذلك صراحةً في ملخّصه؛ بعد إضافتها: Actions ←
deploy-inbox ← Run workflow).

**أ) Cloudflare — عنوان الاستقبال.** Cloudflare ← النطاق `madeinqatar.qa` ← **Email** ← **Email Routing**:
1. **Settings ← Subdomains ← Add subdomain**: `reply.madeinqatar.qa` ودَع Cloudflare يضيف سجلات MX و SPF **للنطاق الفرعي فقط**.
   ⚠️ سجل MX للنطاق الرئيسي `madeinqatar.qa` (`srv2142320.hstgr.cloud`) يبقى كما هو: لا تقبل أي اقتراح بتغييره أو حذفه.
2. **Routing rules ← Custom addresses ← Create address**: العنوان `inbox@reply.madeinqatar.qa` ← Action: **Send to a Worker** ← Destination:
   **`madeinqatargate-inbox`** ← Save. (لا حاجة إلى Catch-all.)

**ب) خادم البريد — نسخة من info@.** في لوحة البريد (hPanel ← Emails ← النطاق ← Forwarders، أو لوحة الخادم `srv2142320.hstgr.cloud`): أضف تحويلاً من
`info@madeinqatar.qa` إلى `inbox@reply.madeinqatar.qa` **مع الإبقاء على نسخة في صندوق info@** (Forward + keep a copy). لا تغيّر أي شيء آخر.

**ج) الاختبار.** من بريد خارجي (Gmail شخصي مثلاً، ليس عنواناً للمنصة) أرسل إلى `info@madeinqatar.qa` رسالة مثل «نرجو تحديث عنوان شركتنا».
- يصل الرد خلال دقيقة تقريباً (وفي أسوأ الأحوال مع تشغيل المتابعة التالي خلال ربع ساعة). رسالة ثانية من نفس العنوان خلال 7 أيام **لا** يُرد عليها (مقصود):
  اختبر من عنوان آخر.
- `https://madeinqatar.qa/api/mail/health` يجب أن يُظهر `"inbox":true` و `"mail":true`.
- تقرير المالك اليومي فيه سطر «الرد التلقائي على بريد المنصة اليوم» (كم رُدّ عليه، وكم لم يُرد عليه ولماذا — أعداد فقط).
- إن لم يصل رد: Cloudflare ← Email Routing ← **Activity log**. إن لم تظهر الرسالة هناك فالتحويل في خادم البريد لم يعمل. إن ظهرت «Rejected» بسبب
  SPF / DKIM فالنسخة المحوَّلة لم تُوثَّق: اجعل الخادم يرسل النسخة باسم نطاق المنصة (SRS / «forward as the mailbox»)، وتأكد أن سجل SPF للنطاق
  `madeinqatar.qa` يشمل خادم البريد.

**الإيقاف:** احذف التحويل من خادم البريد (فوري)، أو أضف المتغيّر `INBOX_AUTO_REPLY = 0` في Cloudflare ← Workers & Pages ← `madeinqatargate` ← Settings ←
Variables. تغيير الحد اليومي: `INBOX_REPLY_DAILY_CAP` (الافتراضي 100).

**الخصوصية:** الرسالة تُحفظ مؤقتاً في جدول `inbox_queue` إلى أن تُعالَج (ثوانٍ إلى ربع ساعة)، ثم تُمسح منها العناوين والموضوع والنص وأسماء المرفقات؛ يبقى
السبب واليوم فقط. المرفقات نفسها لا تُحفظ أبداً، ولا يُكتب أي عنوان في السجلات.

---

## English

**What it is:** everybody who writes to `info@madeinqatar.qa` gets ONE automatic answer (Arabic + English) within about a minute. The mailbox
itself stays where it is, on the mail server (MX `srv2142320.hstgr.cloud`); the team reads and answers it as before. The automatic answer works
on a **copy** of each message.

**What the answer says:** every sender who is not a member learns that registering is required (answers and quotations go only through the
dashboard), with the registration link `https://madeinqatar.qa/register.html`, what registering gives (matching buyer requests routed
automatically, editing the company page, following the sector's tenders and RFQs, sending quotations and receiving purchase orders on the
platform, the daily report) with **no price**, and Maryam's live-call link `https://madeinqatar.qa/?live=1` for any question. A data-update
sender also gets its current directory page when it is found with confidence; a buyer also gets the RFQ form
`https://madeinqatar.qa/contact.html#rfq-form` and the directory; a registered member gets the sign-in link
`https://madeinqatar.qa/dashboard.html` instead. Reply-To is `info@madeinqatar.qa`; the answer is threaded under the original
(In-Reply-To / References) and marked `Auto-Submitted: auto-replied`.

**Never answered:** a second message of the same address within 7 days, more than 100 answers a day, the platform's own addresses, robots
(no-reply, mailer-daemon …), list / bulk / automatic mail, a failed DMARC (or an SPF fail below the top hop), suspicious attachments (double
extension, a space before the extension, executables / html / js / macros, archives from non-members), phishing words.

### The owner's steps (once)

> ⚠️ **Qatar: the zone is not active yet.** The domain `madeinqatar.qa` is not on Cloudflare so far (domain pending, 2026-11-29) and still
> shows the old site. Step (0) can be done now (deploying the Worker does not need the domain). Steps (a) and (b) are done **after**
> `madeinqatar.qa` is an Active zone in Cloudflare and points at the new site: Email Routing works only on an active Cloudflare zone, and the
> links of the automatic answer point at `https://madeinqatar.qa`. Until then no automatic answer is sent and nothing changes for the
> mailbox. Before the domain moves, check with `https://madeinqatargate.pages.dev/api/mail/health`.

**0) First — the token, then the deploy.** Add **«Workers Scripts: Edit»** to the Cloudflare API token kept in GitHub (`CLOUDFLARE_API_TOKEN`).
After the change is merged into `main`, the workflow `deploy-inbox` deploys the Worker **`madeinqatargate-inbox`** (without the permission it
fails and says so in its summary; then: Actions → deploy-inbox → Run workflow).

**a) Cloudflare — the receiving address.** Cloudflare → zone `madeinqatar.qa` → **Email** → **Email Routing**:
1. **Settings → Subdomains → Add subdomain** `reply.madeinqatar.qa`; let Cloudflare add the MX and SPF records **of the subdomain only**.
   ⚠️ The MX record of `madeinqatar.qa` itself (`srv2142320.hstgr.cloud`) stays as it is: accept no suggestion to change or delete it.
2. **Routing rules → Custom addresses → Create address** `inbox@reply.madeinqatar.qa` → Action **Send to a Worker** → Destination
   **`madeinqatargate-inbox`** → Save. (No catch-all is needed.)

**b) The mail server — a copy of info@.** In the mail panel (hPanel → Emails → the domain → Forwarders, or the panel of the server
`srv2142320.hstgr.cloud`): forward `info@madeinqatar.qa` to `inbox@reply.madeinqatar.qa` **and keep a copy in the info@ mailbox**.

**c) Test.** From an outside address (a personal Gmail, not one of the platform's) send `info@madeinqatar.qa` a message such as "please update
our company's address". The answer arrives within about a minute (at the latest with the next follow-up run, every 15 minutes). A second message from the
same address within 7 days is NOT answered (by design): test from another address. `https://madeinqatar.qa/api/mail/health` must show
`"inbox":true` and `"mail":true`; the owner's daily report has the line «الرد التلقائي على بريد المنصة اليوم / Mailbox auto-answer today»
(answered / not answered by reason, counts only). No answer? Cloudflare → Email Routing → **Activity log**: a message that is not there was not
forwarded by the mail server; one shown as rejected for SPF / DKIM was not authenticated — make the server forward as the platform's own domain
(SRS) and check that the SPF record of `madeinqatar.qa` includes the mail server.

**Switch off:** remove the forwarder on the mail server (instant), or set the Pages variable `INBOX_AUTO_REPLY = 0` (Cloudflare → Workers & Pages →
`madeinqatargate` → Settings → Variables). The daily cap: `INBOX_REPLY_DAILY_CAP` (default 100).

**Privacy:** a message waits in the table `inbox_queue` only until it is handled (seconds, a quarter of an hour at most); then its addresses, subject, text
and attachment names are emptied — only the reason and the day stay. Attachments themselves are never stored and no address is ever logged.

### For developers

| Piece | Where |
|---|---|
| The e-mail Worker (`email()`, postal-mime, D1 binding `DB` = `mqa-db`, no secrets) | `worker-inbox/` — tests `cd worker-inbox && npm ci && npm test` |
| The queue table (additive) | `schema/inbox.sql` |
| The decision and the answer | `functions/_lib/inbox-auto.js` — tests `functions/_tests/inbox-auto.test.mjs` |
| `POST /api/mail/inbox-run` (public, idempotent, rate-limited; also inside `followup-run`) | `functions/_lib/mail-api.js` |
| The owner's report line | `functions/_lib/owner-report.js` |
| Deploy of the Worker | `.github/workflows/deploy-inbox.yml` → `worker-inbox/ci-deploy.sh` |
