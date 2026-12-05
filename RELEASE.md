# Phase 6 release checklist

The review build runs at [the local preview](http://127.0.0.1:4173/). Public release requires eligible provider access, an approved free host, confirmation of the official build window, and explicit approval to publish.

## Local checks

| Check | Observed result |
| --- | --- |
| `npm test` | 30 passed, 0 failed, 0 skipped. Covers the tutoring rules, retry and reset behavior, provider simulations, and three release configuration checks. |
| `npm run smoke:tutor` | 4/4 passed on Gemini 3.1 Flash-Lite using the owner-confirmed Free-tier project. Equivalent prose 2,753 ms, equivalent table 3,577 ms, index-only 1,179 ms, wrong boundary 5,981 ms. |
| Live localhost practice | A wrong boundary move got one hint in 1,481 ms. The corrected trace earned **Developing** in 5,111 ms. Neither response revealed the solution or used fallback. |
| Local preview | Started with `npm start` on loopback. Phase 6 health route reports the current provider configuration. |
| Secrets | Git ignores `.env` and `.env.sarvam`. |

## Before publishing

1. Confirm the Gemini Developer API project's Free tier, active quota, and applicable terms in Google AI Studio. Set the server-side `GEMINI_API_KEY` and `GEMINI_FREE_TIER_CONFIRMED=1` after confirming. This flag records the account owner's check. Pass `npm run smoke:tutor` and record the four fixture outcomes and timings.
2. Confirm the official build window and the free host. It needs a Node process with in-memory sessions, secret environment variables, HTTPS, and outbound API access. Review the build, then authorize the event-time commit, public source, and demo deployment.
3. Configure the approved host to run `npm start` with `HOST=0.0.0.0`, the host-assigned `PORT`, and the exact HTTPS demo address in `PUBLIC_ORIGIN`. Configure Gemini credentials as server secrets. Verify the proxy preserves the public Host and check how requests from different learners share rate-limit budgets. Public sessions use a Secure cookie and the request origin must match the configured address.
4. Open the source and no-login demo from a signed-out browser. Verify a live incorrect → hint → correct run and record the outcome and latency. Recheck reveal, reset, and a narrow viewport. Verify the two links and rehearse the [judge walkthrough](REVIEW.md) before requesting approval to submit once.
