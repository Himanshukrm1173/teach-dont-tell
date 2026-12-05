# Teach, Don’t Tell — coding handoff

This handoff is for a new coding assistant taking over the existing PromptWars project. Continue from the current files in `contest-app`. The user is switching coding assistants because their credits are running low. The app already uses Gemini and has a configured local Free-tier key.

## Workspace and authority

- Project: `/Users/himanshukumar/Desktop/My Projects/Teach Dont Tell/contest-app`
- Workspace instructions: `../AGENTS.md`
- Official brief: `/Users/himanshukumar/Downloads/The AI Learning Companion — Teach, Don’t Tell (Final Problem Statement).pdf`
- Read the official brief and `AGENTS.md` before changing behavior. The official rules take priority over the planning notes. Keep all work in this project and use no paid contest services. The official contest window and submission URL have yet to be confirmed. Work must respect the official freeze.
- The user requested a local preview first and said they still needed to review it. Public GitHub source, deployment, and contest submission need explicit authorization after review. At handoff the Git repository has zero commits and no remote. Nothing has been pushed, deployed, or submitted.

## Start here

Requires Node.js 22 or newer. The project uses Node HTTP, server-side fetch, plain HTML/CSS/JS, and the built-in test runner. There are no package dependencies to install.

```sh
npm test
npm start
npm run smoke:tutor
```

The running local preview is [http://127.0.0.1:4173/](http://127.0.0.1:4173/). Its health endpoint, `/api/health`, reported phase 6 and `provider: configured` at handoff. Run `npm start` when the preview is stopped. Restart the project’s server and refresh the actual preview tab after code or environment changes. Multiple tabs can share a run cookie. A saved run can open directly to practice, so **Start New Run** returns to the welcome view.

Keep `.env` and `.env.sarvam` private. They are Git-ignored. `.env` uses `GEMINI_API_KEY` and `GEMINI_FREE_TIER_CONFIRMED=1` for the owner's confirmed Free API project. The value of the flag is an attestation, not a billing lookup. `.env.example` is safe to share. The purchased Sarvam credits were excluded from the contest build. No key or secret value belongs in chat, source, a browser bundle, or a handoff.

## Current learner flow

1. The dashboard opens with a friendly tutor greeting, a knowledge-level dropdown, a message composer with **Record**, the visualizer, and **Five learning checkpoints**. Desktop puts the chat beside the diagram. Mobile puts the diagram inside the chat.
2. **Start visual lesson** teaches all five areas through Concept Card explanations and a drawn range that changes with comparison choices. The five areas are sorted input, midpoint calculation, discarding a half, boundary updates, and stopping. **Listen** reads the visible explanation using an installed English device voice.
3. The learner answers one question per checkpoint. A correct answer ticks its own row with animation. A wrong answer explains the rule and allows retry. The lesson questions operate independently of the official tutor turns and do not establish the official understanding label.
4. **Try the official trace** or **Go straight to practice** opens the scored Gemini tutor. Chat includes learner messages, hints, and emoji reactions. **Show Solution** unlocks the exact worked steps, replay, and table. **Start New Run** clears the active run and teaching checklist.
5. **Record → Stop recording → Transcribe clip** records up to 20 seconds using `MediaRecorder` and sends the clip to Gemini only when the learner selects **Transcribe clip**. The transcript enters the editable composer. **Send trace** is a separate action. Recording and transcription use zero tutor turns. Discard and session reset cancel recording or upload. The app keeps no audio file or transcript archive. Run history is tab-session storage for up to 15 outcome summaries with time, turn and hint counts. It contains no learner messages or audio and can be cleared.

## Code map and invariants

| Area | Entry points |
| --- | --- |
| Dashboard, chat, replay, run history | `public/index.html`, `public/styles.css`, `public/app.js` |
| Five-step lesson, questions, checklist and canvas drawing | `public/guide.js` |
| Clip recording, draft insertion and browser speech playback | `public/voice.js` |
| HTTP origin checks, sessions, routes and quotas | `src/app.js`, `src/server.js`, `src/settings.js`, `src/limits.js` |
| Server-only reference, tutor state and solution rules | `src/lesson.js`, `src/tutor.js` |
| Structured Gemini assessment and validated coaching | `src/ai/gemini.js`, `src/ai/coaching.js` |
| Server-side audio transcription and MIME checks | `src/ai/transcribe.js`, `/api/transcribe` |

Use the official array `[3, 8, 12, 17, 23, 31, 38, 42, 56]`, target `31`, and zero-based indexes. Index alone is partial. The server owns the three-turn limit, two progressive hints, the one neutral first-turn clarification that caps the run at one hint, terminal labels, resets, duplicate suppression, and solution access. Empty, off-topic and instruction-override submissions use a turn and no hint. Explicit standalone reveal or **Show Solution** uses the current turn and ends the run. On an unsuccessful third turn, reveal the worked solution. Keep the exact trace and model instructions server-side until authorized. Render structured, validated evidence and coaching only. Preserve **Demonstrated Understanding**, **Developing**, **Getting Started**, and exactly one tailored next step. Use clearly marked fallback only for temporary provider failure or quota exhaustion.

## Verification at handoff

- Latest `npm test` run: 32 passed, 0 failed, 0 skipped.
- Live Gemini 3.1 Flash-Lite smoke: 4/4 passed for complete prose, an equivalent table, index-only partial, and an incorrect boundary move. A separate live localhost run produced one safe hint and the **Developing** result after correction, without fallback.
- Browser checks covered the five-step lesson, an incorrect check leaving progress unchanged, five correct answers ticking the checklist, the drawn replay, reset, session history, and mobile width of 320 px. The mic started and stopped recording in the browser and the clip was discarded. No real mic recording was sent during that browser check.
- Two separate short synthetic audio fixtures reached the real `/api/transcribe` route and Gemini. Observed upload-to-response times were 3.60 s for WebM/Opus and 2.39 s for MP4. The API test confirmed zero tutor turns. Automated recording coverage exercised transcript insertion into the draft. Full spoken input from the user's mic through to their actual composer still needs their local review.

## Resume here

1. Review the actual preview with the user. Their strongest preferences are a real chatbot layout, a visible drawn visualizer, teach-before-test, the animated live checklist, and reliable record-and-transcribe. Avoid replacing the approved written flow with free-form chat. Use non-personal practice audio only and review Gemini Free-tier data terms and audience eligibility before public release.
2. Check the official kickoff, cutoff, and submission link. Wait for the user's approval to make an event-time commit and publish. Render Free was considered for this single-process app. No host account or deployment was verified. See `RELEASE.md` for variables and signed-out checks. Keep production credentials server-side and verify an actual hosted AI turn before calling the demo ready.
3. For submission assets, see `PROJECT_DESCRIPTION.md` and `REVIEW.md`. Treat older phase plans and recorded test counts in `IMPLEMENTATION_PLAN.md`, `REVIEW.md`, or `RELEASE.md` as historical where they conflict with this handoff.
