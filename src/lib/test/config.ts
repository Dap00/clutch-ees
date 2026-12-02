export const TEST_MIN_MINUTES = 1;
export const TEST_MAX_MINUTES = 180;
export const TEST_DEFAULT_MINUTES = 7;
export const TEST_GRACE_SECONDS = 15; // allows for a slow connection when submitting

// Pace: about 14 seconds per question, so about 4 questions per minute.
export const SECONDS_PER_QUESTION = 14;

export function questionCountFor(timeLimitSeconds: number) {
  return Math.max(1, Math.round(timeLimitSeconds / SECONDS_PER_QUESTION));
}
