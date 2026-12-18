# Prose marks

Every authored body (event text, document text, branch text) may carry three
inline marks. The parser is `src/lib/prose-markup.ts`; the renderer is
`RichText`. The base voice of a body is the document's own voice and stays
unmarked. A mark is for a change of voice inside it.

| Mark    | Written as   | Means                                                                                                                                          | Reads as          |
| ------- | ------------ | ---------------------------------------------------------------------------------------------------------------------------------------------- | ----------------- |
| thought | `*text*`     | Interior voice: a private aside, a memory, a fear, a judgment the writer keeps to themselves, a narrated inner state.                          | italic, info tint |
| written | `` `text` `` | A fragment of another written artifact quoted inside the body: a sign, a form field, a stamp, a printed warning, a screen readout, a headline. | data (mono) face  |
| strong  | `**text**`   | Emphasis on a word or two that the writer or speaker stresses.                                                                                 | semibold          |

Speech needs no mark: its quotation marks already carry it. Emphasis inside
speech is `**strong**` inside the quotes.

## Rules

- Mark the smallest span that carries the change: a phrase, a clause, one
  sentence. Never a whole body, never a whole paragraph unless it is one
  thought.
- One mark per span. Nest only when the inner mark is real: `*and then **it**
  happened*`.
- A thought starts at its own boundary (the sentence, or after a colon or
  dash). Never glue it to a coordinating connector: `and *...*` and
  `but *...*` split one sentence instead of carrying a whole thought.
- Do not cross a paragraph break. The parser pairs within a string only, and
  the lint rejects unbalanced markers.
- Do not mark ordinary narration, numbers, severity words, labels, or
  anything the document's structure already carries.
- Never reword while marking. The text keeps its words, punctuation and
  order; only markers are added or removed.
- An unpaired marker stays literal on screen, so a stray `*` is a bug, not a
  style.

## Examples

```
*Ellen cried into her soup as she read the posted note. It was almost
unbelievably barbaric, and about to get a whole lot worse.*

...concrete walls being set up along the corridors...
`creating a permanent lockdown of the area until a solution is found`

"I can't believe what I'm reading! They're going to get us **all** killed!"
```
