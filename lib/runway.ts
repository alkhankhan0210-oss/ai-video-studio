export type ProviderStatus = "PENDING" | "THROTTLED" | "RUNNING" | "SUCCEEDED" | "FAILED" | "CANCELLED";

const PROVIDER_STATUSES: readonly ProviderStatus[] = [
  "PENDING",
  "THROTTLED",
  "RUNNING",
  "SUCCEEDED",
  "FAILED",
  "CANCELLED",
];

export class RunwayError extends Error {
  constructor(message: string, public status: number) {
    super(message);
  }
}

function config() {
  // Fail closed: never call a metered provider unless the owner explicitly opts in.
  if (process.env.ENABLE_PAID_VIDEO_PROVIDER !== "true") {
    throw new RunwayError(
      "Mode gratis aktif. Provider video berbayar dinonaktifkan agar tidak ada pemakaian API berbayar.",
      503
    );
  }

  const apiKey = process.env.RUNWAY_API_KEY;
  if (!apiKey) throw new RunwayError("RUNWAY_API_KEY is not configured on the server.", 503);
  return {
    apiKey,
    baseUrl: process.env.RUNWAY_API_BASE_URL ?? "https://api.dev.runwayml.com",
    version: process.env.RUNWAY_API_VERSION ?? "2024-11-06",
    createPath: process.env.RUNWAY_TEXT_TO_VIDEO_PATH ?? "/v1/text_to_video",
    taskPath: process.env.RUNWAY_TASK_PATH ?? "/v1/tasks",
  };
}

async function runwayFetch(path: string, init: RequestInit = {}) {
  const { apiKey, baseUrl, version } = config();
  const res = await fetch(`${baseUrl}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "X-Runway-Version": version,
      "Content-Type": "application/json",
      ...init.headers,
    },
    cache: "no-store",
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    const message = typeof body?.error === "string" ? body.error : `Runway request failed (${res.status})`;
    throw new RunwayError(message, res.status);
  }
  return body;
}

export async function createTextToVideoTask(input: {
  model: string;
  promptText: string;
  ratio: string;
  duration: number;
}): Promise<{ id: string }> {
  const { createPath } = config();
  const body = await runwayFetch(createPath, { method: "POST", body: JSON.stringify(input) });
  if (typeof body?.id !== "string") throw new RunwayError("Runway response did not include a task id.", 502);
  return { id: body.id };
}

export async function getTask(id: string): Promise<{
  status: ProviderStatus;
  outputUrl: string | null;
  failure: string | null;
}> {
  const { taskPath } = config();
  const body = await runwayFetch(`${taskPath}/${encodeURIComponent(id)}`);
  // Runway uses the US spelling CANCELED; the app/database use CANCELLED.
  const rawStatus = body?.status === "CANCELED" ? "CANCELLED" : body?.status;
  const status = PROVIDER_STATUSES.includes(rawStatus) ? rawStatus : "PENDING";
  return {
    status,
    outputUrl: Array.isArray(body?.output) && typeof body.output[0] === "string" ? body.output[0] : null,
    failure: typeof body?.failure === "string" ? body.failure : null,
  };
}
