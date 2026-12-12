# Trust calibration: starting values for the trust reservoirs

Question: the run started both trust reservoirs at 0.5. What do the polls say trust in government actually looks like, and what should the game start at?

Method: three research briefs (.research/trust/oecd-europe.md, americas-commonwealth.md, asia-africa-global.md) covering 60+ countries across Eurobarometer, the OECD Trust Survey, Pew, Gallup, Edelman, Latinobarometro, Afrobarometer, World Values Survey and national polls. No number here is invented; every figure comes from one of the briefs.

## What the instruments say

| Instrument                                       | Median | Interquartile range | Note                                      |
| ------------------------------------------------ | ------ | ------------------- | ----------------------------------------- |
| Pooled country median (63 verifiable countries)  | 44%    | 27-54%              | Mixed question wordings; descriptive only |
| World Values Survey 7 (confidence in government) | 37%    | 23-52%              | n=22                                      |
| Edelman 2025 (trust in government, global)       | 52%    | -                   | 28-market average                         |
| Eurobarometer 102 (2024, EU-27)                  | 33%    | -                   | Trust in national government              |
| OECD Trust Survey 2024                           | 39%    | -                   | Trust in national government              |
| Latinobarometro (2024, LatAm)                    | 31%    | -                   | Regional average                          |

The same country can differ by 15 points between instruments because the questions differ: trust in government, confidence in the civil service, and approval of an incumbent are not the same thing.

## The United States

- Pew, September 2025: 17% trust the government to do what is right always or most of the time.
- Range 1958 to 2025: 10% to 77%.
- Rally peaks: 60% after 9/11 (October 2001), 27% in April 2020.
- Edelman 2025 puts US government trust at 41%, a different question.

So the US sits near the bottom of the world distribution in peacetime, and an emergency buys roughly ten points, not thirty.

## What this means for the game

Trust in the game is an agency operating during an outbreak, not an approval poll. Three adjustments follow from the data.

1. **Government trust starts low.** The US baseline is 17%, and an outbreak rally is documented at +10 points. Start the government reservoir at 0.28.
2. **Public-health trust starts higher.** Health authorities poll above the government in a crisis. This is an estimate, not a polled number from the briefs: set the public-health reservoir at 0.45.
3. **The legacy fallback moves with them.** DEFAULT_TRUST becomes 0.35, between the two, so a config with no reservoirs set still starts below half.

## Recommended starting values

| Preset                       | Government   | Public health | Rationale                           |
| ---------------------------- | ------------ | ------------- | ----------------------------------- |
| Base for every preset        | 0.28         | 0.45          | US low-trust baseline plus a rally  |
| voluntary (Sweden archetype) | 0.60         | 0.55          | Sweden polls in the high-trust band |
| cordon (China archetype)     | 0.22         | 0.38          | Low trust under heavy restriction   |
| Canon and the rest           | inherit base | inherit base  | The canon is the reference scenario |

## Guardrails and what would change this

- Trust below 0.25 is the critical band; starting at 0.28 means the player begins one bad order from it. That is intended: the premise is an agency with thin legitimacy.
- The rally effect is documented in one country and two events. If playtesting shows the start is too punishing, raise the base by 0.05 before touching anything else.
- Adherence curves were calibrated at 0.5. Changing the start changes how much contact reduction the same order buys; the balance sweep must re-check the 55% single-directive cap.

Provenance: research for the distributions and the US series; estimate for the public-health value and the preset table. Confidence: medium.
