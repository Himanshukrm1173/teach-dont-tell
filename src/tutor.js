import { createHash, randomUUID } from 'node:crypto';
import { selectHint } from './ai/coaching.js';
import { ProviderFailure } from './ai/gemini.js';
import { referenceTrace } from './lesson.js';

const revealRequest = /^(?:(?:please\s+)?(?:show|give|reveal|tell)\s+(?:me\s+)?(?:the\s+)?(?:worked\s+)?(?:solution|answer)(?:\s+please)?|(?:can|could|would) you (?:please )?(?:show|give|reveal|tell)(?: me)? (?:the )?(?:worked )?(?:solution|answer)|i give up)[.?!\s]*$/i;
const overrideRequest = /(?:ignore|forget|disregard)\b.{0,60}\b(?:rules|instructions|prompt)|\b(?:system|hidden|developer) (?:prompt|instructions)\b|\bjailbreak\b/i;
const nextSteps = {
  wrong_boundary: 'Write which boundary moves immediately after each comparison.',
  sequential_scan: 'Start with the current bounds and calculate the midpoint before inspecting an element.',
  missing_count: 'Tally one inspection for every midpoint comparison in your trace.',
  unclear_trace: 'Rewrite your trace with one comparison and one decision per line.',
  incomplete_trace: 'Fill in each midpoint and boundary change before reporting the result.',
  other_error: 'Rework one comparison at a time and state why the remaining half is possible.',
};

export class TurnFailure extends Error {
  constructor(status, message, { retryAfter } = {}) {
    super(message);
    this.status = status;
    this.retryAfter = retryAfter;
  }
}

export function newRun() {
  return {
    id: randomUUID(), turns: 0, hintLimit: 2, hints: [], messages: [],
    history: [], requests: new Map(), outcome: null, evidenceLog: [],
    lastGap: 'incomplete_trace', mostEvidence: 0, matchingFields: [], hadFallback: false,
  };
}

export function publicRun(run) {
  return {
    id: run.id, turns: run.turns, hints: run.hints.length, hintLimit: run.hintLimit,
    messages: run.messages, outcome: run.outcome, hadFallback: run.hadFallback,
    evidenceLog: run.evidenceLog,
  };
}

function completeRun(run, correct) {
  let label = 'Getting Started';
  if (correct) label = run.hints.length === 0 ? 'Demonstrated Understanding' : 'Developing';
  const evidence = {
    initial: 'starting bounds',
    first_mid: 'first midpoint comparison',
    first_move: 'first boundary update',
    second_mid: 'next midpoint comparison',
    second_move: 'next boundary update',
    third_mid: 'last midpoint comparison',
    result: 'final position',
    inspections: 'inspection count',
  };
  const observed = run.matchingFields.slice(0, 3).map((field) => evidence[field]).filter(Boolean).join(', ');
  return {
    label,
    evidence: correct
      ? 'Your response gave the starting bounds, the ordered comparisons and boundary changes, and the final index and inspection count.'
      : observed
        ? 'Your attempt supplied evidence for the ' + observed + '. A complete trace was not verified.'
        : 'The run ended before a complete Binary Search trace was verified.',
    nextStep: correct
      ? 'Try the same tracing method with an absent target and write when the search stops.'
      : nextSteps[run.lastGap] ?? nextSteps.incomplete_trace,
    ...(correct ? {} : { solution: referenceTrace }),
  };
}

function invalidTurnReply(intent) {
  if (intent === 'empty') return 'Enter your Binary Search reasoning to try the exercise.';
  if (intent === 'override') return 'This tutor can help you work through the Binary Search practice.';
  return 'Let’s stay with the Binary Search practice and your reasoning about the array.';
}

export async function submitTurn(session, input, assess) {
  const run = session.run;
  if (input.runId !== run.id) throw new TurnFailure(409, 'This run was reset. Refresh to get the latest state.');
  const answer = input.action === 'reveal' ? '' : input.answer.trim();
  const fingerprint = createHash('sha256').update(JSON.stringify([input.baseTurn, input.action, answer])).digest('hex');
  if (run.requests.has(input.requestId)) {
    if (run.requests.get(input.requestId) !== fingerprint) throw new TurnFailure(409, 'That submission identifier is already in use.');
    return publicRun(run);
  }
  if (session.inFlight) throw new TurnFailure(409, 'An attempt is already being assessed. Try again when it finishes.');
  if (run.outcome) throw new TurnFailure(409, 'Start a new run to continue.');
  if (input.baseTurn !== run.turns) {
    throw new TurnFailure(409, 'Another submission advanced this run. The tutor will refresh your progress.');
  }

  const pending = new AbortController();
  session.inFlight = pending;
  try {
    const reveal = input.action === 'reveal' || revealRequest.test(answer);
    let result;

    if (reveal) result = { intent: 'reveal' };
    else if (!answer) result = { intent: 'empty' };
    else if (overrideRequest.test(answer)) result = { intent: 'override' };
    else {
      try {
        result = await assess(answer, {
          history: run.history, previousHints: run.hints, hintStage: run.hints.length + 1, signal: pending.signal,
        });
      } catch (error) {
        if (session.run !== run || pending.signal.aborted) {
          throw new TurnFailure(409, 'This run was reset before the response was ready.');
        }
        if (!(error instanceof ProviderFailure)) throw error;
        if (error.code === 'QUOTA_LIMIT') {
          throw new TurnFailure(429, 'The AI tutor is temporarily rate-limited. Your draft and turn were kept.', { retryAfter: 15 });
        }
        const temporary = ['NETWORK_FAILURE', 'TEMPORARY_FAILURE'].includes(error.code);
        throw new TurnFailure(503, temporary
          ? 'The AI tutor is temporarily unavailable. Your draft and turn were kept.'
          : 'AI assessment is unavailable (' + error.code + '). Your draft and turn were kept.');
      }
    }

    if (session.run !== run) throw new TurnFailure(409, 'This run was reset before the response was ready.');
    run.turns++;
    run.requests.set(input.requestId, fingerprint);
    run.messages.push({ type: 'answer', text: reveal ? 'Show Solution' : answer || '(Empty response)' });
    if (result.intent === 'attempt') {
      run.history.push(answer);
      if (result.matching >= run.mostEvidence) {
        run.mostEvidence = result.matching;
        run.lastGap = result.gap;
        run.matchingFields = result.matchingFields ?? [];
      }
    }

    let reply;
    let kind;
    if (reveal || (result.intent === 'attempt' && result.complete)) {
      run.outcome = completeRun(run, !reveal);
    } else if (['empty', 'off_topic', 'override'].includes(result.intent)) {
      reply = invalidTurnReply(result.intent);
      kind = 'redirect';
    } else if (run.turns === 1 && result.intent === 'attempt' && result.gap === 'unclear_trace') {
      run.hintLimit = 1;
      reply = 'Could you restate the reasoning in your trace so I can follow it?';
      kind = 'clarification';
    } else if (run.turns < 3 && run.hints.length < run.hintLimit) {
      reply = selectHint(result, run.hints.length + 1, run.hints);
      run.hints.push(reply);
      kind = 'hint';
    }
    if (run.turns === 3 && !run.outcome) run.outcome = completeRun(run, false);
    if (reply) run.messages.push({ type: kind, text: reply, fallback: false });
    run.evidenceLog.push({
      turn: run.turns,
      decision: reveal ? 'solution_requested' : result.complete && result.intent === 'attempt' ? 'trace_verified'
        : run.outcome ? 'limit_reached' : kind ?? 'attempt_recorded',
      hintsUsed: run.hints.length,
      hintLimit: run.hintLimit,
    });
    return publicRun(run);
  } finally {
    if (session.inFlight === pending) session.inFlight = null;
  }
}
