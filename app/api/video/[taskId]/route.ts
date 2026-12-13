import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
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

  const { data: row, error: lookupError } = await supabase
    .from("generations")
    .select("id")
    .eq("runway_task_id", taskId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (lookupError) return NextResponse.json({ error: "Gagal membaca data tugas video." }, { status: 500 });
  if (!row) return NextResponse.json({ error: "Generation not found." }, { status: 404 });

  try {
    const task = await getTask(taskId);
    const { error: updateError } = await supabase
      .from("generations")
      .update({
        status: task.status,
        output_url: task.outputUrl,
        error: task.failure,
      })
      .eq("id", row.id)
      .eq("user_id", user.id);

    if (updateError) {
      console.error("[video-status] database update failed", updateError);
      return NextResponse.json({ error: "Status video diterima, tetapi gagal menyimpan hasil." }, { status: 500 });
    }

    // Refund a credit when the provider reports an asynchronous generation failure.
    // The database RPC is idempotent and only callable with the server service role.
    if (task.status === "FAILED") {
      try {
        const admin = createAdminClient();
        const { data: refunded, error: refundError } = await admin.rpc("refund_video_credit", {
          p_reference_id: row.id,
          p_user_id: user.id,
        });
        if (refundError || refunded !== true) {
          console.error("[video-status] failed-generation refund was not confirmed", refundError);
        }
      } catch (refundError) {
        console.error("[video-status] refund service unavailable", refundError);
      }
    }

    return NextResponse.json(task);
  } catch (err) {
    const message = err instanceof RunwayError ? err.message : "Could not reach the video provider.";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
