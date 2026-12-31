import type { Experience } from "./content-schemas";

const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

/** "2023-04" -> "Apr 2023". Non-conforming values (placeholders) pass through. */
export function formatMonth(value: string): string {
  const m = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(value);
  return m ? `${MONTHS[Number(m[2]) - 1]} ${m[1]}` : value;
}

export function formatRange(start: string, end?: string): string {
  return `${formatMonth(start)} – ${end ? formatMonth(end) : "Present"}`;
}

/** Newest first: current roles (no end) lead, then by start date descending. */
export function sortExperience(items: Experience): Experience {
  return [...items].sort((a, b) => {
    if (!a.end !== !b.end) return a.end ? 1 : -1;
    return b.start.localeCompare(a.start);
  });
}
