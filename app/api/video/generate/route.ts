import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured, NOT_CONFIGURED_MESSAGE } from "@/lib/supabase/config";
import { createTextToVideoTask, RunwayError } from "@/lib/runway";
import { VIDEO_DURATIONS, VIDEO_MODELS, VIDEO_RATIOS } from "@/lib/video-options";

const schema = z.object({
  prompt: z.string().trim().min(3).max(1000),
  model: z.enum(VIDEO_MODELS.map((m) => m.id) as [string, ...string[]]),
  ratio: z.enum(VIDEO_RATIOS.map((r) => r.id) as [string, ...string[]]),
  duration: z.number().int().refine((d) => (VIDEO_DURATIONS as readonly number[]).includes(d)),
});

export async function POST(request: Request) {
  if (!isSupabaseConfigured()) return NextResponse.json({ error: NOT_CONFIGURED_MESSAGE }, { status: 503 });
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Sign in to generate videos." }, { status: 401 });

  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid generation settings." }, { status: 400 });
  const { prompt, model, ratio, duration } = parsed.data;

  const { data: row, error: insertError } = await supabase
    .from("generations")
    .insert({ user_id: user.id, prompt, model, ratio, duration, status: "PENDING" })
    .select("id")
    .single();
  if (insertError || !row) {
    console.error("[generate] insert failed", insertError);
    return NextResponse.json(
      { error: "Could not save the generation. Has supabase/schema.sql been applied?" },
      { status: 500 }
    );
  }

  try {
    const task = await createTextToVideoTask({ model, promptText: prompt, ratio, duration });
    await supabase.from("generations").update({ provider_task_id: task.id }).eq("id", row.id).eq("user_id", user.id);
    return NextResponse.json({ id: row.id, taskId: task.id });
  } catch (err) {
    const message = err instanceof RunwayError ? err.message : "Video provider request failed.";
    await supabase.from("generations").update({ status: "FAILED", error: message }).eq("id", row.id).eq("user_id", user.id);
    return NextResponse.json({ error: message }, { status: err instanceof RunwayError ? 502 : 500 });
  }
}
