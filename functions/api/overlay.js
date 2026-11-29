// GET /api/overlay — the owner's published site edits as `window.MIGOVL_DATA={…};` (functions/_lib/content.js), applied in the browser by
// data/mig-overlay.js before the data files render, and pulled read-only by deploy/build.sh for the generated pages. Public, max-age=60.
import { overlayResponse } from "../_lib/content.js";
export async function onRequest({ request, env }) {
  if (request.method !== "GET" && request.method !== "HEAD") return new Response("GET only", { status: 405, headers: { Allow: "GET" } });
  return overlayResponse(env || {});
}
