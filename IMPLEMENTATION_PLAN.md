# Teach, Don’t Tell implementation plan

**Status** The local review build opens with a starting check, guided concept animation, and a follow-up check. The official tutor remains available by continuing or skipping to practice. The server-authorized solution adds step replay, and the UI supports compatible on-device voice. Gemini passed all four live smoke cases and a separate localhost coaching run. [RELEASE.md](RELEASE.md) records the results and remaining release gates. The repository remains local.

## Scope and learning outcome

A DSA beginner should be able to explain *why* Binary Search changes the current bounds. Keep the official array `[3, 8, 12, 17, 23, 31, 38, 42, 56]` and target `31` visible throughout. Accept prose and tables. Require starting bounds, ordered midpoint/value pairs, both boundary updates, the zero-based position and number of inspections. The official complete example demonstrates the reasoning through its comparisons and boundary moves. A correct index by itself is partial. Complexity is useful context, not a required answer field.

The official PromptWars **The AI Learning Companion — Teach, Don’t Tell** PDF is authoritative. Work from an empty repository after release. Use original event-time code, no paid APIs or hosting, and no edits after the freeze. Keep Git publication, deployment and submission separately approval-gated. Use public no-login judging access only after verification.

## Six execution phases

| Phase | Target | Work and exit condition |
| --- | --- | --- |
| **1. Foundation and provider gate** | 0–10 min | Create the original Node project, Concept Card preview, environment template, private reference, structured assessment probe, smoke fixtures and plan. Check actual Free-tier access and intended audience/region. Real evaluation of all four fixtures must pass before the provider is marked verified. |
| **2. Working tutor** | 10–28 min | Add the split-pane conversation, in-memory run state and one model call per eligible written attempt. Extend the probe contract to include intent, ordered evidence-backed claims, misconception, candidate coaching, and one next step. Layer the server's concept checks and safe rendering over that contract. Demonstrate first-correct and wrong → hint → correct locally with live AI. |
| **3. Full flow and checks** | 28–46 min | Implement all turn and hint rules, terminal outcomes, resets, retries, idempotency, leak checks, public rate limits and clear errors. Cover security and lifecycle with deterministic tests. |
| **4. Learning UX and gated stretch** | 46–59 min | Test new paraphrases/tables, targeted misconceptions, mobile and keyboard. Complete the accessible solution table first. Add step replay only if core gates pass. Voice is secondary and outside this timebox by default. |
| **5. Local review and delivery prep** | 59–66 min | Deliver preview URL, observed test results, README, limitations and a maximum 150-word description for review. User runs an independent attempt and checks reveal/reset. |
| **6. Approved release and rehearsal** | 66–90 min | After explicit approval, publish the event-time commit and a public no-login demo on an eligible free host. Target signed-out verification, actual hosted inference, and link checks by minute 82. Rehearse and submit once only after approval within the official window. |

The 90-minute schedule is a work budget, not the official deadline. At minute 30, cut stretch immediately if live tutoring is not repeatable. Close feature work by the review gate. Keep enough time for approval and real public verification.

## Workflow and interaction contract

**Read card → write trace → model finds evidence and drafts a question → server verifies facts and checks allowed action → learner revises, finishes, or requests the solution.**

- Each learner submission counts once. Only Turn 1 may use a neutral clarification. A clue-bearing question is a hint. With a clarification, the run can deliver only Hint 1; otherwise up to two progressively more informative hints.
- Correct on any turn ends in a summary. Partial answers follow the incorrect path. Empty, off-topic and override attempts receive brief no-clue redirects; if they occur on the final turn, close with the required solution.
- A plain direct request or **Show Solution** ends immediately and uses the current turn. Instruction overrides and hidden-prompt requests do not qualify. **Start New Run** changes the run ID and clears counters, evidence, history and reveal state.
- Labels are **Demonstrated Understanding** (correct with no hints), **Developing** (correct with a hint), and **Getting Started** (solution required). Neutral clarification does not change the label. Explain observed evidence and give exactly one tailored next step.
- Keep the reference trace and prompt server-side. Gate solution responses on server state. Validate input and schema, compare the model's extracted claims to the reference and verify supporting spans actually occur in the submission. Treat learner text as untrusted. Render only approved coaching and status.
- Lock and deduplicate a valid request before inference. Rate-limit anonymous use, bound input and history, keep temporary sessions in memory, and omit personal data and raw model outputs from logs. Only an actual temporary availability or quota issue may use the contest's labelled tutoring fallback. Surface missing configuration and invalid assessments clearly.

## Stack and cost decisions

- Node.js with built-in HTTP, fetch, and test runner. HTML/CSS/JS for the browser. Keep secrets in environment variables; an ignored local `.env` is supported. No database, accounts, code execution, extra topics or data collection.
- Gemini 3.1 Flash-Lite is the first candidate because the user has access to a Gemini key. Use it after Free-tier verification and a real structured smoke run. The configured project, applicable terms and active quota need their own confirmation. Use an eligible Groq Free account if needed; this is a planned alternative, not part of the Phase 1 adapter. NVIDIA free hosted access stays private-only per the trial terms. See [Gemini model](https://ai.google.dev/gemini-api/docs/models/gemini-3.1-flash-lite), [Gemini usage tiers](https://ai.google.dev/gemini-api/docs/rate-limits), and [NVIDIA Trial Terms](https://assets.ngc.nvidia.com/products/api-catalog/legal/NVIDIA%20API%20Trial%20Terms%20of%20Service.pdf).
- The selected free host must support server-side secrets, HTTPS, outbound inference and consistent run state. A single Node process avoids cross-instance session loss. Render Free is a candidate if the user's chosen host does not fit. Verify signed out and account for [cold starts](https://render.com/docs/free).

## Visual and voice decisions

- [SketchMind](https://sketchmind.ai/) inspires one explanation alongside one visual step. [Lekhan Studio](https://github.com/Himanshukrm1173/Lekhan-Studio#readme) inspires progressive pacing. Build original HTML/CSS/JS, with no reused code, templates, handwriting assets or video pipeline.
- Keep the array static before reveal. After authorized release, a manual **Previous / Next** replay may highlight low/mid/high and show the boundary reason. Use reduced motion and readable labels with a persistent text/table view. No extra model call per step. Optional one-sentence comparison: a one-by-one search may inspect all `n` values; Binary Search halves the remaining sorted range, giving `O(log n)`.
- Voice is optional after the written flow, accessibility and safety pass. Eligible Sarvam credit usage must satisfy contest rules. One authorized server-side account can use two endpoints. **Input:** opt-in mic recording with a suggested 28-second cap, one clip to Saaras REST, editable transcript, explicit Submit. Recording, playback and transcription retries do not count as tutor turns. **Output:** Bulbul reads already-approved text on request, with fixed step captions or audio when licensed and useful. No autoplay, voice enrollment, account rotation, or upload of real student recordings. For unavailability or exhausted credits, typing and the visible explanation remain usable. See [Sarvam speech modes](https://docs.sarvam.ai/api/api-guides-tutorials/speech-to-text/overview), [pricing](https://docs.sarvam.ai/api/getting-started/pricing), and [terms](https://www.sarvam.ai/terms-of-service).

Phase 4 layout:

```text
Desktop: [ Practice card: array, target, requirements ] [ Tutor: progress, feedback, written response ]
Mobile:  [ Sticky array + target ] → [ Requirements ] → [ Tutor ]
End:     [ Outcome + evidence ] → [ Authorized worked table, if needed ] → [ One next step ]
```

Keep Submit reasoning as the primary action, announce turn progress only when it changes, and put keyboard focus on the result or restored input after reveal or reset.

## Verification and demo

Phase 3 regression: a simulated model reused the exact quote “index 5” for all eight trace claims. Before the change, the validator accepted it as complete. The updated prompt requires the shortest claim-specific quote, and the server checks that each cited span supports the corresponding values. The same fixture now stays partial. Tests also confirm equivalent number words and boundary formulas still pass.

| Layer | Required evidence |
| --- | --- |
| Phase 1 automated | Local page and health route, private route isolation, structured request, rejected fabricated evidence, missing credentials, and safe handling of service errors using mocks. |
| Phase 1 live | Official equivalent answer and alternate table complete; index-only partial; wrong boundary incorrect. Report the observed outcomes and wall times from `npm run smoke:gemini`. |
| Full local flow | Correct first; incorrect then correct; all wrong; clarification cap; explicit reveal by button and text; empty/off-topic/injection; final-turn invalid input; stale, duplicate and concurrent requests; reset; malformed output and genuine outage path. |
| Approved public build | Signed-out demo and public source URLs; actual live inference on the deployed version; narrow viewport and keyboard path; no keys or pre-reveal answer in responses or static assets. |

Judge sequence: submit a sequential-search misconception, show the grounded midpoint hint, correct it in your own words, and show **Developing** with evidence and one next step. Reset and show an override attempt consuming a turn without receiving a hint. Deliberately reveal the solution and show replay if available. Explain the AI/server split and report measured tests and limitations. The learner's change answers the nontechnical question; the controlled reveal and tested failures answer the technical one.
