"use client";

import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

export type SubjectRow = {
  subject: string;
  correct: number;
  total: number;
  percent: number;
};

export function SubjectChart({ rows }: { rows: SubjectRow[] }) {
  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={rows} margin={{ top: 8, right: 8, bottom: 8, left: 0 }}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} />
          <XAxis dataKey="subject" tick={{ fontSize: 12 }} />
          <YAxis domain={[0, 100]} unit="%" tick={{ fontSize: 12 }} />
          <Tooltip
            formatter={(value, _name, item) => {
              const row = item?.payload as SubjectRow | undefined;
              return row ? [`${value}% (${row.correct} of ${row.total})`, "Accuracy"] : [`${value}%`, "Accuracy"];
            }}
          />
          <Bar dataKey="percent" fill="#15803d" radius={[4, 4, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
