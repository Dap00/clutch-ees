const LETTERS = ["A", "B", "C", "D", "E", "F"];

// Sorted list with duplicates removed, e.g. [2, 0, 2] -> [0, 2].
export function normaliseCorrect(indices: number[]): number[] {
  return [...new Set(indices)].sort((a, b) => a - b);
}

// Two-answer questions are only correct when the picks match the correct set exactly.
export function sameAnswers(picked: number[], correct: number[]): boolean {
  const a = normaliseCorrect(picked);
  const b = normaliseCorrect(correct);
  return a.length === b.length && a.every((value, i) => value === b[i]);
}

// "A, C" or "A C" -> [0, 2]. Unknown letters become -1 so callers can reject them.
export function parseLetters(text: string): number[] {
  return text
    .split(/[\s,;|]+/)
    .filter(Boolean)
    .map((letter) => LETTERS.indexOf(letter.toUpperCase()));
}

// Used to spot duplicates: ignores case, extra spaces and option order.
export function questionKey(body: string, options: string[]): string {
  const norm = (s: string) => s.trim().replace(/\s+/g, " ").toLowerCase();
  return `${norm(body)}||${options.map(norm).sort().join("|")}`;
}

export function letterFor(index: number): string {
  return LETTERS[index] ?? "?";
}
