/**
 * Inline marks in authored prose: *thought* (the narrator's own voice),
 * `written` (an excerpt of something on paper or a screen) and **strong**
 * (emphasis). Speech needs no mark: its quotes are already in the text.
 * Markers pair only within the given string, never across whitespace, and
 * an unpaired marker stays literal, so arithmetic like 5 * 3 survives.
 */
export type ProseMark = "strong" | "thought" | "written";

export interface ProseSegment {
  text: string;
  /** Outermost first: a strong inside a thought is ["thought", "strong"]. */
  marks: ProseMark[];
}

/** Longest token first, so ** wins over *. */
const DELIMS: { token: string; mark: ProseMark }[] = [
  { token: "**", mark: "strong" },
  { token: "*", mark: "thought" },
  { token: "`", mark: "written" },
];

export function parseProse(input: string): ProseSegment[] {
  const out: ProseSegment[] = [];
  parseInto(input, [], out);
  return out;
}

function parseInto(input: string, marks: ProseMark[], out: ProseSegment[]): void {
  let text = "";
  let i = 0;
  const flush = (): void => {
    if (text) {
      out.push({ text, marks });
      text = "";
    }
  };
  while (i < input.length) {
    const delim = DELIMS.find((entry) => input.startsWith(entry.token, i));
    if (delim) {
      const start = i + delim.token.length;
      const opens = start < input.length && !/\s/.test(input[start]);
      const close = opens ? findClose(input, delim.token, start) : -1;
      if (close !== -1) {
        flush();
        parseInto(input.slice(start, close), [...marks, delim.mark], out);
        i = close + delim.token.length;
        continue;
      }
    }
    text += input[i];
    i += 1;
  }
  flush();
}

/** The next closing token with no whitespace before it; a lone * never closes inside **. */
function findClose(input: string, token: string, from: number): number {
  for (let j = from + 1; j < input.length; j += 1) {
    if (token === "*" && input.startsWith("**", j)) {
      j += 1;
      continue;
    }
    if (input.startsWith(token, j) && !/\s/.test(input[j - 1])) return j;
  }
  return -1;
}
