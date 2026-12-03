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

### طريقة الترحيل عبر Resend (المعمول بها منذ 2026-11-29، بدلاً من التحويل في الخطوة «ب»)

خادم البريد لا يحوّل الرسالة كما هي، بل **يرسل نسخة جديدة** من كل رسالة تصل `info@madeinqatar.qa` عبر Resend إلى `inbox@reply.madeinqatar.qa`: المرسل (From) هو
عنوان الترحيل، وعنوان العميل (واسمه إن وُجد) في **Reply-To**. القاعدة (نفس قاعدة منصة صنع في مصر):
- **عناوين الترحيل المقبولة:** `janna@madeinegyptgate.com`، وكل عنوان في المتغيّر `INBOX_RELAY_FROM` (عناوين تفصل بينها فاصلة؛ Cloudflare ← Workers &
  Pages ← `madeinqatargate` ← Settings ← Variables)، وأي عنوان على نطاق المنصة نفسه `madeinqatar.qa` (مثل janna@ أو info@ أو no-reply@).
- **التوثيق شرط:** لا تُقبل النسخة إلا إذا كانت ترويسة `Authentication-Results` (أو `ARC-Authentication-Results`) فيها `dkim=pass` لنطاق عنوان الترحيل
  أو `dmarc=pass` له، وليس فيها `dmarc=fail` له. لذلك يجب أن يكون نطاق عنوان الترحيل موثَّقاً في Resend (DKIM)، وأن يكون له سجل DMARC (هو ما يُسقط
  أي نسخة مزوَّرة باسم عنوان الترحيل).
- عندها **يذهب الرد إلى العميل** (عنوان Reply-To)، ولا تُعدّ ترويسة `Feedback-ID` (يضيفها Resend لكل رسالة) علامة بريد جماعي. باقي القواعد كما هي:
  العناوين الآلية، القوائم البريدية، عبارات الاحتيال، المرفقات، رد واحد لكل عنوان خلال 7 أيام، الحد اليومي، الأعضاء.
- **لا رد** إذا كانت النسخة غير موثَّقة (`relay_unverified`)، أو لم يكن في Reply-To عنوان عميل صالح: فارغ، أو أحد عناوين المنصة ونطاقاتها، أو عنوان
  الترحيل نفسه (`relay_no_reply_to`).

**لماذا لم يصل رد على رسالة الاختبار؟** افتح `https://madeinqatar.qa/api/mail/health` (قبل نقل النطاق: `https://madeinqatargate.pages.dev/api/mail/health`):
- `inbox_today`: أعداد رسائل اليوم حسب النتيجة (`answered` رُدّ عليها، `relay_unverified`، `relay_no_reply_to`، `bulk`، `robot_sender`،
  `recent_reply`، `phishing` …).
- `inbox_last`: نتيجة آخر رسالة عولجت ووقتها. `inbox_waiting`: رسائل لم تُعالَج بعد.
- أسباب وأعداد ووقت فقط، بلا أي عنوان أو نص. إن لم يتغيّر شيء بعد الاختبار فالنسخة لم تصل إلى `inbox@reply.madeinqatar.qa` أصلاً (Cloudflare ← Email Routing ←
  Activity log).

**الإيقاف:** احذف التحويل من خادم البريد (فوري)، أو أضف المتغيّر `INBOX_AUTO_REPLY = 0` في Cloudflare ← Workers & Pages ← `madeinqatargate` ← Settings ←
Variables. تغيير الحد اليومي: `INBOX_REPLY_DAILY_CAP` (الافتراضي 100).

**الخصوصية:** الرسالة تُحفظ مؤقتاً في جدول `inbox_queue` إلى أن تُعالَج (ثوانٍ إلى ربع ساعة)، ثم تُمسح منها العناوين والموضوع والنص وأسماء المرفقات؛ يبقى
السبب واليوم فقط. المرفقات نفسها لا تُحفظ أبداً، ولا يُكتب أي عنوان في السجلات.

### نقل الرسائل بين المشتري والمورّد تلقائياً (قرار المالك 2026-12-03)

**ما هو:** ردّ المشتري على عرض السعر لم يعد يحتاج أن ينقله الفريق بيده. لكل طلب ومورّد ردّ عليه «محادثة» على المنصة:
- المشتري يكتب في مربع **«رسالة للمورّد»** تحت كل عرض في صفحة متابعة طلبه (الرابط الموقَّع في بريده)، أو **يردّ على البريد** ببساطة.
- المورّد يكتب في مربع **«رسالة للمشتري»** تحت الطلب في لوحة المصنع («طلبات واردة لي» و«أوامر الشراء»)، أو يردّ على بريد الرسالة.
- كل رسالة جديدة تصل الطرف الآخر على بريده بنصها ورابط صفحته، **ولا يرى أيٌّ منهما بريد الآخر أو هاتفه أبداً**. الرسالة التي فيها رقم هاتف أو واتساب أو بريد
  أو رابط أو حساب تواصل تُرفض كاملة (ولمن ردّ بالبريد يصله سبب الرفض مرة واحدة في اليوم). نسخة من كل رسالة تصل بريد الفريق للمتابعة.
- الرد بالبريد يُنقل فقط إذا جاء من بريد المشتري أو المورّد نفسه في تلك المحادثة، ويُؤخذ النص الجديد فقط (بلا الرسائل المقتبسة والتوقيع)، ولا يأخذ الرد التلقائي العام.

**كيف يعرف النظام المحادثة:** في عنوان (Subject) كل بريد من المحادثة رمز موقَّع مثل `[ref:…]`، و Reply-To هو `inbox@reply.madeinqatar.qa`. هذا يعمل بلا أي إعداد إضافي،
وحتى لو ردّ المشتري على `info@` (نسخة صندوق الفريق التي تصل الـ Worker تحمل الرمز نفسه في العنوان).

**خطوة اختيارية للمالك — «Subaddressing»:** لتصل الردود حتى لو حذف برنامج البريد الرمز من العنوان، يمكن أن يكون Reply-To عنواناً خاصاً بكل محادثة
`inbox+<الرمز>@reply.madeinqatar.qa`:
1. Cloudflare ← النطاق `madeinqatar.qa` ← **Email** ← **Email Routing** ← **Settings** ← **Subaddressing** ← **Enable** (فيصل `inbox+أي-شيء@reply.madeinqatar.qa`
   إلى قاعدة `inbox@reply.madeinqatar.qa` نفسها، أي إلى الـ Worker).
2. **بعد ذلك فقط** أضف المتغيّر `RELAY_SUBADDRESS = 1` في Cloudflare ← Workers & Pages ← `madeinqatargate` ← Settings ← Variables (ثم إعادة نشر). لا تضفه قبل
   تفعيل الخطوة 1: بدونها يرتدّ البريد المرسَل إلى `inbox+…@`.

**التحقق:** `https://madeinqatar.qa/api/mail/health` يُظهر `"relay":true` (الجدول جاهز؛ يُنشأ تلقائياً من `schema/relay.sql` مع النشر)، و`relay_subaddress`، وفي
`inbox_today` أعداد مثل `relayed` (رد نُقل)، `relay_contact` (فيه بيانات تواصل)، `relay_wrong_sender` (من عنوان ليس طرفاً في المحادثة)، `relay_bad_token` (رمز غير صالح).

**الإيقاف:** `RELAY_EMAIL = 0` يعيد Reply-To إلى بريد الفريق (الرسائل من الصفحات تبقى تعمل، والرمز في العنوان يبقى)، و`RELAY_TEAM_COPY = 0` يوقف نسخ الفريق.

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

### The relay method through Resend (in use since 2026-11-29, instead of the forwarder of step b)

The mail server does not forward a message as it is: for every message that arrives at `info@madeinqatar.qa` it **sends a new copy** through Resend to
`inbox@reply.madeinqatar.qa`, From = the relay address, the customer's address (and name, when there is one) in **Reply-To**. The rule (the same as Made in
Egypt Gate's):
- **Relay addresses:** `janna@madeinegyptgate.com`, every address of the Pages variable `INBOX_RELAY_FROM` (comma-separated; Cloudflare →
  Workers & Pages → `madeinqatargate` → Settings → Variables), and any address on the platform's own domain `madeinqatar.qa` (janna@, info@, no-reply@ …).
- **Authentication is required:** the copy is taken only when an `Authentication-Results` (or `ARC-Authentication-Results`) header says
  `dkim=pass` for the relay address's domain, or `dmarc=pass` for it, and none says `dmarc=fail` for it. So the relay address's domain must
  be verified in Resend (DKIM) and must publish a DMARC record (it is what makes a copy forged in the relay's name fail).
- Then **the answer goes to the customer** (the Reply-To address), and `Feedback-ID` (Resend stamps it on every message) is not read as a
  bulk sign. Every other rule stays: robots, list headers, phishing words, attachments, one answer per address per 7 days, the daily cap,
  members.
- **No answer** when the copy is not authenticated (`relay_unverified`) or Reply-To holds no usable customer address — empty, one of the
  platform's own addresses or domains, or the relay address itself (`relay_no_reply_to`).

**Why was a test not answered?** Open `https://madeinqatar.qa/api/mail/health` (before the domain moves:
`https://madeinqatargate.pages.dev/api/mail/health`): `inbox_today` = today's messages counted by outcome (`answered`, `relay_unverified`,
`relay_no_reply_to`, `bulk`, `robot_sender`, `recent_reply`, `phishing` …), `inbox_last` = the outcome and the time of the most recent
handled message, `inbox_waiting` = messages not handled yet. Reason words, counts and a time only: never an address or a text. Nothing
changed after the test? Then the copy never reached `inbox@reply.madeinqatar.qa` (Cloudflare → Email Routing → Activity log).

**Switch off:** remove the forwarder on the mail server (instant), or set the Pages variable `INBOX_AUTO_REPLY = 0` (Cloudflare → Workers & Pages →
`madeinqatargate` → Settings → Variables). The daily cap: `INBOX_REPLY_DAILY_CAP` (default 100).

**Privacy:** a message waits in the table `inbox_queue` only until it is handled (seconds, a quarter of an hour at most); then its addresses, subject, text
and attachment names are emptied — only the reason and the day stay. Attachments themselves are never stored and no address is ever logged.

### The automatic relay between a buyer and a supplier (owner decision 2026-12-03)

**What it is:** a buyer's answer to a quote no longer needs the team to pass it on by hand. Every request and supplier who answered it has a
thread on the platform:
- the buyer writes in the **«Message to the supplier»** box under each quote on his tracking page (the signed link of his e-mails), or simply
  **replies to the e-mail**;
- the supplier writes in the **«Message to the buyer»** box under the request on his dashboard («Requests for me» and «Purchase orders»), or
  replies to the message's e-mail;
- each new message reaches the other side by e-mail with its text and the link to his own page — **neither ever sees the other's e-mail or
  phone**. A message with a phone or WhatsApp number, an e-mail address, a link or a social handle is refused whole (an e-mail writer is told
  why, once a day). The team's mailbox gets a copy of every message for monitoring;
- an e-mail reply is relayed only when it comes from that thread's buyer or supplier mailbox; only the new text is taken (no quoted history,
  no signature), and it never gets the generic automatic answer.

**How a reply finds its thread:** the subject of every e-mail of a thread carries a signed token `[ref:…]`, and its Reply-To is
`inbox@reply.madeinqatar.qa`. This works with no extra setting — even when the buyer replies to `info@` (the copy of the team's mailbox that reaches the
Worker carries the same token in its subject).

**Optional owner step — «Subaddressing»:** so that a reply is relayed even when a mail program drops the token from the subject, the Reply-To
can be an address of its own for each thread, `inbox+<token>@reply.madeinqatar.qa`:
1. Cloudflare → zone `madeinqatar.qa` → **Email** → **Email Routing** → **Settings** → **Subaddressing** → **Enable** (then `inbox+anything@reply.madeinqatar.qa`
   reaches the rule of `inbox@reply.madeinqatar.qa`, i.e. the Worker).
2. **Only then** set the Pages variable `RELAY_SUBADDRESS = 1` (Cloudflare → Workers & Pages → `madeinqatargate` → Settings → Variables, then a redeploy).
   Do not set it before step 1: without Subaddressing, mail sent to `inbox+…@` bounces.

**Check:** `https://madeinqatar.qa/api/mail/health` shows `"relay":true` (the tables exist: `schema/relay.sql` is applied by the deploy) and
`relay_subaddress`; `inbox_today` counts e.g. `relayed`, `relay_contact` (contact details), `relay_wrong_sender` (from an address outside the
thread), `relay_bad_token` (an invalid token).

**Switch off:** `RELAY_EMAIL = 0` puts the team's mailbox back in Reply-To (the page messages keep working, the subject token stays);
`RELAY_TEAM_COPY = 0` stops the team's copies.

### For developers

| Piece | Where |
|---|---|
| The e-mail Worker (`email()`, postal-mime, D1 binding `DB` = `mqa-db`, no secrets) | `worker-inbox/` — tests `cd worker-inbox && npm ci && npm test` |
| The queue table (additive) | `schema/inbox.sql` |
| The decision and the answer | `functions/_lib/inbox-auto.js` — tests `functions/_tests/inbox-auto.test.mjs` |
| The buyer ↔ supplier relay (threads, tokens, notifications; owner 2026-12-03) | `functions/_lib/relay.js`, `schema/relay.sql`, `data/relay.js` — tests `functions/_tests/relay.test.mjs` |
| `POST /api/mail/inbox-run` (public, idempotent, rate-limited; also inside `followup-run`) | `functions/_lib/mail-api.js` |
| The owner's report line | `functions/_lib/owner-report.js` |
| Deploy of the Worker | `.github/workflows/deploy-inbox.yml` → `worker-inbox/ci-deploy.sh` |
