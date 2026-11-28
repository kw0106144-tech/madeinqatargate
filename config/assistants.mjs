// THE one place for the names of the platform's two AI assistants (owner 2026-11-28: «مريم» the visitor and registration assistant,
// «جاسم» the partner members' business advisor). Change a name here and nothing else:
//   - the site: deploy/build.sh (deploy/names.py) writes these values wherever the sources say @@ASSISTANT_AR@@, @@ASSISTANT_EN@@,
//     @@ADVISOR_AR@@, @@ADVISOR_EN@@ — pages, data/*.js, llms.txt, sitemaps, the search index of functions/_gen;
//   - the server: functions/_lib/names.js imports this file (mails, tool texts, alerts, the live-call session).
// The internal keys, file names and addresses (maryam / jassim: /maryam, /jassim, data/maryam-call.js, /api/maryam/…) stay as they are.
// anam_persona_id: the two Anam personas, created 2026-11-28 with the owner's approval («Maryam — Made in Qatar Gate», «Jassim — Made in
// Qatar Gate»: their own avatars from img/maryam.jpg and img/jassim.jpg, the prompts of docs/maryam and docs/jassim). Empty → the live call
// answers 503 «maryam_off» / «jassim_off» and the page says the call is not available yet; a Pages variable ANAM_PERSONA_MARYAM /
// ANAM_PERSONA_JASSIM wins over this value (functions/_lib/session.js personaOf).
// The file is a JavaScript module whose value is plain JSON (deploy/names.py reads the object between the first "{" and the last "}").
export default {
  "assistant": {
    "key": "maryam",
    "ar": "مريم",
    "en": "Maryam",
    "role_ar": "مساعدة المنصة للزوار والتسجيل",
    "role_en": "the platform's assistant for visitors and registration",
    "anam_persona_id": "c9ac062e-ee98-4d6b-b6eb-9919c63abaed"
  },
  "advisor": {
    "key": "jassim",
    "ar": "جاسم",
    "en": "Jassim",
    "role_ar": "مستشار الأعمال لأعضاء باقتي الشريك",
    "role_en": "the business advisor of the partner members",
    "anam_persona_id": "cdc31960-3491-4669-9c57-6ed232933491"
  }
}
