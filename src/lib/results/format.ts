type AttemptTiming = {
  mode: string;
  started_at: string;
  submitted_at: string | null;
  time_limit_seconds: number;
};

// Time spent on a session, in seconds. Timed tests never count past their time limit.
export function timeUsedSeconds(a: AttemptTiming): number {
  if (!a.submitted_at) return 0;
  const raw = (new Date(a.submitted_at).getTime() - new Date(a.started_at).getTime()) / 1000;
  const seconds = Math.max(0, raw);
  return a.mode === "timed" ? Math.min(seconds, a.time_limit_seconds) : seconds;
}

// 4:05 for under an hour, 1h 12m for longer.
export function formatDuration(totalSeconds: number): string {
  const s = Math.round(totalSeconds);
  const hours = Math.floor(s / 3600);
  const minutes = Math.floor((s % 3600) / 60);
  const seconds = s % 60;
  if (hours > 0) return `${hours}h ${minutes}m`;
  return `${minutes}:${String(seconds).padStart(2, "0")}`;
}
