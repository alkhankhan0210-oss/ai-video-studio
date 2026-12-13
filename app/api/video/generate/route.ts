import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { isSupabaseConfigured, NOT_CONFIGURED_MESSAGE } from "@/lib/supabase/config";
import { createTextToVideoTask, RunwayError } from "@/lib/runway";
import { VIDEO_DURATIONS, VIDEO_DURATIONS_BY_MODEL, VIDEO_MODELS, VIDEO_RATIOS } from "@/lib/video-options";

const schema = z.object({
  prompt: z.string().trim().min(3).max(1000),
  model: z.enum(VIDEO_MODELS.map((m) => m.id) as [string, ...string[]]),
  ratio: z.enum(VIDEO_RATIOS.map((r) => r.id) as [string, ...string[]]),
  duration: z.number().int().refine((d) => (VIDEO_DURATIONS as readonly number[]).includes(d)),
}).superRefine((value, ctx) => {
  const allowed = VIDEO_DURATIONS_BY_MODEL[value.model as keyof typeof VIDEO_DURATIONS_BY_MODEL];
  if (!allowed?.includes(value.duration)) {
    ctx.addIssue({
      code: "custom",
      path: ["duration"],
      message: "Durasi tidak didukung oleh model video yang dipilih.",
    });
  }
});

export async function POST(request: Request) {
  if (!isSupabaseConfigured()) return NextResponse.json({ error: NOT_CONFIGURED_MESSAGE }, { status: 503 });

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Silakan masuk sebelum membuat video." }, { status: 401 });

  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Pengaturan video tidak valid." }, { status: 400 });
  const { prompt, model, ratio, duration } = parsed.data;

  const { data: row, error: insertError } = await supabase
    .from("generations")
    .insert({
      user_id: user.id,
      prompt,
      model,
      aspect_ratio: ratio,
      duration_seconds: duration,
      status: "PENDING",
    })
    .select("id")
    .single();

  if (insertError || !row) {
    console.error("[generate] insert failed", insertError);
    return NextResponse.json({ error: "Gagal menyimpan permintaan video. Silakan coba lagi." }, { status: 500 });
  }

  let admin;
  try {
    admin = createAdminClient();
  } catch (error) {
    await supabase.from("generations").delete().eq("id", row.id).eq("user_id", user.id);
    console.error("[generate] admin client unavailable", error);
    return NextResponse.json({ error: "Layanan kredit belum dikonfigurasi oleh admin." }, { status: 503 });
  }

  const { data: consumed, error: creditError } = await admin.rpc("consume_video_credit", {
    p_reference_id: row.id,
    p_user_id: user.id,
  });
  if (creditError || consumed !== true) {
    await supabase.from("generations").delete().eq("id", row.id).eq("user_id", user.id);
    return NextResponse.json(
      { error: "Token gratis Anda habis. Upgrade ke Pro untuk memperoleh 50 token tambahan." },
      { status: 402 }
    );
  }

  try {
    const task = await createTextToVideoTask({ model, promptText: prompt, ratio, duration });
    const { error: updateError } = await supabase
      .from("generations")
      .update({ runway_task_id: task.id })
      .eq("id", row.id)
      .eq("user_id", user.id);

    if (updateError) throw new Error("Video terkirim, tetapi ID tugas gagal disimpan: " + updateError.message);
    return NextResponse.json({ id: row.id, taskId: task.id });
  } catch (err) {
    const message = err instanceof RunwayError ? err.message : (err instanceof Error ? err.message : "Permintaan ke penyedia video gagal.");
    await supabase.from("generations").update({ status: "FAILED", error: message }).eq("id", row.id).eq("user_id", user.id);
    const { data: refunded, error: refundError } = await admin.rpc("refund_video_credit", {
      p_reference_id: row.id,
      p_user_id: user.id,
    });
    if (refundError || refunded !== true) console.error("[generate] credit refund failed", refundError);
    return NextResponse.json({ error: message }, { status: err instanceof RunwayError ? 502 : 500 });
  }
}
