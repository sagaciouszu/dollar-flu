import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * The SHD mark set: angular, monoline, single-colour marks drawn on the same
 * 24px grid as the Tabler icons, for the concepts the library has no glyph
 * for. Every mark is decorative by default - the word or number beside it
 * carries the meaning - and a caller that uses one as the only label gives it
 * an accessible name. Stroke is 2, caps and joins are square: the Division's
 * own geometry, not a rounded app icon.
 *
 * The set starts with the marks the wire needs; the design worktree keeps the
 * full 18-mark language and its marks are added here as their concepts land.
 */
const MARKS = {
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
  promise: (
    <>
      <path d="M12 3 20 7.5v9L12 21 4 16.5v-9Z" />
      <path d="M12 8v4l3 2" />
    </>
  ),
  return: (
    <>
      <path d="M5 12a7 7 0 1 0 2.1-5" />
      <path d="M5 4v4h4" />
      <circle cx="12" cy="12" r="1.5" />
    </>
  ),
  wire: (
    <>
      <path d="M3 6h18M3 12h12M3 18h6" />
      <path d="M18 15l3 3-3 3" />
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
