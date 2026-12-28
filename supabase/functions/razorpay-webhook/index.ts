// Razorpay calls this after a payment. Only a message with a valid signature can add Premium.
// Deploy with --no-verify-jwt: Razorpay does not send a Supabase login, the signature is the check.
import { createClient } from "npm:@supabase/supabase-js@2.45.4";

const env = (k: string) => Deno.env.get(k) ?? "";

async function validSignature(body: string, hex: string) {
  const secret = env("RAZORPAY_WEBHOOK_SECRET");
  if (!secret || !/^[0-9a-f]{64}$/i.test(hex)) return false;
  const te = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", te.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["verify"]);
  const sig = Uint8Array.from(hex.match(/../g)!, (h) => parseInt(h, 16));
  return crypto.subtle.verify("HMAC", key, sig, te.encode(body));
}

Deno.serve(async (req) => {
  const body = await req.text();
  if (!(await validSignature(body, req.headers.get("x-razorpay-signature") ?? ""))) return new Response("bad signature", { status: 401 });
  try {
    const msg = JSON.parse(body);
    const p = msg.payload?.payment?.entity;
    if (msg.event !== "payment.captured" || !p?.order_id) return new Response("ignored");
    const db = createClient(env("SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY"));
    const { data, error } = await db.rpc("confirm_payment", { o: p.order_id, pid: p.id, a: p.amount, cur: p.currency });
    if (error) throw error;
    if (data !== "ok" && data !== "already_paid") console.error("payment needs a manual check", p.order_id, p.id, data);
    return new Response(String(data));
  } catch (e) {
    console.error("razorpay-webhook", e);
    return new Response("error", { status: 500 }); // Razorpay tries again later
  }
});
