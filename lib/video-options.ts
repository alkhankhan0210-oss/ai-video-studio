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

// Union of supported duration choices. The API validates the selected model's exact range.
export const VIDEO_DURATIONS = [2, 3, 4, 5, 6, 8, 10, 15, 20, 25, 30] as const;

export const VIDEO_DURATIONS_BY_MODEL: Record<(typeof VIDEO_MODELS)[number]["id"], readonly number[]> = {
  seedance2_5: [4, 5, 6, 8, 10, 15, 20, 25, 30],
  "gen4.5": [2, 3, 4, 5, 6, 8, 10],
  "veo3.1": [4, 6, 8],
  kling_4: [3, 4, 5, 6, 8, 10, 15, 20, 25, 30],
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
