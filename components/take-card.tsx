"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { RefreshCw } from "lucide-react";
import { VIDEO_MODELS, VIDEO_RATIOS, type Generation } from "@/lib/video-options";

const FINAL = ["SUCCEEDED", "FAILED", "CANCELLED"];

export function TakeCard({ generation: g }: { generation: Generation }) {
  const router = useRouter();
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const modelLabel = VIDEO_MODELS.find((m) => m.id === g.model)?.label ?? g.model;
  const ratioLabel = VIDEO_RATIOS.find((r) => r.id === g.ratio)?.label ?? g.ratio;

  async function checkStatus() {
    if (!g.provider_task_id) return;
    setChecking(true);
    setError(null);
    try {
      const res = await fetch(`/api/video/${encodeURIComponent(g.provider_task_id)}`);
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        setError(body.error ?? "Status check failed.");
      }
      router.refresh();
    } catch {
      setError("Could not reach the server. Try again.");
    } finally {
      setChecking(false);
    }
  }

  return (
    <li className="take">
      <div className="take-meta">
        <span className="status" data-state={g.status}>
          <span className="dot" aria-hidden="true" />
          {g.status.toLowerCase()}
        </span>
        <span>
          {modelLabel} · {ratioLabel} · {g.duration}s
        </span>
      </div>
      <p>{g.prompt}</p>
      {g.output_url && <video src={g.output_url} controls playsInline preload="metadata" aria-label={`Video for: ${g.prompt}`} />}
      {g.error && <p className="error">{g.error}</p>}
      {error && <p className="error" role="alert">{error}</p>}
      {g.provider_task_id && !FINAL.includes(g.status) && (
        <button className="btn" type="button" onClick={checkStatus} disabled={checking} style={{ alignSelf: "flex-start" }}>
          <RefreshCw size={16} aria-hidden="true" />
          {checking ? "Checking..." : "Check status"}
        </button>
      )}
    </li>
  );
}
