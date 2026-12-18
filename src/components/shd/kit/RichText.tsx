import type { ProseMark } from "@/lib/prose-markup";
import { parseProse } from "@/lib/prose-markup";

const MARK_CLASS: Record<ProseMark, string> = {
  strong: "font-semibold",
  thought: "italic text-info",
  written: "font-data",
};

/**
 * Authored prose with its inline marks applied: a thought reads italic in the
 * tint, a written excerpt in the data face, emphasis in semibold. Plain text
 * renders as bare text, with no wrapper element.
 */
export function RichText({ text }: { text: string }) {
  // A running offset keeps each span's key stable and unique without the index.
  let offset = 0;
  return (
    <>
      {parseProse(text).map((segment) => {
        const key = `${offset}:${segment.marks.join(" ")}`;
        offset += segment.text.length;
        return segment.marks.length === 0 ? (
          segment.text
        ) : (
          <span
            key={key}
            data-mark={segment.marks.join(" ")}
            className={segment.marks.map((mark) => MARK_CLASS[mark]).join(" ")}
          >
            {segment.text}
          </span>
        );
      })}
    </>
  );
}
