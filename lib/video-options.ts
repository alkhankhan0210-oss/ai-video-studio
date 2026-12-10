export const VIDEO_MODELS = [
  { id: "seedance2_5", label: "Seedance 2.5" },
  { id: "gen4.5", label: "Gen-4.5" },
  { id: "veo3.1", label: "Veo 3.1" },
  { id: "kling_4", label: "Kling 4.0" },
] as const;

export const VIDEO_RATIOS = [
  { id: "1280:720", label: "16:9" },
  { id: "720:1280", label: "9:16" },
] as const;

// Runway's text-to-video API accepts integer durations within each model's range.
export const VIDEO_DURATIONS = Array.from({ length: 29 }, (_, index) => index + 2);

export const VIDEO_DURATIONS_BY_MODEL: Record<(typeof VIDEO_MODELS)[number]["id"], readonly number[]> = {
  seedance2_5: Array.from({ length: 27 }, (_, index) => index + 4), // 4–30 seconds
  "gen4.5": Array.from({ length: 9 }, (_, index) => index + 2), // 2–10 seconds
  "veo3.1": [4, 6, 8],
  kling_4: Array.from({ length: 28 }, (_, index) => index + 3), // 3–30 seconds
};

export type Generation = {
  id: string;
  prompt: string;
  model: string;
  ratio: string;
  duration: number;
  provider_task_id: string | null;
  status: string;
  output_url: string | null;
  thumbnail_url?: string | null;
  error?: string | null;
};
