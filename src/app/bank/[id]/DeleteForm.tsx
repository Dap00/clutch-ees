"use client";

import { deleteQuestion } from "../actions";

export function DeleteForm({ id }: { id: string }) {
  return (
    <form
      action={deleteQuestion}
      onSubmit={(e) => {
        if (!window.confirm("Delete this question? This cannot be undone.")) e.preventDefault();
      }}
    >
      <input type="hidden" name="id" value={id} />
      <button type="submit" className="rounded-lg border border-red-600 px-4 py-2 text-red-700">
        Delete question
      </button>
    </form>
  );
}
