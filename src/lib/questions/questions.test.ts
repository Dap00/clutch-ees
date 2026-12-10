import { describe, expect, it } from "vitest";
import { letterFor, normaliseCorrect, parseLetters, questionKey, sameAnswers } from "./grade";
import {
  parseCsv,
  parseCsvQuestions,
  parseJsonQuestions,
  parseQuestions,
  parseTextBlocks,
} from "./parse";

describe("grading helpers", () => {
  it("sorts and removes duplicate correct answers", () => {
    expect(normaliseCorrect([2, 0, 2])).toEqual([0, 2]);
  });

  it("only accepts two-answer questions when the picks match exactly", () => {
    expect(sameAnswers([2, 0], [0, 2])).toBe(true);
    expect(sameAnswers([0], [0, 2])).toBe(false);
    expect(sameAnswers([0, 1], [0, 2])).toBe(false);
  });

  it("turns letters into option positions", () => {
    expect(parseLetters("A, c")).toEqual([0, 2]);
    expect(parseLetters("A B")).toEqual([0, 1]);
    expect(parseLetters("Z")).toEqual([-1]);
  });

  it("treats the same question with different spacing, case and option order as a duplicate", () => {
    expect(questionKey("What  is 2?", ["B", "A"])).toBe(questionKey(" what is 2? ", ["a", "b"]));
  });

  it("names letters, with ? for positions that do not exist", () => {
    expect(letterFor(0)).toBe("A");
    expect(letterFor(9)).toBe("?");
  });
});

describe("text format", () => {
  const single = [
    "Q: What is 2 + 2?",
    "A) 3",
    "B) 4",
    "C) 5",
    "D) 6",
    "Answer: B",
    "Explanation: 2 + 2 is 4.",
  ].join("\n");

  it("reads a single question with its explanation", () => {
    const { rows, errors } = parseTextBlocks(single);
    expect(errors).toEqual([]);
    expect(rows).toEqual([
      {
        body: "What is 2 + 2?",
        options: ["3", "4", "5", "6"],
        correct_indices: [1],
        explanation: "2 + 2 is 4.",
      },
    ]);
  });

  it("reads two-answer questions", () => {
    const text = single.replace("Answer: B", "Answer: C, A");
    expect(parseTextBlocks(text).rows[0].correct_indices).toEqual([0, 2]);
  });

  it("splits questions on blank lines and accepts Windows line endings", () => {
    const text = `${single}\r\n\r\n${single.replace("Q: What is 2 + 2?", "Q: What is 3 + 3?")}`;
    const { rows, errors } = parseTextBlocks(text);
    expect(errors).toEqual([]);
    expect(rows.map((r) => r.body)).toEqual(["What is 2 + 2?", "What is 3 + 3?"]);
  });

  it("joins an option that continues on the next line", () => {
    const text = "Q: Pick one\nA) hello\nworld\nB) other\nAnswer: A";
    expect(parseTextBlocks(text).rows[0].options).toEqual(["hello world", "other"]);
  });

  it("strips a leading question number", () => {
    const text = "1. What is 2 + 2?\nA) 4\nB) 5\nAnswer: A";
    expect(parseTextBlocks(text).rows[0].body).toBe("What is 2 + 2?");
  });

  it("reports options that are out of order", () => {
    const text = "Q: Bad order\nA) x\nC) y\nAnswer: A";
    expect(parseTextBlocks(text).errors).toEqual(["Question 1: options must go A, B, C, D in order."]);
  });

  it("reports a missing answer line", () => {
    const text = "Q: No answer\nA) x\nB) y";
    expect(parseTextBlocks(text).errors).toEqual(['Question 1: missing or invalid "Answer:" line.']);
  });
});

describe("CSV format", () => {
  const header = "subject,year,question,optionA,optionB,answer,explanation";

  it("reads quoted fields with commas", () => {
    const text = `${header}\nBiology,2024,"What is 1+1, really?",1,2,B,"Two, obviously"`;
    const { rows, errors } = parseCsvQuestions(text);
    expect(errors).toEqual([]);
    expect(rows).toEqual([
      {
        subject: "Biology",
        year: 2024,
        body: "What is 1+1, really?",
        options: ["1", "2"],
        correct_indices: [1],
        explanation: "Two, obviously",
      },
    ]);
  });

  it("handles escaped quotes inside a field", () => {
    expect(parseCsv('a,"b ""c""",d')).toEqual([["a", 'b "c"', "d"]]);
  });

  it("needs question and answer columns", () => {
    expect(parseCsvQuestions("subject,year\nBio,2024").errors).toEqual([
      'CSV header must include "question" and "answer" columns.',
    ]);
  });

  it("reports rows with answers that do not match an option", () => {
    const text = `${header}\nBio,2024,"Q?",1,2,Z,`;
    expect(parseCsvQuestions(text).errors[0]).toContain("Row 2");
  });
});

describe("JSON format", () => {
  it("reads a single answer with correct_index", () => {
    const text = '[{"body":"Q?","options":["a","b"],"correct_index":1}]';
    expect(parseJsonQuestions(text).rows[0].correct_indices).toEqual([1]);
  });

  it("reads two answers with correct_indices", () => {
    const text = '[{"body":"Q?","options":["a","b"],"correct_indices":[0,1]}]';
    expect(parseJsonQuestions(text).rows[0].correct_indices).toEqual([0, 1]);
  });

  it("rejects invalid JSON", () => {
    expect(parseJsonQuestions("not json")).toEqual({ rows: [], errors: ["That is not valid JSON."] });
  });

  it("reports an answer index that is out of range", () => {
    const text = '[{"body":"Q?","options":["a","b"],"correct_index":5}]';
    expect(parseJsonQuestions(text).errors[0]).toContain("out of range");
  });
});

describe("parseQuestions", () => {
  it("picks the parser from the format name, and uses text by default", () => {
    expect(parseQuestions("json", '[{"body":"Q?","options":["a","b"],"correct_index":0}]').rows).toHaveLength(1);
    expect(parseQuestions("text", "Q: Hi?\nA) a\nB) b\nAnswer: A").rows).toHaveLength(1);
    expect(parseQuestions("unknown", "Q: Hi?\nA) a\nB) b\nAnswer: A").rows).toHaveLength(1);
  });
});
