// /api/me/orders — the purchase orders of the signed-in supplier: GET the list, POST /api/me/orders/<po_no>/shipped|delivered
// (functions/_lib/orders.js). More specific than functions/api/me/[[path]].js, so Pages routes these paths here first.
import { handleMeOrders } from "../../../_lib/orders.js";
export const onRequest = ({ request, env }) => handleMeOrders(request, env);
