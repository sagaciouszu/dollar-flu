import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * The SHD mark set: angular, monoline, single-colour marks drawn on the same
 * 24px grid as the Tabler icons, for the concepts the library has no glyph
 * for. Every mark is decorative by default - the word or number beside it
 * carries the meaning - and a caller that uses one as the only label gives it
 * an accessible name. Stroke is 2, caps and joins are square: the Division's
 * own geometry, not a rounded app icon.
 */
const MARKS = {
  shd: (
    <>
      <path d="M12 2.5 20.5 7.5v9L12 21.5 3.5 16.5v-9Z" />
      <path d="M8.5 12.5 12 9l3.5 3.5" />
      <path d="M9 16.5h6" />
    </>
  ),
  file: (
    <>
      <path d="M5 3h10l4 4v14H5z" />
      <path d="M15 3v4h4" />
      <path d="M8 11h8M8 15h6" />
    </>
  ),
  order: (
    <>
      <path d="M4 8V4h4M16 4h4v4M20 16v4h-4M8 20H4v-4" />
      <path d="M9 12h6M12 9l3 3-3 3" />
    </>
  ),
  return: (
    <>
      <path d="M5 12a7 7 0 1 0 2.1-5" />
      <path d="M5 4v4h4" />
      <circle cx="12" cy="12" r="1.5" />
    </>
  ),
  promise: (
    <>
      <path d="M12 3 20 7.5v9L12 21 4 16.5v-9Z" />
      <path d="M12 8v4l3 2" />
    </>
  ),
  zone: (
    <>
      <path d="M3 8v8M21 8v8" />
      <path d="M3 12h5M16 12h5" />
      <path d="M10 9v6M14 9v6" />
    </>
  ),
  trust: (
    <>
      <path d="M5 4h14v16H5z" />
      <path d="M5 12h14" />
      <path d="M8 8h4M8 16h6" />
    </>
  ),
  strain: (
    <>
      <path d="M4 8l6 4-6 4" />
      <path d="M10 8l6 4-6 4" />
      <path d="M16 8l4 4-4 4" />
    </>
  ),
  beds: (
    <>
      <path d="M4 5v14M4 15h16v4" />
      <path d="M4 12h8a3 3 0 0 1 3 3" />
      <circle cx="7.5" cy="9" r="1.5" />
    </>
  ),
  deaths: (
    <>
      <path d="M12 3 21 12l-9 9-9-9Z" />
      <path d="M8 12h8" />
    </>
  ),
  cash: (
    <>
      <path d="M3 7h18v10H3z" />
      <path d="M7 7v10M17 7v10" />
      <circle cx="12" cy="12" r="2.5" />
    </>
  ),
  vaccine: (
    <>
      <path d="M14 4l6 6M16 6l-9 9-2 5 5-2 9-9" />
      <path d="M9 15l-2-2" />
    </>
  ),
  patch: (
    <>
      <path d="M12 3 21 12l-9 9-9-9Z" />
      <circle cx="12" cy="12" r="2.5" />
    </>
  ),
  watch: (
    <>
      <circle cx="12" cy="12" r="8" />
      <path d="M12 4v2M20 12h-2M12 20v-2M4 12h2" />
      <path d="M12 8v4l3 3" />
    </>
  ),
  wire: (
    <>
      <path d="M3 6h18M3 12h12M3 18h6" />
      <path d="M18 15l3 3-3 3" />
    </>
  ),
  briefing: (
    <>
      <path d="M6 4h12v17H6z" />
      <path d="M9 4V2h6v2" />
      <path d="M9 9h6M9 13h6M9 17h4" />
    </>
  ),
  verdict: (
    <>
      <path d="M4 18 12 6l8 12" />
      <path d="M8 18 12 12l4 6" />
      <path d="M3 21h18" />
    </>
  ),
  archive: (
    <>
      <path d="M3 6h18v4H3zM5 10v10h14V10" />
      <path d="M10 14h4" />
    </>
  ),
} satisfies Record<string, ReactNode>;

export type MarkName = keyof typeof MARKS;

export function SHDMark({
  name,
  size = 16,
  className,
}: {
  name: MarkName;
  size?: number;
  className?: string;
}) {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="square"
      strokeLinejoin="miter"
      data-mark={name}
      className={cn("shrink-0", className)}
    >
      {MARKS[name]}
    </svg>
  );
}
