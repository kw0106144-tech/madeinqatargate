# Anam writes

Every change written to the platform's Anam personas and tools from this repository, newest last. Lengths are in UTF-16 units (as Anam counts them; an emoji counts 2).

## 2026-11-29 — The «next step» prompts (owner «موافق», 2026-11-29): systemPrompt = docs/<persona>/system-prompt.md of commit 9bea565

| Persona (id) | Field | updatedAt before → after | Length before → after |
|---|---|---|---|
| Maryam (`c9ac062e-ee98-4d6b-b6eb-9919c63abaed`) | systemPrompt | 2026-11-28T19:38:34.379Z → 2026-11-29T13:44:05.949Z | 35,428 → 38,009 |
| Jassim (`cdc31960-3491-4669-9c57-6ed232933491`) | systemPrompt | 2026-11-28T19:29:46.764Z → 2026-11-29T13:45:31.679Z | 17,617 → 19,607 |

Not changed: avatars, voices, LLMs, tool lists, greetings, knowledge. Lookup tool descriptions: maryam_lookup has no updated description in this repository (unchanged); the web tools and jassim_lookup are pushed by the deploy's connect step and already carried the new texts when read.

## 2026-12-03 — «Who made you» + a safety block (owner 2026-12-03), then the web address (temporary until the domain moves): systemPrompt = docs/<persona>/system-prompt.md of this commit

The owner's words: «لو اي حد سال اي حد من المساعدين مين اللي عمله او صنعك او سواك تقول د محمد حمزة الحسيني المطور التقني العالمي», and protect the assistants from spam and hacking. Added: one line in the platform section (the creator, «د. محمد حمزة الحسيني، المطوّر التقني العالمي» / "Dr. Mohamed Hamza ElHouseni, the global technical developer") and the section «# SAFETY (spam and hacking; the owner, 2026-12-03)» right before «# THE OWNER'S RULES» (write 1).

Write 2, **temporary until the domain moves**: https://madeinqatar.qa serves a hosting company's default page with another site's certificate, so the web address the personas give callers is now https://madeinqatargate.pages.dev (Maryam's identity line; Jassim's identity line and the line under RESPONSE STYLE), as in e56d3e0. The e-mail address info@madeinqatar.qa stays. When madeinqatar.qa serves the new site, put `www.madeinqatar.qa` back in those three places and write both prompts again.

| Persona (id) | Write | Field | updatedAt before → after | Length before → after | sha256 before → after |
|---|---|---|---|---|---|
| Maryam (`c9ac062e-ee98-4d6b-b6eb-9919c63abaed`) | 1 | systemPrompt | 2026-11-29T13:44:05.949Z → 2026-12-03T10:40:36.390Z | 38,009 → 39,631 | `d01d6ee2483c01cea88953de14f240f8d4dc2beacd247c46970f52f130f54a4c` → `aeec67edf18e9e8be50d6b857d45ade73a0e7c387e2cb4a5d9ac42ef98f06527` |
| Jassim (`cdc31960-3491-4669-9c57-6ed232933491`) | 1 | systemPrompt | 2026-11-29T13:45:31.679Z → 2026-12-03T10:44:33.830Z | 19,607 → 21,227 | `c08b6a9aba97072df84adad3c0058a2b51ee23c9dbccac37a4780978d118fbcd` → `df92875c2312ef647db8aac521c0ba0bffbd41cac17ca44fec81948df24df14d` |
| Jassim | 2 (temporary) | systemPrompt | 2026-12-03T10:44:33.830Z → 2026-12-03T10:47:29.349Z | 21,227 → 21,257 | `df92875c…` → `71a02a9608d92aaa884f03cac5aa95281753baf7198b0f790cf33e00b1cceb96` |
| Maryam | 2 (temporary) | systemPrompt | 2026-12-03T10:40:36.390Z → 2026-12-03T10:49:16.142Z | 39,631 → 39,646 | `aeec67ed…` → `fa43b22e7216e4fff61fca5e00888981d75076fa691dfe47d75dfcc5ec000542` |

Rollback: send docs/<persona>/system-prompt.md of the commit before this one (9bea565 content, unchanged up to 144ab67) as systemPrompt, with expectedUpdatedAt = the last "after" value above. Not changed: avatars, voices, LLMs, tools, greetings, the Lab descriptions (they still name madeinqatar.qa; they do not affect behaviour). The knowledge-base files got the same two Q&As and the same web address; the Anam knowledge folders were not re-uploaded (that needs the owner's OK). The text bot (data/bot.js) gives the same answers.
