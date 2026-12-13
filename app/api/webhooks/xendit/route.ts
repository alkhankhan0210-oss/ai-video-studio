import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";

type XenditCallback = {
  id?: string;
  external_id?: string;
  status?: string;
  amount?: number;
  data?: { id?: string; external_id?: string; status?: string; amount?: number };
};

export async function POST(request: Request) {
  const callbackToken = process.env.XENDIT_CALLBACK_TOKEN;
  const suppliedToken = request.headers.get("x-callback-token");
  if (!callbackToken || !suppliedToken || suppliedToken !== callbackToken) {
    return NextResponse.json({ error: "Unauthorized webhook" }, { status: 401 });
  }

  const payload = await request.json().catch(() => null) as XenditCallback | null;
  const invoiceId = payload?.id ?? payload?.data?.id;
  const externalId = payload?.external_id ?? payload?.data?.external_id;
  if (!invoiceId || !externalId) return NextResponse.json({ error: "Invalid callback payload" }, { status: 400 });

  const secret = process.env.XENDIT_SECRET_KEY;
  if (!secret) return NextResponse.json({ error: "Payment provider is not configured" }, { status: 503 });

  const auth = Buffer.from(`${secret}:`).toString("base64");
  const verifyResponse = await fetch(`https://api.xendit.co/v2/invoices/${encodeURIComponent(invoiceId)}`, {
    headers: { Authorization: `Basic ${auth}` },
    cache: "no-store",
  });
  if (!verifyResponse.ok) {
    console.error("[xendit webhook] invoice verification failed", verifyResponse.status);
    return NextResponse.json({ error: "Unable to verify invoice" }, { status: 502 });
  }

  const invoice = await verifyResponse.json() as {
    id?: string; external_id?: string; status?: string; amount?: number; currency?: string;
  };
  if (invoice.id !== invoiceId || invoice.external_id !== externalId) {
    return NextResponse.json({ error: "Invoice identity mismatch" }, { status: 400 });
  }

  const admin = createAdminClient();
  const { data: order, error } = await admin
    .from("billing_orders")
    .select("id, amount, currency, status, reference_id")
    .eq("reference_id", externalId)
    .maybeSingle();

  if (error) {
    console.error("[xendit webhook] order lookup failed", error);
    return NextResponse.json({ error: "Order lookup failed" }, { status: 500 });
  }
  if (!order) return NextResponse.json({ error: "Order not found" }, { status: 404 });
  if (order.status === "PAID") return NextResponse.json({ received: true, duplicate: true });
  if (invoice.amount !== order.amount || invoice.currency !== order.currency) {
    return NextResponse.json({ error: "Invoice amount or currency mismatch" }, { status: 400 });
  }

  if (invoice.status === "PAID") {
    const { data: fulfilled, error: fulfillError } = await admin.rpc("fulfill_paid_billing_order", { p_order_id: order.id });
    if (fulfillError) {
      console.error("[xendit webhook] fulfillment failed", fulfillError);
      return NextResponse.json({ error: "Payment fulfillment failed" }, { status: 500 });
    }
    return NextResponse.json({ received: true, fulfilled: fulfilled === true });
  }

  if (invoice.status === "EXPIRED") {
    await admin.from("billing_orders").update({ status: "EXPIRED", updated_at: new Date().toISOString() })
      .eq("id", order.id).eq("status", "PENDING");
  }
  return NextResponse.json({ received: true, status: invoice.status ?? "UNKNOWN" });
}
