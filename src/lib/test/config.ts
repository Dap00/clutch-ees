export const TEST_MIN_MINUTES = 1;
export const TEST_MAX_MINUTES = 180;
export const TEST_DEFAULT_MINUTES = 7;
export const TEST_GRACE_SECONDS = 15; // allows for a slow connection when submitting

// Pace: about 14 seconds per question, so about 4 questions per minute.
export const SECONDS_PER_QUESTION = 14;

export function questionCountFor(timeLimitSeconds: number) {
  return Math.max(1, Math.round(timeLimitSeconds / SECONDS_PER_QUESTION));
}

// Iwo CBT Center: each minute on the clock is 30 real seconds, and questions are shown 5 to a page.
export const IWO_SECONDS_PER_MINUTE = 30;
export const IWO_PAGE_SIZE = 5;
