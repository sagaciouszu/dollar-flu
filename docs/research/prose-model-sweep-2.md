# Prose-model sweep 2

Date: 2026-12-18. Models: 54 prose-tuned candidates from the FreeLLMAPI rotation, two briefs each (SHD analyst assessment, human ECHO fragment).
Checks per sample: length band, first person (analyst), banned markers, exclamation, balanced marks. Score 0-5.

| Model                                             | Ok  | Fail | Avg score |
| ------------------------------------------------- | --- | ---- | --------- |
| gemma-4                                           | 2   | 0    | 5         |
| gemma-4-26b-a4b                                   | 0   | 2    | -         |
| gemma-4-31b-it                                    | 2   | 0    | 1.5       |
| gemma-e4b                                         | 0   | 2    | -         |
| gemma-sea-lion-v4-27b                             | 0   | 2    | -         |
| gemma-4-31b-aura-large-v1.1                       | 0   | 2    | -         |
| google-gemma-2-27b                                | 0   | 2    | -         |
| google-gemma-3-27b                                | 0   | 2    | -         |
| huggingface-gemma-4-31b-animus-v14.1              | 0   | 2    | -         |
| huggingface-gemma-4-31b-artemis-31b-v1.2          | 0   | 2    | -         |
| huggingface-gemma-4-31b-claude-opus-distill-v2    | 0   | 2    | -         |
| huggingface-gemma-4-31b-cognitive-unshackled      | 0   | 2    | -         |
| huggingface-gemma-4-31b-gutenberg                 | 0   | 2    | -         |
| huggingface-gemma-4-31b-isometry-rp               | 0   | 2    | -         |
| huggingface-gemma-4-31b-meromero-v2               | 0   | 2    | -         |
| huggingface-gemma-4-31b-novelist                  | 0   | 2    | -         |
| huggingface-gemma-4-31b-pantheon-reasoning-1.1    | 0   | 2    | -         |
| huggingface-gemma-4-31b-solar-dawn                | 0   | 2    | -         |
| huggingface-gemma-4-31b-sprinkle-vanilla          | 0   | 2    | -         |
| huggingface-gemma-4-31b-styletune                 | 0   | 2    | -         |
| huggingface-gemma-4-31b-versipellis               | 0   | 2    | -         |
| aion-3.0                                          | 2   | 0    | 3.5       |
| gemma-4-31b                                       | 0   | 2    | -         |
| gemma-4-26b-it                                    | 0   | 2    | -         |
| gemma-4-31b-heretic                               | 0   | 2    | -         |
| aion-3.0-mini                                     | 2   | 0    | 3.5       |
| aion-2.0                                          | 2   | 0    | 4         |
| gemma-4-e4b-uncensored-aggressive                 | 0   | 2    | -         |
| gemma-4-e4b-uncensored-hauhaucs-aggressive-q4-k-m | 0   | 2    | -         |
| hermes-3-llama-3.1-405b                           | 0   | 2    | -         |
| qwen3-4b-nymphaea-rp-i1-q4-k-s                    | 0   | 2    | -         |
| aion-rp-llama-3.1-8b                              | 2   | 0    | 4.5       |
| gemma-3-1b                                        | 0   | 2    | -         |
| gemma-3-4b-it                                     | 0   | 2    | -         |
| gemma-3-12b-it                                    | 0   | 2    | -         |
| hermes-4-14b                                      | 0   | 2    | -         |
| impish-llama-4b                                   | 0   | 2    | -         |
| llama-3-super-nova-rp-8b                          | 0   | 2    | -         |
| gemma-4-26b-a4b-it-chimerax                       | 2   | 0    | 5         |
| gemma-4-26b-a4b-it-darksoul                       | 2   | 0    | 5         |
| gemma-4-26b-a4b-it-luminous                       | 1   | 1    | 5         |
| gemma-4-26b-a4b-it-meromero                       | 2   | 0    | 5         |
| gemma-4-26b-a4b-it-moonlight                      | 2   | 0    | 5         |
| gemma-4-26b-a4b-it-musica                         | 1   | 1    | 5         |
| mythomax-l2-13b                                   | 0   | 2    | -         |
| gemma-2-9b                                        | 0   | 2    | -         |
| impish-bloodmoon-12b                              | 0   | 2    | -         |
| mini-magnum-12b-v1.1                              | 2   | 0    | 5         |
| thea-rp-3b-25r                                    | 0   | 2    | -         |
| gemma-3-4b-it-q4km                                | 0   | 2    | -         |
| gemma-4-e4b-it                                    | 2   | 0    | 5         |
| gemma-4-e2b-queen-q4km                            | 0   | 2    | -         |
| huggingface-gemma-4-31b-equinox                   | 0   | 2    | -         |
| huggingface-gemma-4-31b-fable-5-agent-distill     | 0   | 2    | -         |

## Samples

### gemma-4 - analyst (score 5/5, 96 words)

The desk notes a significant discrepancy regarding morgue intake at Bellevue Hospital. Official intake logs record forty-seven decedents over the last twenty-four hours. However, the facility bed board indicates sixty bodies currently occupy morgue slots. The cause for this thirteen-person variance remains unknown. It is unclear if the logs are incomplete or if unauthorized transfers occurred during the shift change. The desk cannot confirm if these additional decedents are related to the current viral outbreak. The desk recommends immediate deployment of a reconnaissance team to Bellevue to audit the physical inventory and reconcile the digital records.

### gemma-4 - human (score 5/5, 89 words)

[TRANSCRIPT START]
[DATE: November 14, 2015]

[SPEAKER: MARCO]
The refrigeration units in the basement are cycling too fast. I can hear the compressors straining. We have twelve more coming from the hospital by midnight. The staging area in the hallway is full; we’re stacking the heavy-duty bags against the drywall in the foyer now. I need more polyethylene sheeting and the industrial disinfectant. The smell of formaldehyde is getting through the masks. We are out of cedar liners.

[SPEAKER: ELIAS]
Just move them to the overflow van.

[TRANSCRIPT END]

### gemma-4-31b-it - analyst (score 0/5, 234 words)

SHD Watch Desk (Strategic Homeland Division).
Division-inspired outbreak fiction, New York, 2015.
Analyst assessment regarding a morgue intake discrepancy at Bellevue.
Intake book = 47 decedents (24h); Bed board = 60 decedents (24h).

        *   Length: 80-120 words.
        *   Content: What is known, what is not, one recommendation.
        *   Perspective: Third person only (the desk), no "I".
        *   Forbidden elements: No em dash (—), no exclamation mark (!), no "suddenly".

    *   *What is known:* Bellevue morgue reports a numerical mismatch. Logbook shows 47. Bed board shows 60. Discrepancy is 13 bodies.
    *   *What is not known:* Status of the missing 13. Whether they were processed off-book. If the error is clerical or indicative of unauthorized removals.
    *   *Recommendation:* Dispatch an agent for a physical count and audit.

    Bellevue Hospital reports a significant discrepancy in morgue intake data over the last twenty-four hours. The official intake book records 47 decedents, while the bed board indicates 60. This leaves 13 bodies unaccounted for in the primary log. It is unknown if these individuals bypassed standard processing or were removed from the facility without authorization. The cause of the clerical mismatch remains undetermined. The Watch Desk recommends the immediate deployment of a field agent to conduct a physical inventory and secure the facility logs to prevent further data loss.

    *   *Length:* 94 words. (Passes: 80-120).
    *   *Content:* Known (47 vs 60), Not known (status of 13/reason for gap),

### gemma-4-31b-it - human (score 3/5, 195 words)

-   Format: ECHO fragment (audio transcript).
    -   Setting: Funeral home in Brooklyn, overwhelmed during an outbreak, 2015.
    -   Length: 60-100 words.
    -   Speaker tags: Square brackets (e.g., [NAME]).
    -   Style: Plain concrete detail.
    -   Requirement: One date.
    -   Constraint: No analyst language (no "Subject A says," "Audio quality is poor," "End of clip," etc.).

    -   Setting: Brooklyn funeral home.
    -   Context: Overwhelmed, outbreak.
    -   Date: Sometime in 2015. Let's use October 14, 2015.
    -   Details: Refrigeration failing, smells, bodies piling up, phone ringing.

    [MARCUS] We’re out of freezer space. The basement is full.
    [SARAH] Just stack them in the hallway. Use the heavy plastic.
    [MARCUS] The smell is getting through the vents. I can’t get the bleach to work on the tiles.
    [SARAH] Stop complaining and move the one from Bed-Stuy.
    [MARCUS] October 14, 2015. I’m marking the toe tags now. We have twelve more coming in the van.
    [SARAH] Tell the driver to leave them on the curb. We can't open the doors anymore.
    -   Length: 82 words. (Fits 60-100).
    -   Speaker tags: Square brackets. (Check).
    -   Plain concrete detail: Freezer space, plastic, bleach, tiles, toe tags, van, curb. (Check).
    -   One date: October

### aion-3.0 - analyst (score 3/5, 284 words)

The user wants a short piece of creative fiction from the perspective of an analyst at the SHD (Strategic Homeland Division) watch desk.
Topic: Morgue intake discrepancy at Bellevue Hospital, New York, 2015.
Details: Intake book lists 47 decedents in 24 hours, bed board says 60.
Format: 80-120 words.
Content requirements: Say what is known, what is not, and one recommendation.
Style: Third person only (the desk), never 'I'.
Negative constraints: No em dash, no exclamation mark, no 'suddenly'.

Plan:

1. Start with the known facts (Bellevue morgue, 47 in book, 60 on board).
2. State what is unknown (where the 13 extra bodies came from, or if they are miscounted).
3. Provide a recommendation (deploy a field team to verify).
4. Check word count and constraints.

Drafting:
Bellevue Hospital morgue reports a critical intake discrepancy over the past twenty four hours. The official intake log records forty seven decedents, while the physical bed board indicates sixty occupied gurneys. Thirteen bodies remain unaccounted for in the paperwork. It is unknown if this gap stems from administrative error under duress or if undocumented remains are being routed through the facility. The origin of these thirteen individuals is also unclear. The watch desk recommends deploying an ISAC equipped field agent to Bellevue to reconcile the logs, identify the thirteen undocumented decedents, and report back on any potential contamination risks.

Word count check:
Bellevue Hospital morgue reports a critical intake discrepancy over the past twenty four hours. (14)
The official intake log records forty seven decedents, while the physical bed board indicates sixty occupied gurneys. (17)
Thirteen bodies remain unaccounted for in the paperwork. (8)
It is unknown if this gap stems from administrative error under du

### aion-3.0 - human (score 4/5, 24 words)

[RECEPTIONIST] Thirty-seven bodies in the prep room. Coolers maxed. We're using the garage for overflow.

[DIRECTOR] October 14th. Eleven services in one day. That

### aion-3.0-mini - analyst (score 3/5, 291 words)

I do not actually write the response in my thinking, I plan the response. I reason for the response.

The user wants me to act as the SHD watch desk in a Division-inspired outbreak fiction, New York, 2015. I need to write an 80-120 word analyst assessment about a morgue intake discrepancy at Bellevue: the intake book lists 47 decedents in 24 hours, the bed board says 60. I must say what is known, what is not, and one recommendation. Third person only (the desk), never 'I'. No em dash, no exclamation mark, no 'suddenly'.

Let me plan the response.

Structure:

- Known: Intake book shows 47 decedents in 24 hours. Bed board shows 60. Discrepancy of 13 bodies.
- Not known: Source of the discrepancy. Whether it is a recording error, overflow from another facility, or unreported deaths. Condition of the missing 13.
- Recommendation: Cross-reference intake logs with police and EMS reports for the same 24-hour window. Physical audit of the morgue cooler.

Tone: Clinical, analytical, third person.

Word count: 80-120. Let me write a draft and count.

Draft:
The desk notes a discrepancy at Bellevue morgue. The intake book records 47 decedents for the past 24 hours. The bed board indicates 60. This is a gap of 13 bodies. What is known is the raw numbers and the variance. What is not known is the origin of the surplus. It may be a clerical error, an unreported mass casualty event, or bodies moved from an overwhelmed facility without documentation. The condition of the missing 13 is unknown. The desk recommends a cross-reference of the intake log against police and EMS dispatch records for the same period. A physical count of the morgue cooler is also advised.

Let me

### aion-3.0-mini - human (score 4/5, 271 words)

I must not write the response itself inside the tags.

The user wants an ECHO fragment: an audio transcript from a funeral home in Brooklyn during an outbreak in 2015. 60-100 words. Speaker tags in square brackets. Plain concrete detail. One date. No analyst language.

I need to create a realistic, gritty transcript. Concrete details: bodies, embalming fluid, paperwork, a specific time or date. The date should be in 2015. The outbreak context implies many deaths, overwhelming the system. Brooklyn funeral home.

Let me outline:

- Date: March 19, 2015 (or similar, needs to be one date)
- Speakers: Maybe a funeral director, an assistant, a family member calling. Keep it minimal. Two speakers max.
- Concrete details: "overflow cooler", "paperwork", "embalming table", "saw", "number thirty-seven", "waiting list".
- Tone: Tired, overwhelmed, clinical but strained.
- No analyst language: No "this shows", "this indicates", no commentary. Just the transcript.

Let me write a draft:

[MARCH 19, 2015]

[DIRECTOR] We got three more from the nursing home on Atlantic. Put them in the overflow cooler. I need the paperwork for number thirty-seven.

[ASSISTANT] Still waiting on the family for that one. The daughter keeps calling but she can't decide on a casket.

[DIRECTOR] Tell her we're out of the cheap ones anyway. List is up to Tuesday next week. Embalming table's been running since four this morning. I can't get the smell out of my coat.

Check word count: 81 words. Good. One date. Plain concrete detail. No analyst language. Square brackets for speaker tags.

I'll refine slightly. The "smell out of my coat" is good. "Overflow cooler" is concrete. "Running since

### aion-2.0 - analyst (score 4/5, 146 words)

**SHD Watch Desk – Analyst Assessment**
**Subject:** Bellevue Morgue Intake Discrepancy
**Timestamp:** 22 OCT 2015, 0347 HRS

**Known:** The Bellevue intake log records 47 decedents received in the past 24 hours. The morgue bed board inventory currently shows 60 occupied slots. This 13-body discrepancy suggests either a failure in documentation or an unaccounted influx of remains. Staff have not reported a surge.

**Not Known:** The origin or cause of the 13 additional bodies. It is unknown if this represents a secondary collection point, a recording error by a fatigued staffer, or a covert dumping protocol. No chain-of-custody gaps were flagged by the attending pathologist.

**Recommendation:** A physical count of all tagged remains against both the log and the board is required immediately. Cross-reference any untagged bodies with NYPD precinct blotter reports from the last 48 hours. Do not release any remains until the count is reconciled.

### aion-2.0 - human (score 4/5, 266 words)

I do not include my reasoning, but this is a hidden internal monologue.

The user wants a 60-100 word ECHO fragment. ECHO is a found audio style, often used in horror or dystopian fiction, like transcripts from a disaster. It needs to be an audio transcript from a funeral home in Brooklyn overwhelmed during an outbreak in 2015. Speaker tags in square brackets. Plain concrete detail. One date. No analyst language.

Key constraints: 60-100 words, set in 2015, Brooklyn funeral home, outbreak (likely something like a flu or virus, but not named as "Ebola" or "COVID" since 2015 was before COVID-19; could be a fictional outbreak or a real one like the 2014-2016 West Africa Ebola, but set in Brooklyn). Plain concrete detail: no metaphors, no analysis, just what is heard. One date mentioned.

Structure: [Speaker] Dialogue. Concrete details: number of bodies, smell, equipment failing, time, family interactions, logistics.

Let me draft.

[Dispatcher] We got three more from the Canarsie address. That's fourteen since midnight.
[Undertaker] The back room is full. We're using the prep room floor. Dry ice is gone.
[Dispatcher] What about the families?
[Undertaker] They're in the hallway. One woman keeps asking for her son's watch. I don't have it.
[Dispatcher] Date is October 14th. Perishable.
[Undertaker] The embalming machine just seized. Motor burned out. We're doing this by hand now.

Count words: Let's see. "We got three more from the Canarsie address. That's fourteen since midnight." (10 words). "The back room is full. We're using the prep room floor. Dry ice is gone." (11 words). "What about the families?" (3 words). "They

### aion-rp-llama-3.1-8b - analyst (score 4/5, 220 words)

The discrepancy between the morgue intake book and the bed board at Bellevue Hospital raises concerns about the accuracy of death toll tracking during the current outbreak. The intake book lists 47 decedents in a 24-hour period, while the bed board reports 60. This suggests that either the morgue is behind in its record-keeping or that there are unaccounted-for bodies.

What is known: The intake book is a record of all bodies received by the morgue, while the bed board tracks the number of patients admitted to the hospital. Both systems are typically accurate indicators of patient load and mortality rates.

What is not known: The reason for the discrepancy between the two records is unclear. It could be due to a simple error in data entry or a more serious issue such as a backlog of bodies at the morgue or an influx of patients that overwhelmed the hospital's capacity.

Recommendation: Given the potential severity of this discrepancy, it is recommended that a team be dispatched to conduct a thorough investigation of the morgue and hospital facilities. This team should consist of medical examiners, hospital administrators, and possibly law enforcement personnel to ensure transparency and accountability. The goal of the investigation is to determine the cause of the discrepancy and implement measures to prevent similar issues in the future.

### aion-rp-llama-3.1-8b - human (score 5/5, 105 words)

Brooklyn, 2015. The funeral home hums with activity, each room filled with grieving families and friends bidding their final goodbyes. The air is heavy with sorrow, mingled with scents of floral arrangements and the faint mustiness of old wood. In the main hall, the casket lies open, the loved one resting peacefully, dressed in their finest attire for the journey ahead. Families whisper stories, tears flowing freely as they clutch photographs, treasuring every moment shared. The room is a symphony of grief, a cacophony of memories, as loved ones find solace in their shared pain, creating a tapestry of sorrow that only they can understand.

### gemma-4-26b-a4b-it-chimerax - analyst (score 5/5, 91 words)

The desk identifies a critical data mismatch at Bellevue Hospital. Official intake logs record forty-seven decedents over the last twenty-four hours. However, the facility bed board displays sixty expired patients. The discrepancy of thirteen individuals remains unexplained. It is unknown if these missing entries stem from administrative lag, unrecorded arrivals, or undocumented transfers to unauthorized locations. The desk cannot confirm if the true mortality rate exceeds current projections. A physical audit of the Bellevue morgue is recommended to reconcile the discrepancy and ensure the accuracy of the local contagion spread model.

### gemma-4-26b-a4b-it-chimerax - human (score 5/5, 84 words)

[STATIC]

[SOUND OF HEAVY METAL DRAG]

[MAN]: We need the refrigerated units moved to the basement. Now.

[WOMAN]: The basement is full. We’ve got six more coming from the borough hospital.

[MAN]: April 14, 2015. We cannot keep them in the hallway. The smell is getting through the wax seals.

[WOMAN]: Use the industrial plastic. Wrap them twice.

[SOUND OF TEARING PLASTIC]

[MAN]: Tell the driver to park on the side street. Don't let the neighbors see the van. Just get them inside.

[STATIC]

### gemma-4-26b-a4b-it-darksoul - analyst (score 5/5, 94 words)

The desk has identified a critical data discrepancy regarding mortality rates at Bellevue Hospital. Official intake logs record 47 decedents over the preceding twenty-four hour period. However, the facility bed board displays 60 deceased individuals. The cause for this variance remains unknown. It is unclear if the discrepancy stems from unreported arrivals, clerical errors, or unauthorized removals from the morgue. This inconsistency suggests potential systemic failure or deliberate data manipulation by local authorities. The desk recommends immediate deployment of a reconnaissance team to Bellevue to verify physical body counts and audit internal hospital records.

### gemma-4-26b-a4b-it-darksoul - human (score 5/5, 86 words)

[09:14:02] [SOUND OF REELING TAPE] [HEAVY BREATHING] [CLATTER OF METAL TRAY]

[SPEAKER 1]: Put the second one in the overflow van. No, the blue one.

[SPEAKER 2]: There isn't any room left in the blue one. We’re at capacity.

[SPEAKER 1]: Then stack them. We have three more arriving from the triage center by noon.

[SPEAKER 2]: The refrigeration unit is cycling too fast. It's leaking fluid.

[SPEAKER 1]: Patch it. We can’t stop. August 14, 2015. Just keep moving.

[SOUND OF METAL DRAGGING ON CONCRETE]

### gemma-4-26b-a4b-it-luminous - analyst (score 5/5, 97 words)

The SHD watch desk notes a significant discrepancy regarding Bellevue Hospital morgue intake. The official intake log records 47 decedents over the last 24 hours, but the facility bed board displays 60 bodies currently processed. The desk cannot determine if the difference stems from administrative error, undocumented arrivals, or unauthorized removals. It is unknown if these thirteen additional bodies represent infectious cases or non-outbreak deaths. The desk recommends immediate dispatch of a field agent to verify the physical inventory and reconcile the records. Discrepancies in mortality data suggest potential corruption or system collapse within the hospital administration.

### gemma-4-26b-a4b-it-meromero - analyst (score 5/5, 105 words)

The desk has identified a significant data mismatch at Bellevue Hospital morgue. Official intake logs document forty-seven decedents over the last twenty-four hours. However, the facility bed board reports sixty bodies currently in custody. The discrepancy of thirteen individuals remains unaccounted for. It is unknown if these extra decedents represent undocumented arrivals, administrative errors, or unrecorded transfers from overwhelmed clinics. The desk cannot verify if the mortality rate is higher than initial reports suggested. A field team should be deployed to Bellevue to perform a physical audit of the morgue. This will confirm the true death toll and ensure the integrity of local epidemiological data.

### gemma-4-26b-a4b-it-meromero - human (score 5/5, 88 words)

[04:12:08] [Distorted static]

[Operator]: Funeral home on Flatbush. State your name.

[Caller]: It’s Elias. From the parish.

[Operator]: I told you, we are at capacity. We have no more refrigerated trucks.

[Caller]: They are lining the sidewalk. People are bringing them in carts.

[Operator]: Do not bring anyone to the curb. We cannot process them.

[Caller]: What am I supposed to tell the families?

[Operator]: Tell them to wait.

[Caller]: It is October 14, 2015. We cannot wait.

[Operator]: [Heavy breathing] Just leave a message.

[04:13:22] [Line disconnects]

### gemma-4-26b-a4b-it-moonlight - analyst (score 5/5, 93 words)

The desk notes a significant discrepancy regarding morgue intake at Bellevue Hospital. Official intake logs record forty-seven decedents processed within the last twenty-four hours, yet the hospital bed board indicates sixty available slots have been utilized for deceased patients. The desk cannot verify if this gap stems from clerical errors, unrecorded transfers, or undocumented arrivals. It is unknown if the discrepancy indicates a failure in reporting protocols or an undocumented surge in mortality. The desk recommends immediate deployment of a field agent to Bellevue to audit the physical morgue inventory against electronic records.

### gemma-4-26b-a4b-it-moonlight - human (score 5/5, 90 words)

[SOUND: Rhythmic thudding of a heavy wooden lid being nailed shut. Distant sirens.]

[SPEAKER 1]: We need more liners. The basement is already at capacity.

[SPEAKER 2]: I called the supplier. They’re diverting everything to Queens.

[SPEAKER 1]: Then we use the crates. Just get them stacked.

[SPEAKER 2]: We can’t keep the refrigeration running on this circuit. If the power trips, we lose the whole ward.

[SPEAKER 1]: April 14, 2015. Just keep moving. Next one is coming up the ramp.

[SOUND: Heavy dragging of a stretcher across concrete.]

### gemma-4-26b-a4b-it-musica - analyst (score 5/5, 98 words)

The desk notes a critical discrepancy at Bellevue Hospital. The official morgue intake log records forty-seven decedents processed over the last twenty-four hours. However, the facility bed board indicates sixty bodies currently held in storage. The desk cannot confirm if the remaining thirteen individuals arrived without proper documentation or if the log is incomplete. It is unknown if these bodies belong to the Green Poison outbreak or unrelated fatalities. The desk recommends immediate dispatch of a tactical unit to Bellevue to reconcile these numbers and secure the facility. Accurate data is required to determine the true mortality rate.

### mini-magnum-12b-v1.1 - analyst (score 5/5, 111 words)

The watch desk reviewed the morgue intake discrepancy at Bellevue Hospital. The intake book logs 47 decedents over the past 24 hours, while the bed board indicates the total is actually 60. 13 additional bodies were processed without proper documentation. Medical records and cause of death are unknown for these extra cases. Security camera footage is being reviewed to identify staff involved in the mishandling. Until the missing records are located and the full scope of this breach is understood, all morgue intake at Bellevue should be supervised by a senior pathologist. The desk will provide regular updates as this situation unfolds and a full report is compiled for the CDC.

### mini-magnum-12b-v1.1 - human (score 5/5, 90 words)

[SOFT, BREATHY FEMALE VOICE]
31 August 2015
We're so sorry, but the body will need to be refrigerated for now. We're at capacity at the moment. With the outbreak, we've been receiving many more, uh, deceased. We're doing our best to accommodate everyone appropriately. If you'd like to leave any personal items, we'll be sure to include them when we're able to complete the preparation. Again, our deepest condolences for your loss. Please be patient with us as we navigate this difficult time together.

[A CLICK AS THE CALL ENDS]

### gemma-4-e4b-it - analyst (score 5/5, 81 words)

The SHD Watch Desk reports a significant discrepancy at Bellevue morgue intake. The intake registry documents forty seven decedents over the past twenty four hours, while the bed board indicates a total of sixty. The cause for this difference remains unverified. It is unknown if the additional thirteen individuals have been logged elsewhere or if an entry error has occurred. Further investigation is required to reconcile the count. A request for a complete log audit of the Bellevue morgue is recommended.

### gemma-4-e4b-it - human (score 5/5, 58 words)

[Receptionist]: Next family, please. We’re at capacity today.
[Embalmer]: Just... keep the paperwork moving. We’re running out of space.
[Funeral Director]: Another transfer coming in. The city’s just... relentless. It’s been the 14th of October, 2015.
[Casket Attendant]: The morgue is completely backed up. We need more storage, immediately.
[Receptionist]: Please, just step aside. We have too many.

## Errors

- gemma-4-26b-a4b (analyst): Error: FreeLLMAPI inference failed (404): Every routed provider reports the model as not found or removed upstream (1 attempt(s)). The catalog entry looks stale
- gemma-4-26b-a4b (human): Error: FreeLLMAPI inference failed (429): 9 keys are paused by provider free limits, and the first comes back in about 1 minute. Add keys from more providers in
- gemma-e4b (analyst): Error: FreeLLMAPI inference failed (429): 9 keys are paused by provider free limits, and the first comes back in under a minute. Add keys from more providers in
- gemma-e4b (human): Error: FreeLLMAPI inference failed (429): 9 keys are paused by provider free limits, and the first comes back in under a minute. Add keys from more providers in
- gemma-sea-lion-v4-27b (analyst): Error: FreeLLMAPI inference failed (429): 10 keys are paused by provider free limits, and the first comes back in under a minute. Add keys from more providers i
- gemma-sea-lion-v4-27b (human): Error: FreeLLMAPI inference failed (429): 9 keys are paused by provider free limits, and the first comes back in under a minute. Add keys from more providers in
- gemma-4-31b-aura-large-v1.1 (analyst): Error: FreeLLMAPI inference failed (429): 8 keys are paused by provider free limits, and the first comes back in under a minute. Add keys from more providers in
- gemma-4-31b-aura-large-v1.1 (human): Error: FreeLLMAPI inference failed (429): 8 keys are paused by provider free limits, and the first comes back in under a minute. Add keys from more providers in
- google-gemma-2-27b (analyst): Error: FreeLLMAPI inference failed (429): 7 keys are paused by provider free limits, and the first comes back in about 3 hours. Add keys from more providers in
- google-gemma-2-27b (human): Error: FreeLLMAPI inference failed (429): 7 keys are paused by provider free limits, and the first comes back in about 3 hours. Add keys from more providers in
- google-gemma-3-27b (analyst): Error: FreeLLMAPI inference failed (429): 7 keys are paused by provider free limits, and the first comes back in about 3 hours. Add keys from more providers in
- google-gemma-3-27b (human): Error: FreeLLMAPI inference failed (429): 7 keys are paused by provider free limits, and the first comes back in about 3 hours. Add keys from more providers in
- huggingface-gemma-4-31b-animus-v14.1 (analyst): Error: FreeLLMAPI inference failed (429): 7 keys are paused by provider free limits, and the first comes back in about 3 hours. Add keys from more providers in
- huggingface-gemma-4-31b-animus-v14.1 (human): Error: FreeLLMAPI inference failed (429): 7 keys are paused by provider free limits, and the first comes back in about 3 hours. Add keys from more providers in
- huggingface-gemma-4-31b-artemis-31b-v1.2 (analyst): Error: FreeLLMAPI inference failed (429): 7 keys are paused by provider free limits, and the first comes back in about 3 hours. Add keys from more providers in
- huggingface-gemma-4-31b-artemis-31b-v1.2 (human): Error: FreeLLMAPI inference failed (429): 7 keys are paused by provider free limits, and the first comes back in about 3 hours. Add keys from more providers in
- huggingface-gemma-4-31b-claude-opus-distill-v2 (analyst): Error: FreeLLMAPI inference failed (429): 7 keys are paused by provider free limits, and the first comes back in about 3 hours. Add keys from more providers in
- huggingface-gemma-4-31b-claude-opus-distill-v2 (human): Error: FreeLLMAPI inference failed (429): 7 keys are paused by provider free limits, and the first comes back in about 3 hours. Add keys from more providers in
- huggingface-gemma-4-31b-cognitive-unshackled (analyst): Error: FreeLLMAPI inference failed (429): 7 keys are paused by provider free limits, and the first comes back in about 3 hours. Add keys from more providers in
- huggingface-gemma-4-31b-cognitive-unshackled (human): Error: FreeLLMAPI inference failed (429): 7 keys are paused by provider free limits, and the first comes back in about 3 hours. Add keys from more providers in
- huggingface-gemma-4-31b-gutenberg (analyst): Error: FreeLLMAPI inference failed (429): 7 keys are paused by provider free limits, and the first comes back in about 3 hours. Add keys from more providers in
- huggingface-gemma-4-31b-gutenberg (human): Error: FreeLLMAPI inference failed (429): 7 keys are paused by provider free limits, and the first comes back in about 3 hours. Add keys from more providers in
- huggingface-gemma-4-31b-isometry-rp (analyst): Error: FreeLLMAPI inference failed (429): 7 keys are paused by provider free limits, and the first comes back in about 3 hours. Add keys from more providers in
- huggingface-gemma-4-31b-isometry-rp (human): Error: FreeLLMAPI inference failed (429): 7 keys are paused by provider free limits, and the first comes back in about 3 hours. Add keys from more providers in
- huggingface-gemma-4-31b-meromero-v2 (analyst): Error: FreeLLMAPI inference failed (429): 7 keys are paused by provider free limits, and the first comes back in about 3 hours. Add keys from more providers in
- huggingface-gemma-4-31b-meromero-v2 (human): Error: FreeLLMAPI inference failed (429): 7 keys are paused by provider free limits, and the first comes back in about 3 hours. Add keys from more providers in
- huggingface-gemma-4-31b-novelist (analyst): Error: FreeLLMAPI inference failed (429): 7 keys are paused by provider free limits, and the first comes back in about 3 hours. Add keys from more providers in
- huggingface-gemma-4-31b-novelist (human): Error: FreeLLMAPI inference failed (429): 7 keys are paused by provider free limits, and the first comes back in about 3 hours. Add keys from more providers in
- huggingface-gemma-4-31b-pantheon-reasoning-1.1 (analyst): Error: FreeLLMAPI inference failed (429): 7 keys are paused by provider free limits, and the first comes back in about 3 hours. Add keys from more providers in
- huggingface-gemma-4-31b-pantheon-reasoning-1.1 (human): Error: FreeLLMAPI inference failed (429): 7 keys are paused by provider free limits, and the first comes back in about 3 hours. Add keys from more providers in
- huggingface-gemma-4-31b-solar-dawn (analyst): Error: FreeLLMAPI inference failed (429): 7 keys are paused by provider free limits, and the first comes back in about 3 hours. Add keys from more providers in
- huggingface-gemma-4-31b-solar-dawn (human): Error: FreeLLMAPI inference failed (429): 7 keys are paused by provider free limits, and the first comes back in about 3 hours. Add keys from more providers in
- huggingface-gemma-4-31b-sprinkle-vanilla (analyst): Error: FreeLLMAPI inference failed (429): 7 keys are paused by provider free limits, and the first comes back in about 3 hours. Add keys from more providers in
- huggingface-gemma-4-31b-sprinkle-vanilla (human): Error: FreeLLMAPI inference failed (429): 7 keys are paused by provider free limits, and the first comes back in about 3 hours. Add keys from more providers in
- huggingface-gemma-4-31b-styletune (analyst): Error: FreeLLMAPI inference failed (429): 7 keys are paused by provider free limits, and the first comes back in about 3 hours. Add keys from more providers in
- huggingface-gemma-4-31b-styletune (human): Error: FreeLLMAPI inference failed (429): 7 keys are paused by provider free limits, and the first comes back in about 3 hours. Add keys from more providers in
- huggingface-gemma-4-31b-versipellis (analyst): Error: FreeLLMAPI inference failed (429): 7 keys are paused by provider free limits, and the first comes back in about 3 hours. Add keys from more providers in
- huggingface-gemma-4-31b-versipellis (human): Error: FreeLLMAPI inference failed (429): 7 keys are paused by provider free limits, and the first comes back in about 3 hours. Add keys from more providers in
- gemma-4-31b (analyst): Error: FreeLLMAPI inference failed (404): Every routed provider reports the model as not found or removed upstream (1 attempt(s)). The catalog entry looks stale
- gemma-4-31b (human): Error: FreeLLMAPI inference failed (429): 9 keys are paused by provider free limits, and the first comes back in about 1 minute. Add keys from more providers in
- gemma-4-26b-it (analyst): Error: FreeLLMAPI inference failed (503): No provider key is set up for any provider that has this model. Add keys from more providers in Keys.
- gemma-4-26b-it (human): Error: FreeLLMAPI inference failed (503): No provider key is set up for any provider that has this model. Add keys from more providers in Keys.
- gemma-4-31b-heretic (analyst): Error: FreeLLMAPI inference failed (429): 9 keys are paused by provider free limits, and the first comes back in under a minute. Add keys from more providers in
- gemma-4-31b-heretic (human): Error: FreeLLMAPI inference failed (429): 8 keys are paused by provider free limits, and the first comes back in about 1 minute. Add keys from more providers in
- gemma-4-e4b-uncensored-aggressive (analyst): Error: FreeLLMAPI inference failed (429): 8 keys are paused by provider free limits, and the first comes back in under a minute. Add keys from more providers in
- gemma-4-e4b-uncensored-aggressive (human): Error: FreeLLMAPI inference failed (429): 8 keys are paused by provider free limits, and the first comes back in about 1 minute. Add keys from more providers in
- gemma-4-e4b-uncensored-hauhaucs-aggressive-q4-k-m (analyst): Error: FreeLLMAPI inference failed (429): 8 keys are paused by provider free limits, and the first comes back in under a minute. Add keys from more providers in
- gemma-4-e4b-uncensored-hauhaucs-aggressive-q4-k-m (human): Error: FreeLLMAPI inference failed (429): 8 keys are paused by provider free limits, and the first comes back in under a minute. Add keys from more providers in
- hermes-3-llama-3.1-405b (analyst): Error: FreeLLMAPI inference failed (429): 8 keys are paused by provider free limits, and the first comes back in under a minute. Add keys from more providers in
- hermes-3-llama-3.1-405b (human): Error: FreeLLMAPI inference failed (429): 8 keys are paused by provider free limits, and the first comes back in under a minute. Add keys from more providers in
- qwen3-4b-nymphaea-rp-i1-q4-k-s (analyst): Error: FreeLLMAPI inference failed (429): 8 keys are paused by provider free limits, and the first comes back in about 1 minute. Add keys from more providers in
- qwen3-4b-nymphaea-rp-i1-q4-k-s (human): Error: FreeLLMAPI inference failed (429): 8 keys are paused by provider free limits, and the first comes back in about 1 minute. Add keys from more providers in
- gemma-3-1b (analyst): Error: FreeLLMAPI inference failed (429): 8 keys are paused by provider free limits, and the first comes back in under a minute. Add keys from more providers in
- gemma-3-1b (human): Error: FreeLLMAPI inference failed (429): 7 keys are paused by provider free limits, and the first comes back in about 3 hours. Add keys from more providers in
- gemma-3-4b-it (analyst): Error: FreeLLMAPI inference failed (429): 7 keys are paused by provider free limits, and the first comes back in about 3 hours. Add keys from more providers in
- gemma-3-4b-it (human): Error: FreeLLMAPI inference failed (429): 7 keys are paused by provider free limits, and the first comes back in about 3 hours. Add keys from more providers in
- gemma-3-12b-it (analyst): Error: FreeLLMAPI inference failed (429): 7 keys are paused by provider free limits, and the first comes back in about 3 hours. Add keys from more providers in
- gemma-3-12b-it (human): Error: FreeLLMAPI inference failed (429): 7 keys are paused by provider free limits, and the first comes back in about 3 hours. Add keys from more providers in
- hermes-4-14b (analyst): Error: FreeLLMAPI inference failed (429): 7 keys are paused by provider free limits, and the first comes back in about 3 hours. Add keys from more providers in
- hermes-4-14b (human): Error: FreeLLMAPI inference failed (429): 7 keys are paused by provider free limits, and the first comes back in about 3 hours. Add keys from more providers in
- impish-llama-4b (analyst): Error: FreeLLMAPI inference failed (429): 8 keys are paused by provider free limits, and the first comes back in about 1 minute. Add keys from more providers in
- impish-llama-4b (human): Error: FreeLLMAPI inference failed (429): 8 keys are paused by provider free limits, and the first comes back in about 1 minute. Add keys from more providers in
- llama-3-super-nova-rp-8b (analyst): Error: FreeLLMAPI inference failed (429): 8 keys are paused by provider free limits, and the first comes back in under a minute. Add keys from more providers in
- llama-3-super-nova-rp-8b (human): Error: FreeLLMAPI inference failed (429): 8 keys are paused by provider free limits, and the first comes back in under a minute. Add keys from more providers in
- gemma-4-26b-a4b-it-luminous (human): Error: FreeLLMAPI inference failed (429): 8 keys are paused by provider free limits, and the first comes back in about 1 minute. Add keys from more providers in
- gemma-4-26b-a4b-it-musica (human): Error: FreeLLMAPI inference failed (429): 8 keys are paused by provider free limits, and the first comes back in under a minute. Add keys from more providers in
- mythomax-l2-13b (analyst): Error: FreeLLMAPI inference failed (429): 8 keys are paused by provider free limits, and the first comes back in about 1 minute. Add keys from more providers in
- mythomax-l2-13b (human): Error: FreeLLMAPI inference failed (429): 8 keys are paused by provider free limits, and the first comes back in under a minute. Add keys from more providers in
- gemma-2-9b (analyst): Error: FreeLLMAPI inference failed (429): 8 keys are paused by provider free limits, and the first comes back in under a minute. Add keys from more providers in
- gemma-2-9b (human): Error: FreeLLMAPI inference failed (429): 7 keys are paused by provider free limits, and the first comes back in about 3 hours. Add keys from more providers in
- impish-bloodmoon-12b (analyst): Error: FreeLLMAPI inference failed (429): 8 keys are paused by provider free limits, and the first comes back in about 1 minute. Add keys from more providers in
- impish-bloodmoon-12b (human): Error: FreeLLMAPI inference failed (429): 8 keys are paused by provider free limits, and the first comes back in about 1 minute. Add keys from more providers in
- thea-rp-3b-25r (analyst): Error: FreeLLMAPI inference failed (429): 8 keys are paused by provider free limits, and the first comes back in about 1 minute. Add keys from more providers in
- thea-rp-3b-25r (human): Error: FreeLLMAPI inference failed (429): 8 keys are paused by provider free limits, and the first comes back in about 1 minute. Add keys from more providers in
- gemma-3-4b-it-q4km (analyst): Error: FreeLLMAPI inference failed (429): 8 keys are paused by provider free limits, and the first comes back in under a minute. Add keys from more providers in
- gemma-3-4b-it-q4km (human): Error: FreeLLMAPI inference failed (429): 8 keys are paused by provider free limits, and the first comes back in under a minute. Add keys from more providers in
- gemma-4-e2b-queen-q4km (analyst): Error: FreeLLMAPI inference failed (429): 8 keys are paused by provider free limits, and the first comes back in about 1 minute. Add keys from more providers in
- gemma-4-e2b-queen-q4km (human): Error: FreeLLMAPI inference failed (429): 8 keys are paused by provider free limits, and the first comes back in about 1 minute. Add keys from more providers in
- huggingface-gemma-4-31b-equinox (analyst): Error: FreeLLMAPI inference failed (429): 8 keys are paused by provider free limits, and the first comes back in under a minute. Add keys from more providers in
- huggingface-gemma-4-31b-equinox (human): Error: FreeLLMAPI inference failed (429): 8 keys are paused by provider free limits, and the first comes back in under a minute. Add keys from more providers in
- huggingface-gemma-4-31b-fable-5-agent-distill (analyst): Error: FreeLLMAPI inference failed (429): 7 keys are paused by provider free limits, and the first comes back in about 3 hours. Add keys from more providers in
- huggingface-gemma-4-31b-fable-5-agent-distill (human): Error: FreeLLMAPI inference failed (429): 7 keys are paused by provider free limits, and the first comes back in about 3 hours. Add keys from more providers in
