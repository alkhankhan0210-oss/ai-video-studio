import { createClient } from "@/lib/supabase/server";
import { AuthPanel } from "@/components/auth-panel";
import { Studio } from "@/components/studio";
import { SetupNotice } from "@/components/setup-notice";
import type { Generation } from "@/lib/video-options";

export default async function Home() {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY) {
    return <SetupNotice />;
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return <AuthPanel />;

  const { data, error } = await supabase
    .from("generations")
    .select("id, prompt, model, ratio, duration, provider_task_id, status, output_url, error, created_at")
    .order("created_at", { ascending: false })
    .limit(30);

  return (
    <Studio
      email={user.email ?? ""}
      generations={(data ?? []) as Generation[]}
      schemaMissing={Boolean(error)}
    />
  );
}
