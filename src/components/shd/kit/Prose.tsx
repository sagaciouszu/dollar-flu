/**
 * Long-form event text. A blank line is a paragraph break, so a transmission
 * can breathe across several paragraphs instead of one wall.
 */
import { RichText } from "./RichText";

export function Prose({ text, className }: { text: string; className?: string }) {
  const paragraphs = text
    .split(/\n\s*\n/)
    .map((part) => part.trim())
    .filter(Boolean);
  return (
    <div className={"flex flex-col gap-2 " + (className ?? "")}>
      {paragraphs.map((paragraph) => (
        <p key={paragraph} className="hud-secondary">
          <RichText text={paragraph} />
        </p>
      ))}
    </div>
  );
}
