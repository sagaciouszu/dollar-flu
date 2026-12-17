# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: board.spec.ts >> the board fits 320px with no page scroll
- Location: e2e/board.spec.ts:4:3

# Error details

```
Error: expect(received).toBe(expected) // Object.is equality

Expected: 0
Received: 201
```

# Page snapshot

```yaml
- generic [ref=e1]:
  - generic [ref=e2]:
    - link [aria-hidden] [ref=e3] [cursor=pointer]:
      - /url: "#main"
      - text: Skip to main content
    - generic [aria-hidden] [ref=e4]:
      - banner [ref=e5]:
        - generic [ref=e6]: SHD // ISAC
        - generic [ref=e8]:
          - generic [ref=e9]: YEAR
          - button [ref=e10] [cursor=pointer]
          - generic [ref=e12]: 365 LEFT
          - generic [ref=e13]: ←→
        - button [ref=e14] [cursor=pointer]: Advance
      - main [ref=e15]:
        - region [ref=e16]:
          - region [ref=e17]:
            - img [ref=e18]:
              - button [ref=e19] [cursor=pointer]
              - button [ref=e20] [cursor=pointer]
              - button [ref=e21] [cursor=pointer]
              - button [ref=e22] [cursor=pointer]
              - button [ref=e23] [cursor=pointer]
          - paragraph [ref=e24]:
            - text: NEW YORK CITY
            - generic [ref=e25]:
              - text: ·
              - generic [ref=e26]: MN 2
            - generic [ref=e27]:
              - text: ·
              - generic [ref=e28]: BK 3
            - generic [ref=e29]:
              - text: ·
              - generic [ref=e30]: QN 3
            - generic [ref=e31]:
              - text: ·
              - generic [ref=e32]: BX 2
            - generic [ref=e33]:
              - text: ·
              - generic [ref=e34]: SI 0
          - paragraph [ref=e35]: Brooklyn carries the most active cases this hour. Borough codes run Manhattan, Brooklyn, Queens, Bronx, Staten Island.
          - generic [ref=e36]:
            - generic [ref=e37]:
              - generic [ref=e38]: "Rt scale: SCALE 0-5, capacity reference 1.0"
              - generic [ref=e39]: "Ward load scale: BANDS 40-85, surge at 85 percent"
              - generic [ref=e40]:
                - generic [ref=e44]: Rt
                - generic [ref=e45]: "3.32"
              - generic [ref=e46]:
                - generic [ref=e52]: Active
                - generic [ref=e53]: "10"
              - generic [ref=e54]:
                - generic [ref=e59]: Ward load
                - generic [ref=e60]: 0%
              - generic [ref=e61]:
                - generic [ref=e66]: Deaths
                - generic [ref=e67]: "0"
              - generic [ref=e68]:
                - generic [ref=e74]: Trust
                - generic [ref=e75]: 28 / 45
              - generic [ref=e76]:
                - generic [ref=e82]: Strain
                - generic [ref=e83]: "0"
            - paragraph [ref=e84]:
              - generic [ref=e85]: STRAINED
              - generic [aria-hidden] [ref=e89]: ·
              - generic [ref=e90]:
                - text: Next horizon
                - generic [ref=e91]: D365
              - generic [aria-hidden] [ref=e92]: ·
              - generic [ref=e94]:
                - generic [ref=e95]: Civil CALM
                - generic [ref=e96]: Cash NORMAL
                - generic [ref=e97]: Power · Heating · Plumbing NOMINAL
        - navigation [ref=e98]:
          - button [ref=e99] [cursor=pointer]:
            - text: Queue
            - generic [ref=e100]: "1"
            - text: on file · oldest
            - generic [ref=e101]: 0H
          - button [ref=e102] [cursor=pointer]:
            - text: Promises
            - generic [ref=e103]: "0"
          - button [ref=e104] [cursor=pointer]:
            - text: Archive
            - generic [ref=e105]: "1"
            - text: filed
        - region [ref=e106]:
          - article [ref=e107]:
            - generic [ref=e108]:
              - generic [ref=e111]: Desk clear
              - heading [level=1] [ref=e112]: No open transmission
              - paragraph [ref=e113]: The queue holds what is unanswered and the promises hold what is owed. SPACE in the head walks to the earliest of them.
      - contentinfo [ref=e114]:
        - generic [ref=e115]:
          - generic [ref=e116]: SPACE
          - text: ADVANCE
        - generic [ref=e117]:
          - generic [ref=e118]: 1-4
          - text: SPEED
        - generic [ref=e119]:
          - generic [ref=e120]: ESC
          - text: CLEAR REGION
        - generic [ref=e122]:
          - button [ref=e123] [cursor=pointer]
          - button [ref=e124] [cursor=pointer]: "?"
          - button [ref=e125] [cursor=pointer]: ···
    - region "Notifications alt+T"
  - dialog "FIELD BRIEFING" [ref=e129]:
    - generic [ref=e130]:
      - generic [aria-hidden] [ref=e131]: ▸
      - heading "FIELD BRIEFING" [level=2] [ref=e132]
    - paragraph [ref=e134]: Calvin McManus · read once, re-open from the command bar
    - generic [ref=e136]:
      - generic [ref=e137]:
        - heading "Your post" [level=3] [ref=e138]
        - paragraph [ref=e139]: "You are the SHD analyst on the outbreak desk. You do not treat patients and you do not drive trucks. You read what the day sends, and you decide what the agency does next. They will hand you a brick and a beacon. I have always liked the beacon: it makes the dark feel chosen. Try not to fall in love with it."
      - generic [ref=e140]:
        - heading "The work" [level=3] [ref=e141]
        - generic [ref=e142]:
          - generic [ref=e143]:
            - term [ref=e144]: Read
            - definition [ref=e145]: "A transmission opens with its severity and source. Read the page: what happened, where, how bad. Skip the adjectives, keep the numbers. If that is hard, do it anyway."
          - generic [ref=e146]:
            - term [ref=e147]: Weigh
            - definition [ref=e148]: Each order shows its effect, its cost, its delay and the Rt move it buys. If you cannot say what an order buys and what it costs, you are not ready to give it.
          - generic [ref=e149]:
            - term [ref=e150]: Decide
            - definition [ref=e151]: "Issue one, or hold. A hold costs trust and strain. Standing orders ask you to hold the key: I would rather you hesitate there than be quick. Quick is how people in this building become a footnote."
          - generic [ref=e152]:
            - term [ref=e153]: Watch
            - definition [ref=e154]: The day resolves. The report names what changed. Believe it before you believe the press.
          - generic [ref=e155]:
            - term [ref=e156]: Remember
            - definition [ref=e157]: "The choice returns: a follow-up, a promise, or a closed door. The door is a consequence you still own."
      - generic [ref=e158]:
        - heading "The four pressures" [level=3] [ref=e159]
        - generic [ref=e160]:
          - generic [ref=e161]:
            - term [ref=e162]: Beds
            - definition [ref=e163]: Full beds kill. A surge adds beds; contact measures slow the wave. Do not confuse the two, and do not let anyone else.
          - generic [ref=e164]:
            - term [ref=e165]: Trust
            - definition [ref=e166]: The lower reservoir limits you. Reassurance restores it; enforcement spends it. Everyone wants both. You choose.
          - generic [ref=e167]:
            - term [ref=e168]: Strain
            - definition [ref=e169]: Restrictions breed resistance. Enforcement adds it; reassurance eases it. The street keeps a ledger even when we do not.
          - generic [ref=e170]:
            - term [ref=e171]: Cash
            - definition [ref=e172]: Money carried it in, and a growing outbreak contaminates it. A bank holiday or guarantee calms it. The economy was never a separate crisis.
      - generic [ref=e173]:
        - heading "The clock" [level=3] [ref=e174]
        - paragraph [ref=e175]: One day resolves after an order or a hold. Space advances the day while a decision is open. With none open, it holds the clock, and the same key resumes it. Jump skips to the next horizon when nothing is close. I will not pretend the opening is not slow. It is. Use it.
      - generic [ref=e176]:
        - heading "The shift ends" [level=3] [ref=e177]
        - generic [ref=e178]:
          - generic [ref=e179]:
            - term [ref=e180]: Contained
            - definition [ref=e181]: Fourteen clear days.
          - generic [ref=e182]:
            - term [ref=e183]: Protected
            - definition [ref=e184]: Enough immune to stop the outbreak.
          - generic [ref=e185]:
            - term [ref=e186]: Horizon
            - definition [ref=e187]: 365 days.
          - generic [ref=e188]:
            - term [ref=e189]: Collapse
            - definition [ref=e190]: The ladder fails. The verdict opens; you may stay for the aftermath.
      - generic [ref=e191]:
        - heading "What stays" [level=3] [ref=e192]
        - paragraph [ref=e193]: A decision cannot be undone. A measure can be lifted, at the price of its protection. Some orders can never be lifted. The Dark Zone seals the heart of the city for the rest of the run. Every order is in the log and in the verdict, and R rewinds a finished run to day 0. History is written by whoever survives to file it. File it honestly.
    - generic [ref=e194]:
      - generic [ref=e195]:
        - generic [ref=e196]: ESC
        - generic [ref=e197]: Close
      - button "Close briefing" [active] [ref=e198] [cursor=pointer]
    - button "Close" [ref=e199]: ✕
```

# Test source

```ts
  1  | import { expect, test } from "@playwright/test";
  2  | 
  3  | for (const width of [320, 600, 1008, 1280]) {
  4  |   test(`the board fits ${width}px with no page scroll`, async ({ page }) => {
  5  |     await page.setViewportSize({ width, height: 760 });
  6  |     await page.goto("/");
  7  |     const overflow = await page.evaluate(() => ({
  8  |       x: document.documentElement.scrollWidth - document.documentElement.clientWidth,
  9  |       y: document.documentElement.scrollHeight - document.documentElement.clientHeight,
  10 |     }));
  11 |     expect(overflow.x).toBe(0);
> 12 |     expect(overflow.y).toBe(0);
     |                        ^ Error: expect(received).toBe(expected) // Object.is equality
  13 |   });
  14 | }
  15 | 
```