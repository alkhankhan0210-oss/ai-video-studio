import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured, NOT_CONFIGURED_MESSAGE } from "@/lib/supabase/config";
import { getTask, RunwayError } from "@/lib/runway";

export async function GET(_request: Request, { params }: { params: Promise<{ taskId: string }> }) {
  if (!isSupabaseConfigured()) return NextResponse.json({ error: NOT_CONFIGURED_MESSAGE }, { status: 503 });
  const { taskId } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { data: row } = await supabase
    .from("generations")
    .select("id")
    .eq("provider_task_id", taskId)
    .eq("user_id", user.id)
    .maybeSingle();
  if (!row) return NextResponse.json({ error: "Generation not found." }, { status: 404 });

  try {
    const task = await getTask(taskId);
    await supabase
      .from("generations")
      .update({ status: task.status, output_url: task.outputUrl, error: task.failure })
      .eq("id", row.id)
      .eq("user_id", user.id);
    return NextResponse.json(task);
  } catch (err) {
    const message = err instanceof RunwayError ? err.message : "Could not reach the video provider.";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
