import { NextResponse } from "next/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const response: Record<string, unknown> = {
    status: "ok",
    app: "AI Video Studio",
    supabaseConfigured: isSupabaseConfigured(),
    runwayConfigured: Boolean(process.env.RUNWAY_API_KEY),
    timestamp: new Date().toISOString(),
  };

  // Optional, read-only verification of the server-side Runway API credential.
  // This does not create a task or consume generation credits.
  if (new URL(request.url).searchParams.get("verifyRunway") === "1") {
    const apiKey = process.env.RUNWAY_API_KEY;
    if (!apiKey) {
      response.runwayApi = { authenticated: false, reason: "missing_key" };
    } else {
      const headers = {
        Authorization: `Bearer ${apiKey}`,
        "X-Runway-Version": process.env.RUNWAY_API_VERSION ?? "2024-11-06",
      };

      try {
        const organization = await fetch("https://api.dev.runwayml.com/v1/organization", {
          headers,
          cache: "no-store",
        });

        if (!organization.ok) {
          response.runwayApi = { authenticated: false, status: organization.status };
        } else {
          const organizationData = await organization.json();
          const hasCredits = typeof organizationData?.creditBalance === "number" && organizationData.creditBalance > 0;
          const catalogResponse = await fetch(
            "https://api.dev.runwayml.com/v1/model_catalog?endpoint=%2Fv1%2Ftext_to_video",
            { headers, cache: "no-store" }
          );

          if (!catalogResponse.ok) {
            response.runwayApi = {
              authenticated: true,
              hasCredits,
              catalogChecked: false,
              catalogStatus: catalogResponse.status,
            };
          } else {
            const catalog = await catalogResponse.json();
            const entries = [
              ...(Array.isArray(catalog?.models) ? catalog.models.flatMap((model: { entries?: unknown[] }) => model.entries ?? []) : []),
              ...(Array.isArray(catalog?.ungroupedEntries) ? catalog.ungroupedEntries : []),
            ] as Array<{ path?: string; requestName?: string; state?: string }>;
            response.runwayApi = {
              authenticated: true,
              hasCredits,
              catalogChecked: true,
              availableTextToVideoModels: entries
                .filter((entry) => entry.path === "/v1/text_to_video" && entry.state === "available")
                .map((entry) => entry.requestName)
                .filter((name): name is string => typeof name === "string"),
            };
          }
        }
      } catch {
        response.runwayApi = { authenticated: false, reason: "verification_unavailable" };
      }
    }
  }

  return NextResponse.json(response);
}
