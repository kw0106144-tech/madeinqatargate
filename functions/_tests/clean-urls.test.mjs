/* khaled 2026-12-22, a standing rule for every platform: no page address shows a file extension; the old addresses answer with one 301. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { cleanPath } from "../_middleware.js";
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");

test("cleanPath: the extension goes, the home page is /, a clean address stays as it is", () => {
  for (const [a, b] of [["/tenders.html", "/tenders"], ["/tenders.htm", "/tenders"], ["/index.html", "/"], ["/index", "/"], ["/home", "/"], ["/home.html", "/"], ["/company-al-x.html", "/company-al-x"],
    ["/", "/"], ["/tenders", "/tenders"], ["/pay", "/pay"], ["/en/llms.txt", "/en/llms.txt"], ["/homeware", "/homeware"], ["/img/x.jpg", "/img/x.jpg"]]) assert.equal(cleanPath(a), b, a);
});
test("clean_urls.py: internal links lose the extension, other sites' links and look-alikes stay", () => {
  const d = mkdtempSync(join(tmpdir(), "mqa-clean-"));
  for (const p of ["home", "index", "tenders", "contact", "pay"]) writeFileSync(join(d, p + ".html"), "");
  writeFileSync(join(d, "a.js"), `var a=["tenders.html","tenders.html#q=x","/pay.html#inv=","home.html","home.html#steps","https://madeinqatar.qa/contact.html","https://x.com/contact.html","https://x.com/en/contact.html","tenders.html?lang=en","mytenders.html","index.html"];`);
  execFileSync("python3", [join(ROOT, "deploy/clean_urls.py"), d]);
  assert.equal(readFileSync(join(d, "a.js"), "utf8"), `var a=["tenders","tenders#q=x","/pay#inv=","/","/#steps","https://madeinqatar.qa/contact","https://x.com/contact.html","https://x.com/en/contact.html","tenders?lang=en","mytenders.html","/"];`);
});
