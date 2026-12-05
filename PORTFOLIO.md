# Teach, Don’t Tell • post-contest hardening

This is a separate copy of the Binary Search tutor’s hosted source, not the contest entry or a new leaderboard submission. It incorporates the Vercel entrypoint fix from the reviewed preview. Nothing here was pushed or deployed.

## Run locally

Requires Node.js 22 or newer; no npm dependencies.

    npm test
    npm start

Open http://127.0.0.1:4173/. Tests use an injected assessment stub and never call Gemini. For live AI, configure GEMINI_API_KEY and GEMINI_FREE_TIER_CONFIRMED=1 in a private environment only after verifying the provider tier, terms and audience. Use synthetic practice inputs; do not send real learner information. Public hosting requires an exact HTTPS PUBLIC_ORIGIN. Never put keys in this source bundle.

## What changed

- Public writes require the exact Origin. Obvious emails and phone numbers are rejected before a model call or turn consumption; the draft remains. This is a limited contact-info filter, not a full privacy guarantee.
- Recording is disabled by default on both the page and server. ENABLE_VOICE_INPUT=1 opts in only after the operator verifies that provider and audience rules permit voice. Typed practice remains available.
- The chat uses an accessible log for new messages, and the composer tells learners which provider sees text. The app serves short-lived cache headers for static CSS and JS only; lessons, session state and health are not cached.
- Thirteen local HTTP regression cases exercise real routing, cookies and tutor-state transitions with deterministic provider responses. The tested cases include wrong→correct, index-only, explicit reveal, neutral clarification, invalid turns and retries. Provider rate limits and outages now preserve the draft and attempt budget rather than using heuristic grading; explicit reveal still works without the provider.

- Run evidence shows bounded server decisions and budgets, with no additional hints, model payloads, or learner text in the evidence log. It resets with the run.

## What the score screenshots actually show

The leaderboard snapshot shows 97.12, 96.91 and 96.79 for the first three entries. The other snapshot shows rank #36/161 for the account that was open but “Submission Attempts: 0/2” and “No analysis attempts yet.” The account’s score, per-axis weights and evaluator feedback are not visible; these screenshots do not establish a rank or score for this repo.

| AI criterion | Evidence in this copy |
| --- | --- |
| Code Quality | Small isolated privacy helper and independently testable HTTP handlers |
| Security | Exact write origin, Secure/HttpOnly session cookie, contact-info gate, voice disabled by default |
| Efficiency | Dependency-free server, bounded request payloads, cacheable static assets |
| Testing | Reproducible HTTP tests and explicit mocked-provider scope |
| Accessibility | Labeled composer, polite conversation log; no formal browser accessibility audit |
| Problem Statement Alignment | Tests preserve correct-first, hint, clarification, reveal and three-turn behavior |

## Competitor benchmark and scoring hypotheses

A public comparison was made against TraceCraft AI, which appeared at 96.41 (#6) in the provided snapshot. Rubric weights and private evaluator feedback were not visible. The following are hypotheses, not an estimate of excluded or awarded points.

| Observed implementation | Why it could matter | Original change in this copy |
| --- | --- | --- |
| Mathematical verification alongside model output | Problem alignment: a plausible answer should not outrank demonstrated reasoning | Require separately quoted, chronological midpoint/value evidence |
| Explicit state transitions and judge-visible telemetry | Testing and clarity: reviewers can reproduce hint and turn rules instead of trusting screenshots | Bounded Run evidence panel plus retry/reset HTTP coverage |
| Signed cookie and per-instance locking | Reliability and security: survives a restart, though signing alone does not prevent replay | Keep strict server-owned state; shared durable state remains a future task |

Six grading-evidence fixtures directly exercise the actual validation functions, in addition to thirteen HTTP and state tests. No competitor source was reused. A live provider run on this exact revision is still needed to measure how often correct learner answers are accepted.

## Remaining risks

Sessions and rate limits are still in process memory, so instance replacement or serverless scale-out can lose a run. Before broader production use, use an approved shared session store with TTL and atomic turn updates; verify two-instance behavior, provider timeouts, and quota. Also run keyboard and screen-reader checks in a real browser and a synthetic hosted Gemini run on this exact revision. The keyboard shortcut is advertised in HTML; a visual keyboard run could not be completed because the browser could not reach the local preview. No ranking or score increase is claimed.
