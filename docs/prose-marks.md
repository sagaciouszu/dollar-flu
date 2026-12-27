# Prose marks

Every authored body (event text, document text, branch text) may carry three inline marks. The parser is `src/lib/prose-markup.ts`; the renderer is `RichText`. The base voice of a body is the document's own voice and stays unmarked. A mark is for a change of voice inside it.

| Mark    | Written as   | Means                                                                                                                                          | Reads as          |
| ------- | ------------ | ---------------------------------------------------------------------------------------------------------------------------------------------- | ----------------- |
| thought | `*text*`     | Interior voice: a private aside, a memory, a fear, a judgment the writer keeps to themselves, a narrated inner state.                          | italic, info tint |
| written | `` `text` `` | A fragment of another written artifact quoted inside the body: a sign, a form field, a stamp, a printed warning, a screen readout, a headline. | data (mono) face  |
| strong  | `**text**`   | Emphasis on a word or two that the writer or speaker stresses.                                                                                 | semibold          |

Speech needs no mark: its quotation marks already carry it. Emphasis inside speech is `**strong**` inside the quotes.

---

## Common writing marks

### Speech patterns

Dialogue tags and beats carry character without exposition. Tag placement reveals control: an early tag (`"I'm fine," she said, wiping her hands.`) feels rehearsed; a late tag (`"I'm fine." She wiped her hands.`) feels honest. Beats between clauses (`"I'm fine," she said. "Really.")` create natural hesitation.

**Tag rhythms:**

- **Early tag**: `"It's not working," the nurse said, checking the chart again.`. professional obligation first
- **Late tag**: `"It's not working." The nurse checked the chart again.`. the fact precedes the speaker
- **Beat-split**: `"It's not working." The nurse checked. "The power's out."`. each fragment is a new beat

**Beat verbs** (minimal, physical):

- wiping, checking, tapping, adjusting, pressing, gripping, releasing, turning, opening, closing
- **Never**: sighing, breathing, pausing, thinking (these are interior, not physical)

### Pacing indicators

Periods for terminal pauses, ellipses for trailing thoughts, paragraph breaks for beats. The parser treats periods as sentence boundaries; ellipses and paragraph breaks are stylistic, not structural.

**Periods:**

- `"Status green. Ventilators at 80%. Patients waiting."`. deliberate, clipped, tactical
- `"The count is rising."`. a fact placed on the page
- `"Stop."`. a command or a plea, depending on context

**Ellipses:**

- `"I... I don't know."`. interruption, not trailing
- `"The count..."`. a number that shouldn't be said
- **"..." in dialogue**: trailing off, not hesitation
- **"..." in narration**: a missing piece the reader carries forward

**Paragraph breaks:**

- One sentence per paragraph in high-tension scenes
- Blocks of 2–4 sentences in exposition
- **Never**: single-word paragraphs unless they're a reply

### Environmental description markers

Anchor scenes in concrete detail rather than exposition. Show the room through what the character interacts with, not what the author wants the reader to know.

**Concrete detail rules:**

- **One object per sentence** unless two are interacting
- **Verb the object**: "The clipboard sat on the desk" → "She tapped the clipboard on the desk"
- **Use the object**: "The radio crackled" → "The radio crackled at 09:42"
- **Move through the room**: entrance → desk → door → exit
- **Never**: "The room was cluttered with" (tell, not show)

**Prop continuity**: If a pen is in hand at the start of a paragraph, it must be accounted for at the end. A cup moves from desk to hand to desk. Keys go from pocket to hand to lock to pocket.

### Emotional state indicators

Show through physiology and action, never named directly. The narrator or character feels; the prose shows.

**Physiology patterns:**

- **Temperature**: "Cold fingers" (shock), "Warm cheeks" (embarrassment), "Hot neck" (anger)
- **Grip**: "White knuckles" (fear), "Relaxed fingers" (exhaustion), "Tight fist" (rage)
- **Breath**: "Short inhales" (anxiety), "Long exhale" (resignation), "Held breath" (anticipation)
- **Eyes**: "Focused on the chart" (denial), "Looking past the window" (escape), "Not blinking" (surprise)

**Action patterns:**

- **Check-recheck**: Counting the same thing twice
- **Touch**: Fingertips on a screen, palm on a door, hand on a shoulder
- **Move**: Crossing a room, stepping back, turning away
- **Repetition**: Reading the same line, saying the same phrase, tapping the same key

**Never name the feeling**: "She was afraid" (tell) → "Her fingers found the edge of the desk" (show)

---

## Thematic framing

### The three voice hierarchies

Every sentence exists in three layers that must align:

1. **Register voice** (document's own voice: isac/analyst/human)
2. **Mark voice** (interior/quoted/emphasis)
3. **Narrative distance** (how close the reader is to the character)

**Alignment checks:**

- ISAC + `*thought*` = broken register (ISAC never has interior voice)
- Human + `**strong**` = stress in the moment
- Analyst + `*thought*` = rare, usually a quote
- Human + `*thought*` = expected, diary/log standard

### SHD analyst voice

Clinical detachment with human cost visible in precision. The analyst reports what can be counted, not what cannot be counted.

**Sentence structure:**

- Short clauses for precision: "Ward 4 ventilators at 60%."
- Full sentences for context: "Ward 4 ventilators at 60%, down from 78% yesterday."
- **Never**: "Ward 4 is a mess" (judgment), "The situation is bad" (vague)

**Numbers as anchors:**

- Always attach to a location: "Ventilators at 60% in Ward 4" not "Ventilators at 60%"
- Always attach to a time: "Ward 4 at 09:42" not "Ward 4"
- **Always**: "Ward 4 ventilators at 60% at 09:42"

**Unknown articulation:**

- "Unknown: whether the count is rising"
- "Unknown: the full extent of community spread"
- "Unknown: the origin of the money vector"
- **Not**: "I don't know," "Unclear," "It's uncertain"

### ISAC machine voice

Procedural, no contractions, no first person, status codes only. The machine detects what it's programmed to detect.

**Structure:**

- `STATUS_GREEN: system operational`
- `DETECTION: pattern identified`
- `IDENTIFICATION: patient zero, cough variant`
- `STATUS_RED: threshold crossed`

**Never in ISAC voice:**

- Contractions ("it's", "there's", "we're")
- First person ("I", "we", "my")
- Emotion ("afraid", "grim", "terrible")
- Judgment ("unacceptable", "unfair", "wrong")

### Human document registers

Each format has its own register definition, unreliable narrator patterns, dated markers, and intimacy levels.

**ECHO transcripts**:

- Real-time technical communication, clipped
- Preserves speaker tags, timestamps, signal artifacts
- Formal: "ECHO to SHD dispatch, requesting backup"
- Intimate: "ECHO from nurse, caller says her husband is in ward 3"

**Diaries**:

- Personal, dated, fragmentary
- Writer records what they choose, when they choose
- Early: "Day 3. Still feverish but walking around."
- Middle: "Day 12. The cough is getting worse. I stayed home."
- Late: "Day 34. The building next door is dark. I'm writing this because no one will read it after I'm gone."

**Radio logs**:

- Timestamped entries from radio transmissions
- Formal SHD net: "SHD NET: status report from sector 7"
- Local intimate: "LOCAL REPEATER: this is Miller at the trader's post"

**Memos**:

- Bureaucratic, titled, counted, passive
- Urgency buried in form fields, counts, designations
- Formal: "MEMO: ward bed count, day 14. Total beds: 40."
- With margin note: "[NM: the two empty beds are marked taken. why?]"

---

## Character elucidation

Character reveals through actions, not adjectives. Voice patterns distinguish cast members by sentence rhythm, word choice, and what remains unspoken.

**Voice patterns by role:**

### Field Analyst (Player Character)

- **Rhythm**: Clipped, functional, always moving
- **Words**: "Check", "Report", "Count", "Move", "Observe", "Record", "Verify"
- **Avoids**: "Feel", "Think", "Believe", "Hope", "Wonder", "Worry"
- **Shows**: Counting beds, checking charts, reporting up, verifying counts, cross-referencing logs
- **Unspoken**: The personal cost of the count, the weight of responsibility, the isolation of command

**Example**: "Ward 4 ventilators at 60%. Ward 2 at 45%. Ward 3 at 80%. The board still marks the empty beds taken."

**Mark usage**: `_thought_` only for private calculations: "_One more patient and we're out._"

### Ward Nurse

- **Rhythm**: Task-oriented, interrupted, repeated
- **Words**: "Vitals", "Chart", "Med", "Call", "Check", "Give", "Take", "Watch"
- **Avoids**: "Diagnose", "Treat", "Cure", "Help", "Fix", "Care"
- **Shows**: Checking the same patient twice, moving equipment, calling for help, documenting, rechecking
- **Unspoken**: The patients they've lost, the fear they don't show, the shift they can't leave

**Example**: "Vitals taken. Chart updated. Med given. Call made. Next patient."

**Mark usage**: `_thought_` for private moments: "_He was my friend._" (while charting)

### Commander

- **Rhythm**: Directive, decisive, hierarchical
- **Words**: "Order", "Execute", "Report", "Status", "Confirm", "Deny", "Approve", "Reject"
- **Avoids**: "Perhaps", "Maybe", "Wonder", "Think", "Hope"
- **Shows**: Signing orders, checking maps, radio checks, briefing staff, making the call
- **Unspoken**: The weight of the decision, the lives on the line, the orders they regret

**Example**: "Order: quarantine ward 4. Execute: seal the doors. Report: status at 12:00."

**Mark usage**: `_thought_` rare, usually in margin notes: "_Was this the right call?_"

### Logistics Officer

- **Rhythm**: Systematic, counted, enumerated
- **Words**: "Inventory", "Supply", "Route", "Schedule", "Deliver", "Receive", "Track", "Count"
- **Avoids**: "Fix", "Help", "Care", "Treat", "Heal"
- **Shows**: Counting supplies, routing shipments, tracking delays, filing reports, flagging shortages
- **Unspoken**: The gap between what's needed and what's there, the frustration of bureaucracy

**Example**: "Inventory: 40 ventilators, 120 masks, 30 gowns. Received: 0. Shipped: 12."

**Mark usage**: `_written_` for form fields: `Invent received 0, shipped 12`

### Radio Operator

- **Rhythm**: Clipped, technical, timestamped
- **Words**: "ECHO", "SHD", "NET", "REPEATER", "OVER", "OUT", "COPY", "STANDBY"
- **Avoids**: "Conversation", "Chat", "Talk", "Say", "Tell"
- **Shows**: Reading logs, transmitting reports, logging timestamps, confirming receipt, monitoring the channel
- **Unspoken**: The anxiety of the open channel, the weight of the broadcast, the signal they hope holds

**Example**: `2015-11-28 09:42. WARD NURSE: Yes, we're seeing the pattern. Everyone who comes in with the cough... it's like they can't catch their breath.`

**Mark usage**: `_thought_` for broadcaster's aside, `_written_` for codes read over the air

**Subtext patterns:**

- **Correction**: "The count is rising." → "The count is rising. _Wait._" (realizes error)
- **Attribution shift**: "We need more ventilators." → "SHD needs more ventilators." (passes responsibility)
- **Avoidance**: "The report is ready." → "The report is ready. _I'll file it tomorrow._" (avoids action)
- **Repetition**: "Ventilators at 60%. Ventilators at 60%. Ventilators at 60%." (checking the number is real)
- **Dropping the protocol**: "Copy that." → "Copy." (urgency eroding formality)

**Professional voice enforces**: Protocol, procedure, chain of command
**Personal voice breaks in**: Private thoughts, fragments, physical tells

---


## Horror/thriller rules

### Information asymmetry

Player knowledge = character knowledge exactly. No future knowledge, no off-screen resolutions.

**Planting facts early:**

- A triage nurse noting "running above archived city figure" in week one pays off in week three
- A courier reading "ECHO fragment, funeral home" plants the format for later ECHO documents
- A form field left partially blank becomes a clue when another form fills it in differently

**Checking knowledge appropriateness:**

- Could a person in this scene, with this access, know this?
- A day-120 document describing a day-120 collapse is fine
- A day-120 document describing a day-120 collapse while stamped act 1 is not
- Later-chapter design documents are never appropriate as in-scene knowledge unless diegetic

**Do**: "Nobody has a name for it yet. The lab says viral, the ward says everyone."
**Don't**: "Evidence medium from the 1918 island quarantines and the COVID-19 border studies." (A history this world never had.)

### Dread pacing

Dread builds through implication, absence, and the weight of unseen consequences. The prose does not tell the reader to feel dread. It creates the conditions for it.

**Absence patterns:**

- "The phone on the wall still works. I don't know how long it'll keep working but it works today."
- "Two of them are empty but the board still marks them taken."
- "The bins on Broadway haven't seen a truck in nine days."

**Unseen consequences:**

- "End of log: we're burying the city's rubbish in the city."
- "The judge rules from the bench and stays the line for one of the three."
- "The clerk writes the order by hand and reads it back twice, slow, like she's checking the words still mean something."

**Never:**

- Exclamation marks, "suddenly," "chaos erupted" (prose authorial interference)
- "The situation is serious" (tell the feeling)
- "They're going to get us all killed!" (name the threat)

### Containment themes

Locked doors, timed sequences, system failures that the player cannot override. The mundane becomes terrible when ordinary objects malfunction, protocols fail, or safety systems turn predatory.

**Locked doors:**

- "The door is locked. The key is in the desk. The desk is locked. The key is in the door."
- "Access denied. Requesting override. Override denied."

**Timed sequences:**

- "Ventilator change at 09:00. Next change at 09:30. Next change at 10:00."
- "Shift change in 15 minutes. Shift change in 10 minutes. Shift change in 5 minutes."

**System failures:**

- "The count stopped matching the morgue logs."
- "The daily count has shifted from daily to weekly reporting."
- "Ventilators insufficient by a factor of three."

### The mundane made terrible

Ordinary objects malfunction, protocols fail, or safety systems turn predatory.

**Object failure:**

- "The phone on the wall still works." (But for how long?)
- "The pen runs out of ink halfway through the form."
- "The clipboard is missing the bottom page."

**Protocol failure:**

- "The order is written the way I was taught: families first, then the ones who say they are not sick, then the ones who say nothing at all."
- "The officer at the door asks where the last group goes. I point to the row by the wall. _I start a prayer I do not finish._"

**Safety systems turning predatory:**

- "The ventilation system recirculates the air." (Now it recirculates the virus)
- "The quarantine protocol engages." (Now it traps people inside)
- "The access log records every entry." (Now it tracks every movement)

---

---

## Rules

- Mark the smallest span that carries the change: a phrase, a clause, one sentence. Never a whole body, never a whole paragraph unless it is one thought.
- One mark per span. Nest only when the inner mark is real: `*and then **it happened*`.
- A thought starts at its own boundary (the sentence, or after a colon or dash). Never glue it to a coordinating connector: `and *...*` and `but *...*` split one sentence instead of carrying a whole thought.
- Do not cross a paragraph break. The parser pairs within a string only, and the lint rejects unbalanced markers.
- Do not mark ordinary narration, numbers, severity words, labels, or anything the document's structure already carries.
- Never reword while marking. The text keeps its words, punctuation and order; only markers are added or removed.
- An unpaired marker stays literal on screen, so a stray `*` is a bug, not a style.

---

## Examples

```typescript
// Field analyst observation
*Two of them are empty but the board still marks them taken.*

// ECHO transcript with interior voice
`ECHO-013: 2015-11-28 09:42. WARD NURSE: Yes, we're seeing the pattern. Everyone who comes in with the cough... it's like they can't catch their breath. We've had six in the last hour. Dispatch, are you getting this?`

// ISAC report with quoted artifact
STATUS_AMBER: ventilator count below threshold. Three wards reporting shortfall. `STATUS_GREEN: all clear` still active on ward 2 board.

// Diary entry with multiple marks
Day 12. The cough is getting worse. I stayed home from work today. *I keep thinking about Bill and whether he'll make it.* The empty streets are worse than the sickness.

// Radio log with stress
LOCAL REPEATER: this is Miller at the trader's post. People are leaving the neighborhood. Doors are shut. I've got two weeks of food and I'm not sharing. **OUT**.

// Memo with margin note
MEMO: ward bed count, day 14. Total beds: 40. Occupied: 38. Empty: 2. [NM: the two empty beds are marked taken on the board. why?]

// Speech with internal emphasis
" get us **all** killed! "
```

---

## Mark pairing rules within each register context

| Register   | _thought_              | `written`                   | **strong**                      | Speech           |
| ---------- | ---------------------- | --------------------------- | ------------------------------- | ---------------- |
| ISAC       | ❌ Never               | ❌ Never                    | ❌ Never                        | N/A              |
| Analyst    | ⚠️ Rare (quotes only)  | ✅ Quoted artifacts         | ✅ Rare (directive stress)      | N/A              |
| ECHO       | ✅ Broadcaster's aside | ✅ Codes/warnings           | ✅ Stressed call signs          | ✅ Inside quotes |
| Diary      | ✅ Primary mode        | ✅ Quoted notes             | ✅ Stressed words               | ✅ Inside quotes |
| Radio logs | ⚠️ Broadcaster's aside | ✅ Codes/warnings           | ✅ Stressed call signs          | ✅ Inside quotes |
| Memos      | ⚠️ Margin notes        | ✅ Form fields/designations | ✅ Stressed counts/designations | ✅ Inside quotes |

---

## A final check before commit

### Who is speaking, and do they know what they just said?

Every line must have a voice with appropriate knowledge. An ISAC report must not name a patient by name. ISAC does not do names. An analyst assessment must not state certainty it does not have. the analyst flags the unknown. A human document must not carry analyst prose. the register contract is broken.

**Check**: Does this line match the register's vocabulary, constraints, and knowledge boundaries?

### Could the player know this yet?

Deeper check. Is this fact true? Or has the player observed enough to know this? If the player has not yet seen the pattern, the characters should not state it as fact. If the player has observed the pattern incidentally, the characters may remark on it. but the remark must feel earned, not expository.

**Example**: If the player has seen three deaths with the same cough pattern, a nurse noting "everyone who comes in with the cough... it's like they can't catch their breath" feels earned. If the player has only seen one death, the same note feels like exposition.

### What does the reader feel at the end of the page?

Deeper than "informed" or "entertained." Does the reader feel the weight of the unresolved? The gap between what is known and what is not? The humanity behind the numbers? The reader should close the page with a specific feeling, not a generic one.

**Do**: The reader feels the tightening in the chest as the count rises, the small grief of the empty beds marked taken, the wariness of another "unknown" in the analyst's assessment.
**Don't**: The reader feels "more informed about the plot" or "ready for the next scene." Those are outcomes, not feelings.

### Is any sentence there to look thorough?

Every sentence must do work. If a sentence is only there to make the prose look complete, thorough, or well-sourced, it should be cut. The voice bible rewards economy. the most effective line is the one that cannot be cut without losing something.

**The test**: Delete the sentence. Read the surrounding lines. If nothing changes. the meaning, the feeling, the register, the narrative forward motion. the sentence was there to look thorough and should be removed.

**Do**: Each sentence earns its place by conveying a fact, a feeling, a rhythm, or a mark. If it conveys two of those, all the better.
**Don't**: "The fatalities are rising, and the situation is serious, and we need to be careful, and the SHD is doing its best." This four-sentence block could be cut to one: "Fatalities are rising. SHD is aware.". The second conveys the same facts with less clutter.

### Does it match the file it sits in?

Deeper than "same register." Does the sentence match the file's voice texture, sentence length pattern, word choice rhythm, presence or absence of technical terms? A lyrical sentence in a terse file will be felt as an outsider.

**The test**: Read three sentences before and three after. Does the new sentence match the sentence length pattern? The word frequency? The presence of technical terms? If the file uses short, clipped sentences and the new one is long and flowing, it will be felt as an outsider even if the register is correct.

**Do**: If the file's average sentence length is 8 words, keep the new sentence to a similar length. If the file uses technical terms like "ventilator count" and "fatality rate," keep those terms consistent. If the file's tone is clinical but personal, make sure the new line has both elements.
**Don't**: Import a style from another chapter because you liked it. The unified feel comes from consistency within each file's context.
