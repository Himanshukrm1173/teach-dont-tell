# Teach, Don’t Tell

A PromptWars learning companion for a DSA beginner. A starting-level dropdown introduces a five-part visual lesson. The learner then answers one practice question per Concept Card checkpoint. Correct answers update the checklist. The official Binary Search trace opens separately in the AI tutor for targeted coaching and an evidence-based summary.

The practice card sits beside the lesson and tutor on desktop. A compact array and target stay visible on narrow screens. The introductory checks teach the general rules from the Concept Card and work locally in the browser. The server checks learner evidence and controls the scored turns, hints, and worked-solution reveal. Authorized reveal includes a step-by-step replay and the worked table. Live model verification requires a confirmed Free-tier key. The [review walkthrough](REVIEW.md), [release checklist](RELEASE.md), and [implementation plan](IMPLEMENTATION_PLAN.md) cover the demo and remaining gates.

**5 checkpoints** opens the official evaluation criteria beside the lesson. **Run history** keeps up to 15 completed summaries across resets and reloads in the same tab. It stores outcome labels, turn and hint counts, and completion times. Learner responses and audio stay out of that history. **Clear run history** wipes the summaries.

## Local setup

Requires Node.js 22 or newer. There are no package dependencies to install.

```sh
npm test
npm start
```

Open [the local preview](http://127.0.0.1:4173). The server listens on loopback by default. Set `PORT` if that port is busy.

## Live provider check

1. In your own Google AI Studio project, confirm the **Free** tier, model availability, and active quota. Check the [provider terms](https://ai.google.dev/gemini-api/terms) for the intended audience and regions.
2. Open the ignored local `.env`, or create it from `.env.example` on a fresh checkout. Enter a key from the confirmed Free project as `GEMINI_API_KEY` and set `GEMINI_FREE_TIER_CONFIRMED=1` only once checked. This flag cannot read or enforce Google's account billing tier. The Jio Google AI Pro subscription is separate from Gemini Developer API project billing. Never paste the key into chat.
3. Run `npm run smoke:tutor`. It exercises the actual tutor schema with four fixed, non-personal fixtures and reports verdict, gap, and elapsed time. `npm run smoke:gemini` exercises the simpler Phase 1 probe. A response that misgrades a fixture fails the check. No provider payload, transcript, or key is logged.
4. Restart `npm start` after changing the environment so the local tutor picks up the Free project.

`npm test` exercises mocked provider behavior, grading and hint guards, and local HTTP flows. It does not contact Gemini. A missing, unconfirmed or malformed provider result leaves a written draft available to retry without charging a turn. Temporary service and quota failures can return visibly labelled limited tutoring.

Local browser checks covered the starting question, both directions in the concept diagram, the follow-up question, and all three worked replay steps. The lesson and replay fit at 320 px. Keyboard entry to practice, draft preservation on AI setup failure, and reset passed.

Local mode accepts only loopback hostnames. Public mode requires an exact HTTPS `PUBLIC_ORIGIN` and uses secure session cookies. The server throttles requests, new sessions, and inference per source address, with session and process-wide inference caps. Verify the approved host's proxy address behavior and size the limits against observed provider quota before opening judging access.

The tutor shows learner and tutor messages as chat bubbles. The starting dropdown selects a quick check, and emoji reactions on tutor feedback stay in the current view without using a turn. The visual panel sits beside the lesson and shows the exact search trace after solution reveal.

**Listen** uses an installed English device voice. **Record** uses the browser microphone and caps clips at 20 seconds. After you stop, **Transcribe clip** sends the audio to the configured Gemini Free-tier project and adds the returned text to the editable draft. **Discard clip** clears the clip. Record only the practice response and leave out personal information. The app processes clips in memory, skips audio logging and storage, and keeps chat submission separate. Google handles uploaded clips under its [Gemini API terms](https://ai.google.dev/gemini-api/terms).

## Local architecture

| Path | Role |
| --- | --- |
| `public/` | Practice card, tutor interface and local browser client |
| `src/lesson.js` | Concept Card and server-only reference trace |
| `src/ai/` | Gemini transport, tutor assessment, server fact checks and bounded coaching |
| `src/tutor.js` | Server-owned runs, turn and hint rules, summaries and reveal |
| `src/limits.js` | Per-address, session and process-wide budgets |
| `src/app.js`, `src/server.js`, `src/settings.js` | HTTP server, host and origin checks, and anonymous in-memory sessions |
| `scripts/smoke-gemini.js` | Explicit live smoke test using synthetic answers |
| `test/` | Automated local checks |

## Remaining submission checklist

- [ ] Check provider access, Free usage, and eligibility with the account that will serve the demo.
- [x] Pass the local automated rule checks and browser layout and keyboard checks.
- [ ] Complete the user's independent local review and live model checks.
- [ ] Confirm the official build and freeze times. Commit approved original work inside the event window.
- [ ] After approval, publish the public source and no-login free demo. Verify both signed out with a hosted AI turn.
- [x] Prepare the [project description](PROJECT_DESCRIPTION.md), demo script and known limitations for review.
- [ ] Submit once after explicit approval and before the official deadline.
