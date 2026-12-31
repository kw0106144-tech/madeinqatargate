// /api/me/partners* — «شراكات صناعية», the members' industrial partnerships board (functions/_lib/partners.js; behind the owner's switch,
// OFF by default). More specific than functions/api/me/[[path]].js, so Pages routes these paths here first.
import { handlePartners } from "../../../_lib/partners.js";
export const onRequest = context => handlePartners(context.request, context.env, context);
