import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { AuthPanel } from "@/components/auth-panel";
import { Studio } from "@/components/studio";
import { SetupNotice } from "@/components/setup-notice";
import type { Generation } from "@/lib/video-options";

export default async function Home({
  searchParams,
}: {
  searchParams: Promise<{ auth_error?: string }>;
}) {
  if (!isSupabaseConfigured()) return <SetupNotice />;

  const { auth_error } = await searchParams;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return (
      <AuthPanel
        initialError={auth_error ? "Tautan masuk tidak valid atau kedaluwarsa. Silakan masuk atau daftar ulang." : null}
      />
    );
  }

  // Match the column names already used by the connected Supabase project.
  const { data, error } = await supabase
    .from("generations")
    .select("id, prompt, model, ratio:aspect_ratio, duration:duration_seconds, provider_task_id:runway_task_id, status, output_url, thumbnail_url, error")
    .eq("user_id", user.id)
    .order("id", { ascending: false })
    .limit(30);

  return (
    <Studio
      email={user.email ?? ""}
      generations={(data ?? []) as Generation[]}
      schemaMissing={Boolean(error)}
    />
  );
}
