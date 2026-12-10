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

export const VIDEO_DURATIONS = [5, 8, 10] as const;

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
