import { normaliseCorrect, parseLetters } from "./grade";

export type ParsedQuestion = {
  subject?: string;
  year?: number | null;
  body: string;
  options: string[];
  correct_indices: number[];
  explanation?: string | null;
};

export type ParseResult = {
  rows: ParsedQuestion[];
  errors: string[];
};

const LETTERS = ["A", "B", "C", "D", "E", "F"];

// Text format: questions separated by a blank line.
//
//   Q: What is 2 + 2?
//   A) 3
//   B) 4
//   C) 5
//   D) 6
//   Answer: B
//   Explanation: 2 + 2 is 4.
export function parseTextBlocks(text: string): ParseResult {
  const rows: ParsedQuestion[] = [];
  const errors: string[] = [];
  const blocks = text
    .replace(/\r\n/g, "\n")
    .split(/\n\s*\n/)
    .map((b) => b.trim())
    .filter(Boolean);

  blocks.forEach((block, i) => {
    const lines = block.split("\n").map((l) => l.trim()).filter(Boolean);
    const bodyLines: string[] = [];
    const options: string[] = [];
    let answers: number[] | null = null;
    let explanation: string | null = null;
    let optionError = false;

    for (const line of lines) {
      const exp = line.match(/^(?:explanation|exp)\s*[:\-]\s*(.*)$/i);
      const ans = line.match(/^(?:answer|ans)\s*[:\-]?\s*([A-F](?:[\s,;|]+[A-F])*)\b/i);
      const opt = line.match(/^([A-F])[\).:]\s*(.+)$/);

      if (exp) {
        explanation = exp[1];
      } else if (ans) {
        answers = parseLetters(ans[1]);
      } else if (opt) {
        if (LETTERS.indexOf(opt[1]) !== options.length) optionError = true;
        options.push(opt[2]);
      } else if (options.length === 0) {
        bodyLines.push(line);
      } else if (answers === null && explanation === null) {
        // Continuation of the last option's text.
        options[options.length - 1] += " " + line;
      }
    }

    const body = bodyLines
      .join(" ")
      .replace(/^(?:q|question)\s*[:.)\-]\s*/i, "")
      .replace(/^\d+[.)]\s*/, "")
      .trim();

    const label = `Question ${i + 1}`;
    if (!body) errors.push(`${label}: no question text found.`);
    else if (optionError) errors.push(`${label}: options must go A, B, C, D in order.`);
    else if (options.length < 2) errors.push(`${label}: needs at least two options.`);
    else if (!answers || answers.some((a) => a < 0 || a >= options.length))
      errors.push(`${label}: missing or invalid "Answer:" line.`);
    else
      rows.push({ body, options, correct_indices: normaliseCorrect(answers), explanation });
  });

  return { rows, errors };
}

// Minimal CSV parser that handles quoted fields and "" escapes.
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inQuotes) {
      if (c === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += c;
      }
    } else if (c === '"') {
      inQuotes = true;
    } else if (c === ",") {
      row.push(field);
      field = "";
    } else if (c === "\n") {
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else if (c !== "\r") {
      field += c;
    }
  }
  if (field.length || row.length) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((r) => r.some((cell) => cell.trim() !== ""));
}

// CSV header: subject,year,question,optionA,optionB,optionC,optionD,answer,explanation
// optionE and optionF are optional. answer is a letter (A-F).
export function parseCsvQuestions(text: string): ParseResult {
  const rows: ParsedQuestion[] = [];
  const errors: string[] = [];
  const [header, ...data] = parseCsv(text);
  if (!header) return { rows, errors: ["The CSV is empty."] };

  const col = (name: string) =>
    header.findIndex((h) => h.trim().toLowerCase() === name);
  const iQuestion = col("question");
  const iAnswer = col("answer");
  const iSubject = col("subject");
  const iYear = col("year");
  const iExplanation = col("explanation");
  const optionCols = LETTERS.map((L) => col(`option${L.toLowerCase()}`));

  if (iQuestion < 0 || iAnswer < 0) {
    return { rows, errors: ['CSV header must include "question" and "answer" columns.'] };
  }

  data.forEach((cells, i) => {
    const label = `Row ${i + 2}`;
    const body = (cells[iQuestion] ?? "").trim();
    const options = optionCols
      .map((c) => (c >= 0 ? (cells[c] ?? "").trim() : ""))
      .filter((o) => o !== "");
    const answers = parseLetters((cells[iAnswer] ?? "").trim());
    const yearValue = iYear >= 0 ? Number((cells[iYear] ?? "").trim()) : NaN;

    if (!body) errors.push(`${label}: question is empty.`);
    else if (options.length < 2) errors.push(`${label}: needs at least two options.`);
    else if (answers.length === 0 || answers.some((a) => a < 0 || a >= options.length))
      errors.push(`${label}: answer must be letters that match an option, such as B or A C.`);
    else
      rows.push({
        subject: iSubject >= 0 ? (cells[iSubject] ?? "").trim() || undefined : undefined,
        year: Number.isNaN(yearValue) ? null : yearValue,
        body,
        options,
        correct_indices: normaliseCorrect(answers),
        explanation: iExplanation >= 0 ? (cells[iExplanation] ?? "").trim() || null : null,
      });
  });

  return { rows, errors };
}

// JSON format: an array of { body, options, correct_index, subject?, year?, explanation? }
export function parseJsonQuestions(text: string): ParseResult {
  const rows: ParsedQuestion[] = [];
  const errors: string[] = [];
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return { rows, errors: ["That is not valid JSON."] };
  }
  if (!Array.isArray(parsed)) return { rows, errors: ["JSON must be an array of questions."] };

  parsed.forEach((item, i) => {
    const label = `Item ${i + 1}`;
    const q = item as Record<string, unknown>;
    const body = typeof q.body === "string" ? q.body.trim() : "";
    const options = Array.isArray(q.options) ? q.options.map(String) : [];
    // Accepts "correct_indices": [0, 2] for two-answer questions, or "correct_index": 1 for one.
    const correct: number[] = Array.isArray(q.correct_indices)
      ? q.correct_indices.map(Number)
      : typeof q.correct_index === "number"
        ? [q.correct_index]
        : [];

    if (!body) errors.push(`${label}: body is empty.`);
    else if (options.length < 2) errors.push(`${label}: needs at least two options.`);
    else if (correct.length === 0 || correct.some((c) => !Number.isInteger(c) || c < 0 || c >= options.length))
      errors.push(`${label}: correct_index or correct_indices is missing or out of range.`);
    else
      rows.push({
        subject: typeof q.subject === "string" ? q.subject : undefined,
        year: typeof q.year === "number" ? q.year : null,
        body,
        options,
        correct_indices: normaliseCorrect(correct),
        explanation: typeof q.explanation === "string" ? q.explanation : null,
      });
  });

  return { rows, errors };
}

export function parseQuestions(format: string, text: string): ParseResult {
  if (format === "csv") return parseCsvQuestions(text);
  if (format === "json") return parseJsonQuestions(text);
  return parseTextBlocks(text);
}
