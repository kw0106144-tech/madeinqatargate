// /api/taxonomy/* — the Made in master taxonomy v0.3 (functions/_lib/master-taxonomy.js): staging and, since khaled's approval of 2026-12-12 23:39 Cairo, live.
import { handleMasterTaxonomy } from "../../_lib/master-taxonomy.js";
export const onRequest = ({ request, env }) => handleMasterTaxonomy(request, env);
