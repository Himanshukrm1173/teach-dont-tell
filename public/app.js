import { installVisualLab } from './visual-lab.js?v=1';
import { installDiagnostic, questions } from './diagnostic.js?v=7';
import { createGuide, searchSketch } from './guide.js?v=7';
import { readAloud, setupRecording, stopReading } from './voice.js?v=7';

const byId = (id) => document.getElementById(id);
const form = byId('attempt-form');
const answer = byId('answer');
const submit = byId('submit');
const reveal = byId('reveal');
const reset = byId('reset');
const messages = byId('messages');
const outcome = byId('outcome');
const errorBox = byId('error');
const providerNote = byId('provider-note');
const turnTrack = [...byId('turn-track').children];
const practice = byId('practice');
const guideSection = byId('guide');
const visual = byId('visual-panel');
const wideLayout = matchMedia('(min-width: 781px)');
const visualHome = visual.parentElement;
const dictate = byId('dictate');
const recording = setupRecording({ mic: dictate, transcribe: byId('transcribe-clip'),
  discard: byId('discard-clip'), input: answer, status: byId('voice-status') });
let state;
let pending = false;
let retry;
const historyKey = 'teach-dont-tell.run-summaries.v1';
const historyPanel = byId('run-history');
const historyItems = byId('history-items');
const clearHistory = byId('clear-history');
const dateFormat = new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' });
let runHistory = { last: null, items: [] };
try {
  const stored = JSON.parse(sessionStorage.getItem(historyKey));
  if (Array.isArray(stored?.items)) runHistory = stored;
} catch {
  // History can still work in memory when browser storage is blocked.
}

function element(tag, text) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  return node;
}

function renderHistory() {
  historyItems.replaceChildren();
  for (const item of runHistory.items) {
    const row = element('li');
    row.append(element('strong', 'Binary Search · Target 31'), element('span', item.label),
      element('small', item.turns + ' of 3 turns · ' + item.hints + (item.hints === 1 ? ' hint' : ' hints') + ' · ' + item.time));
    historyItems.append(row);
  }
  byId('history-count').textContent = String(runHistory.items.length);
  byId('history-empty').hidden = runHistory.items.length > 0;
  clearHistory.hidden = !runHistory.items.length;
}

function saveHistory() {
  try {
    sessionStorage.setItem(historyKey, JSON.stringify(runHistory));
  } catch {
    // The open page still holds the summaries.
  }
  renderHistory();
}

function rememberOutcome(run) {
  if (runHistory.last === run.id) return;
  runHistory.last = run.id;
  runHistory.items = [{ label: run.outcome.label, turns: run.turns, hints: run.hints,
    time: dateFormat.format(new Date()) }, ...runHistory.items].slice(0, 15);
  saveHistory();
}

byId('history-link').addEventListener('click', () => { historyPanel.open = true; });
clearHistory.addEventListener('click', () => {
  runHistory.items = [];
  saveHistory();
  historyPanel.querySelector('summary').focus();
});
renderHistory();

function openPractice(focus = true) {
  stopReading();
  guideSection.hidden = true;
  practice.hidden = false;
  reveal.hidden = false;
  if (!state?.run?.outcome) setVisual();
  else placeVisual();
  if (focus) byId('tutor-title').focus();
}

function setVisual(content) {
  if (!content) {
    content = element('div');
    content.className = 'lesson-diagram visual-preview';
    content.append(element('h3', 'Binary Search visualizer'),
      element('p', 'Use the array above to work out your trace. The exact replay appears when the worked solution is revealed.'));
  }
  visual.replaceChildren(content);
  visual.hidden = false;
  placeVisual();
}

function placeVisual() {
  const anchor = wideLayout.matches ? visualHome.querySelector('.tasks')?.previousElementSibling
    : practice.hidden ? byId('guide-body') : outcome;
  if (anchor && anchor !== visual && visual.nextElementSibling !== anchor) anchor.before(visual);
}

wideLayout.addEventListener('change', placeVisual);

const guide = createGuide({ onPractice: openPractice, onCheckpoint: () => {
  recording.cancel();
  guideSection.hidden = false;
  practice.hidden = true;
  reveal.hidden = true;
}, readAloud, stopReading, setVisual });

function control(label, handler, className = 'secondary') {
  const button = element('button', label);
  button.type = 'button';
  button.className = className;
  button.addEventListener('click', handler);
  return button;
}

async function api(path, data) {
  const res = await fetch(path, data === undefined ? {} : {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data),
  });
  if (!res.headers.get('content-type')?.startsWith('application/json')) throw new Error('Could not reach the tutor.');
  const body = await res.json();
  if (!res.ok) {
    const error = new Error(body.error ?? 'Request failed.');
    error.status = res.status;
    throw error;
  }
  return body;
}

function pushMessage(message) {
  const li = element('li');
  li.className = message.type;
  const label = {
    answer: 'You', hint: 'Tutor hint', clarification: 'Tutor clarification', redirect: 'Tutor',
  }[message.type];
  li.append(element('strong', message.fallback ? label + ' · limited fallback' : label), element('p', message.text));
  if (message.type === 'hint' || message.type === 'clarification') {
    const reactions = element('div');
    reactions.className = 'reactions';
    reactions.setAttribute('role', 'group');
    reactions.setAttribute('aria-label', 'React to tutor feedback');
    for (const [emoji, title] of [['👍', 'Helpful'], ['🤔', 'Still thinking']]) {
      const choice = control(emoji, () => {
        const selected = choice.getAttribute('aria-pressed') === 'true';
        for (const sibling of reactions.children) sibling.setAttribute('aria-pressed', 'false');
        choice.setAttribute('aria-pressed', String(!selected));
      }, 'reaction');
      choice.setAttribute('aria-label', title);
      choice.setAttribute('aria-pressed', 'false');
      reactions.append(choice);
    }
    li.append(reactions);
  }
  messages.append(li);
}

function solutionReplay(steps) {
  const figure = element('section');
  figure.className = 'lesson-diagram solution-replay';
  const heading = element('h4', 'Replay the search');
  const drawing = searchSketch();
  const array = document.querySelector('.desktop-context .array').cloneNode(true);
  array.setAttribute('aria-label', 'Array and zero-based indexes for this step');
  const details = element('div');
  details.setAttribute('aria-live', 'polite');
  const bounds = element('p');
  bounds.className = 'replay-bounds';
  const decision = element('p');
  details.append(bounds, decision);
  const actions = element('div');
  actions.className = 'actions';
  const voiceStatus = element('p');
  voiceStatus.className = 'small voice-message';
  voiceStatus.setAttribute('role', 'status');
  let current = 0;

  function showStep(index) {
    stopReading();
    voiceStatus.textContent = '';
    current = index;
    const step = steps[index];
    const following = steps[index + 1];
    drawing.draw({ size: array.children.length, low: step.low, mid: step.mid, high: step.high,
      keep: following ? (following.low > step.low ? 'right' : 'left') : undefined });
    for (const [position, cell] of Array.from(array.children).entries()) {
      const inRange = position >= step.low && position <= step.high;
      const discarded = following && (position < following.low || position > following.high);
      const markers = [];
      if (position === step.low) markers.push('low');
      if (position === step.mid) markers.push('mid');
      if (position === step.high) markers.push('high');
      cell.dataset.state = position === step.mid ? 'midpoint' : !inRange ? 'gone' : discarded ? 'discard' : 'active';
      const value = cell.firstElementChild.textContent;
      cell.setAttribute('aria-label', 'Index ' + position + ', value ' + value +
        (markers.length ? ', ' + markers.join(', ') : '') +
        (!inRange ? ', out of range' : discarded ? ', discarded next' : ''));
    }
    bounds.textContent = 'Step ' + (index + 1) + ' of ' + steps.length + ' · Low ' + step.low + ' · Mid ' + step.mid + ' · High ' + step.high;
    const value = 'Middle value ' + step.value + '. ';
    decision.textContent = value + step.move[0].toUpperCase() + step.move.slice(1) + (step.move.endsWith('.') ? '' : '.');
    const focused = document.activeElement;
    previous.disabled = index === 0;
    next.disabled = index === steps.length - 1;
    if (focused === previous && previous.disabled) next.focus();
    if (focused === next && next.disabled) previous.focus();
  }

  const previous = control('Previous', () => showStep(current - 1));
  const next = control('Next', () => showStep(current + 1), 'primary');
  const listen = control('Listen', () => readAloud(bounds.textContent + '. ' + decision.textContent, voiceStatus));
  actions.append(previous, listen, next);
  figure.append(heading, drawing.canvas, array, details, actions, voiceStatus);
  showStep(0);
  return figure;
}

function showOutcome(result) {
  outcome.replaceChildren();
  const title = element('h3', result.label);
  title.id = 'outcome-label';
  title.tabIndex = -1;
  outcome.append(title, element('p', result.evidence));

  if (result.solution) {
    setVisual(solutionReplay(result.solution));
    const table = element('table');
    table.className = 'trace';
    table.append(element('caption', 'Worked solution'));
    const head = table.createTHead().insertRow();
    for (const label of ['Low', 'High', 'Mid', 'Value', 'Decision']) {
      const th = element('th', label);
      th.scope = 'col';
      head.append(th);
    }
    const body = table.createTBody();
    for (const step of result.solution) {
      const row = body.insertRow();
      for (const value of [step.low, step.high, step.mid, step.value, step.move]) row.insertCell().textContent = String(value);
    }
    const explanation = element('p',
      'Linear search can check all n values. On sorted data, Binary Search roughly halves the remaining range at each comparison.');
    explanation.className = 'small';
    outcome.append(table, element('p', 'Middle elements inspected: ' + result.solution.length), explanation);
  }
  const next = element('p');
  next.append(element('strong', 'Next step. '), document.createTextNode(result.nextStep));
  outcome.append(next);
  outcome.hidden = false;
}

const evidenceLabels = Object.freeze({
  clarification: 'Clarification requested',
  hint: 'Hint given',
  redirect: 'Redirected to the exercise',
  trace_verified: 'Trace verified',
  solution_requested: 'Solution requested',
  limit_reached: 'Turn limit reached',
  attempt_recorded: 'Attempt recorded',
});

function renderEvidence(run) {
  const list = byId('evidence-events');
  const events = run.evidenceLog ?? [];
  if (list.dataset.run === run.id && list.childElementCount === events.length) return;
  list.dataset.run = run.id;
  list.replaceChildren(...events.map((event) =>
    element('li', 'Turn ' + event.turn + ': ' + (evidenceLabels[event.decision] ?? 'Attempt recorded') +
      ' · ' + event.hintsUsed + '/' + event.hintLimit + ' hints used')
  ));
  byId('evidence-empty').hidden = events.length > 0;
}

function render() {
  const run = state?.run;
  answer.readOnly = pending;
  submit.disabled = !run || pending || Boolean(run.outcome);
  dictate.disabled = submit.disabled;
  reveal.disabled = submit.disabled;
  reset.disabled = !run || pending;
  const hasHint = run?.messages.at(-1)?.type === 'hint';
  submit.textContent = pending ? 'Thinking…' : hasHint ? 'Try again' : 'Send trace';
  form.setAttribute('aria-busy', String(pending));
  if (!run) return;
  renderEvidence(run);
  byId('coding-submit').disabled = asking;
  if (run.evidenceLog?.some((event) => event.decision === 'trace_verified')) guide.record([1, 3]);

  const progress = byId('progress');
  const copy = run.turns + ' of 3 turns used · ' + run.hints + ' of ' + run.hintLimit + ' hints used';
  if (progress.textContent !== copy) progress.textContent = copy;
  turnTrack.forEach((segment, index) => segment.classList.toggle('used', index < run.turns));
  const setupNeeded = state.provider !== 'configured';
  providerNote.hidden = !setupNeeded && !run.hadFallback;
  const notice = setupNeeded
    ? 'AI feedback is unavailable until a Free-tier provider is configured. You can still use the guided lesson, quick checks, or worked solution.'
    : run.hadFallback ? 'The provider was temporarily unavailable during this run. Limited fallback feedback was used.' : '';
  if (providerNote.textContent !== notice) providerNote.textContent = notice;

  // Append new messages so assistive technology does not reread the full conversation.
  if (messages.dataset.run !== run.id) {
    messages.replaceChildren();
    messages.dataset.run = run.id;
    outcome.hidden = true;
  }
  for (const message of run.messages.slice(messages.children.length)) pushMessage(message);

  form.hidden = Boolean(run.outcome);
  reveal.hidden = practice.hidden;
  byId('chat-opening').hidden = run.messages.length > 0 || Boolean(run.outcome);
  if (run.outcome && outcome.hidden) {
    showOutcome(run.outcome);
    rememberOutcome(run);
  }
  if (!run.outcome) outcome.hidden = true;
}

async function update(path, data, { clear = false } = {}) {
  pending = true;
  errorBox.hidden = true;
  render();
  try {
    state = await api(path, data);
    if (clear) {
      answer.value = '';
      retry = undefined;
    }
    return true;
  } catch (error) {
    if (error.status === 409) {
      try {
        state = await api('/api/run');
      } catch {
        // The original error still explains why the attempt could not advance.
      }
    }
    errorBox.textContent = error.message;
    errorBox.hidden = false;
    return false;
  } finally {
    pending = false;
    render();
  }
}

async function sendTurn(action) {
  if (pending || !state?.run || state.run.outcome) return;
  recording.cancel();
  stopReading();
  const draft = action === 'submit' ? answer.value : '';
  if (!retry || retry.answer !== draft || retry.action !== action ||
      retry.runId !== state.run.id || retry.baseTurn !== state.run.turns) {
    retry = { runId: state.run.id, baseTurn: state.run.turns, requestId: crypto.randomUUID(), answer: draft, action };
  }
  if (await update('/api/turn', retry, { clear: true })) {
    if (state.run.outcome) byId('outcome-label')?.focus();
    else answer.focus();
  } else if (!state?.run.outcome && action === 'submit') {
    answer.focus();
  }
}

const codingPanel = byId('coding-help');
const codingInput = byId('coding-question');
const codingSend = byId('coding-submit');
const codingStatus = byId('coding-status');
const codingMic = byId('coding-mic');
const codingRecording = setupRecording({ mic: codingMic, transcribe: byId('coding-transcribe'),
  discard: byId('coding-discard'), input: codingInput, status: byId('coding-voice-status') });
codingPanel.addEventListener('toggle', () => {
  if (!codingPanel.open) codingRecording.cancel();
});
codingMic.addEventListener('click', () => recording.cancel());
dictate.addEventListener('click', () => codingRecording.cancel());
let asking = false;
byId('coding-prompts').addEventListener('click', (event) => {
  const item = event.target.closest('button');
  if (!item || asking) return;
  codingInput.value = item.textContent;
  codingInput.focus();
  if (state?.run) byId('coding-form').requestSubmit(codingSend);
});
byId('coding-link').addEventListener('click', () => {
  codingPanel.open = true;
  codingInput.focus({ preventScroll: true });
});
byId('coding-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  if (!state?.run || asking) return;
  const question = codingInput.value.trim();
  if (!question) return;
  asking = true;
  codingRecording.cancel();
  codingMic.disabled = true;
  codingInput.readOnly = true;
  codingSend.disabled = true;
  codingStatus.textContent = 'Thinking…';
  const log = byId('coding-messages');
  const append = (title, content, type) => {
    const row = element('li');
    row.className = type;
    row.append(element('strong', title), element('p', content));
    log.append(row);
  };
  try {
    const response = await api('/api/ask', { question });
    append('You', question, 'answer');
    append('Coding tutor', response.answer, 'hint');
    while (log.children.length > 12) log.firstElementChild.remove();
    codingInput.value = '';
    codingStatus.textContent = '';
  } catch (error) {
    if (error.status === 409) {
      try { state = await api('/api/run'); render(); } catch { /* Keep the draft. */ }
    }
    codingStatus.textContent = error.message;
  } finally {
    asking = false;
    codingMic.disabled = false;
    codingInput.readOnly = false;
    codingSend.disabled = !state?.run;
  }
});

answer.addEventListener('keydown', (event) => {
  if (event.isComposing || event.repeat || event.key !== 'Enter' ||
      !(event.ctrlKey || event.metaKey) || event.altKey || event.shiftKey || submit.disabled) return;
  event.preventDefault();
  form.requestSubmit(submit);
});

form.addEventListener('submit', (event) => {
  event.preventDefault();
  if (practice.hidden) openPractice();
  void sendTurn('submit');
});
reveal.addEventListener('click', () => { void sendTurn('reveal'); });
reset.addEventListener('click', async () => {
  if (pending || !state?.run) return;
  recording.cancel();
  stopReading();
  if (await update('/api/reset', { runId: state.run.id }, { clear: true })) {
    practice.hidden = true;
    reveal.hidden = true;
    guide.reset(true);
  }
});
installVisualLab({ request: (data) => api('/api/visual-explain', data) });
guide.reset();
let learningStart = () => {};
const plan = byId('learning-plan');
byId('plan-start').addEventListener('click', () => learningStart());
installDiagnostic({ onResult: (result, focus) => {
  plan.hidden = false;
  byId('plan-title').textContent = result.level;
  byId('plan-summary').textContent = result.score + ' of 6 correct. ' + (result.missed.length
    ? 'Review these ideas first, then try the trace.' : 'Move straight to the trace, then try an unfamiliar example.');
  byId('plan-gaps').replaceChildren(...result.missed.map(i => {
    const idea = questions[i];
    const row = element('li');
    row.append(element('strong', idea.topic + ': '), document.createTextNode(idea.explanation));
    return row;
  }));
  const firstConcept = result.missed.map(i => questions[i].slide).find(i => i !== undefined);
  const button = byId('plan-start');
  button.textContent = result.score <= 2 ? 'Start from the basics' : firstConcept !== undefined
    ? 'Review my first gap' : result.missed.length ? 'Try the trace with these notes' : 'Start the trace challenge';
  learningStart = result.score <= 2 ? () => guide.startAt(0) : firstConcept !== undefined
    ? () => guide.startAt(firstConcept) : () => openPractice();
  if (focus) byId('plan-title').focus();
}});
void update('/api/run').then((loaded) => {
  if (loaded && state.run.turns > 0) openPractice(false);
});
