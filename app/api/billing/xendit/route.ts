import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

const PRO_PLAN = { id: "pro_monthly", amount: 49000, credits: 50, days: 30 } as const;

export async function POST(request: Request) {
  const secret = process.env.XENDIT_SECRET_KEY;
  if (!secret) return NextResponse.json({ error: "Pembayaran belum diaktifkan. Admin perlu mengatur XENDIT_SECRET_KEY." }, { status: 503 });

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Silakan masuk terlebih dahulu." }, { status: 401 });

  const origin = new URL(request.url).origin;
  if (!["https://ai.videostudio.com", "https://ai-video-studio-virid-six.vercel.app"].includes(origin) && process.env.NODE_ENV === "production") {
    return NextResponse.json({ error: "Domain pembayaran tidak diizinkan." }, { status: 400 });
  }

  const referenceId = `AVS-PRO-${crypto.randomUUID()}`;
  const { data: order, error: insertError } = await supabase
    .from("billing_orders")
    .insert({
      user_id: user.id,
      plan: PRO_PLAN.id,
      amount: PRO_PLAN.amount,
      currency: "IDR",
      credits: PRO_PLAN.credits,
      status: "PENDING",
      reference_id: referenceId,
    })
    .select("id, reference_id")
    .single();

  if (insertError || !order) {
    console.error("[xendit] order insert failed", insertError);
    return NextResponse.json({ error: "Tidak dapat membuat pesanan pembayaran." }, { status: 500 });
  }

  const auth = Buffer.from(`${secret}:`).toString("base64");
  const response = await fetch("https://api.xendit.co/v2/invoices", {
    method: "POST",
    headers: {
      Authorization: `Basic ${auth}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      external_id: referenceId,
      amount: PRO_PLAN.amount,
      currency: "IDR",
      payer_email: user.email,
      description: "AI Video Studio Pro - 30 hari (50 token)",
      invoice_duration: 86400,
      success_redirect_url: `${origin}/?payment=success`,
      failure_redirect_url: `${origin}/?payment=failed`,
      items: [{ name: "AI Video Studio Pro 30 hari", quantity: 1, price: PRO_PLAN.amount, category: "Digital subscription" }],
      metadata: { order_id: order.id, user_id: user.id, plan: PRO_PLAN.id },
    }),
    cache: "no-store",
  }).catch((error) => {
    console.error("[xendit] invoice request failed", error);
    return null;
  });

  if (!response?.ok) {
    const detail = response ? await response.text().catch(() => "") : "";
    console.error("[xendit] invoice creation rejected", response?.status, detail.slice(0, 500));
    return NextResponse.json({ error: "Xendit belum dapat membuat invoice. Periksa API key dan mode akun Xendit." }, { status: 502 });
  }

  const invoice = await response.json() as { id?: string; invoice_url?: string; expiry_date?: string };
  if (!invoice.id || !invoice.invoice_url) {
    return NextResponse.json({ error: "Respons invoice Xendit tidak lengkap." }, { status: 502 });
  }

  const { error: updateError } = await supabase
    .from("billing_orders")
    .update({ xendit_invoice_id: invoice.id, invoice_url: invoice.invoice_url })
    .eq("id", order.id)
    .eq("status", "PENDING");

  if (updateError) {
    console.error("[xendit] invoice link persistence failed", updateError);
    return NextResponse.json({ error: "Invoice dibuat, tetapi gagal menyimpan tautan pembayaran. Hubungi admin." }, { status: 500 });
  }

  return NextResponse.json({ invoiceUrl: invoice.invoice_url, expiresAt: invoice.expiry_date });
}
