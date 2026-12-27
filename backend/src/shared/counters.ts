import { Counter } from "../models/index.js";

export async function nextSequence(key: string): Promise<number> {
  const counter = await Counter.findOneAndUpdate(
    { key },
    { $inc: { seq: 1 } },
    { new: true, upsert: true },
  );
  return counter.seq;
}

export function formatCounter(prefix: string, seq: number, width = 6): string {
  return `${prefix}${String(seq).padStart(width, "0")}`;
}
