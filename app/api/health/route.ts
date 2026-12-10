import { NextResponse } from "next/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json({
    status: "ok",
    app: "AI Video Studio",
    supabaseConfigured: isSupabaseConfigured(),
    runwayConfigured: Boolean(process.env.RUNWAY_API_KEY),
    timestamp: new Date().toISOString(),
  });
}
