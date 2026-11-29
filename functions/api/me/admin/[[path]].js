// /api/me/admin/* — the owner's /admin (functions/_lib/admin.js): signed in with the e-mail code AND an admin mailbox (ADMIN_EMAILS /
// TEAM_EMAIL), checked on every call. More specific than functions/api/me/[[path]].js, so Pages routes these paths here first.
import { handleAdmin } from "../../../_lib/admin.js";
export const onRequest = ({ request, env }) => handleAdmin(request, env);
