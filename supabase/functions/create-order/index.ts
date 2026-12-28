// Creates a Razorpay order for one year of Premium. The amount comes from the database, never from the browser.
import { createClient } from "npm:@supabase/supabase-js@2.45.4";

const env = (k: string) => Deno.env.get(k) ?? "";
const cors = {
  "Access-Control-Allow-Origin": env("SITE_ORIGIN"), // for example https://yoursite.com
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const reply = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return reply({ error: "method" }, 405);
  try {
    const db = createClient(env("SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY"));
    const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
    const { data: { user } } = await db.auth.getUser(token);
    if (!user) return reply({ error: "not_authenticated" }, 401);

    const { data: amount, error: e1 } = await db.rpc("premium_quote", { u: user.id });
    if (e1) throw e1;

    const r = await fetch("https://api.razorpay.com/v1/orders", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: "Basic " + btoa(env("RAZORPAY_KEY_ID") + ":" + env("RAZORPAY_KEY_SECRET")),
      },
      body: JSON.stringify({ amount, currency: "INR", receipt: crypto.randomUUID() }),
    });
    if (!r.ok) throw new Error("razorpay " + r.status);
    const order = await r.json();

    const { error: e2 } = await db.rpc("record_order", { u: user.id, o: order.id, a: amount });
    if (e2) throw e2;
    return reply({ order_id: order.id, amount, currency: "INR", key_id: env("RAZORPAY_KEY_ID") });
  } catch (e) {
    console.error("create-order", e);
    return reply({ error: "payment_failed" }, 500);
  }
});
