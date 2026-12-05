const checks = [
  {
    prompt: 'Why do we need an ascending array before using Binary Search?',
    options: ['It makes every midpoint equal to the target.', 'It tells us where smaller and larger values can be.', 'It keeps low and high from changing.'],
    correct: 1,
    reason: 'Ascending order lets a comparison tell us which half can still contain the target.',
  },
  {
    prompt: 'How do you find the middle index of the current range?',
    options: ['Add the current bounds, divide by two, and round down.', 'Average the values held at the two bounds.', 'Halve the original array length each time.'],
    correct: 0,
    reason: 'Use the current low and high indexes, not the values stored there.',
  },
  {
    prompt: 'The midpoint value is greater than the target. Which half can you discard?',
    options: ['The left half.', 'Both halves.', 'The right half.'],
    correct: 2,
    reason: 'Values to the right are even larger, so the smaller target can only be to the left.',
  },
  {
    prompt: 'The midpoint value is below the target. How should the bounds change?',
    options: ['Move high to one before mid.', 'Move low to one after mid.', 'Move low to mid and check it again.'],
    correct: 1,
    reason: 'Move low past the midpoint. It has already been checked and is too small.',
  },
  {
    prompt: 'Low has passed high without a match. What does that tell you?',
    options: ['The target is absent.', 'Check the midpoint again.', 'Restart with the original range.'],
    correct: 0,
    reason: 'Crossed bounds mean no candidates remain. A match would also end the search.',
  },
];

const slides = [
  {
    title: 'Start with sorted values',
    explanation: 'In an ascending array, values increase from left to right. Knowing which direction holds smaller or larger values is what makes Binary Search possible.',
    range: 'sorted',
    comparison: 'Smaller values are on the left. Larger values are on the right.',
  },
  {
    title: 'Find the middle',
    explanation: 'Low and high mark the first and last positions still in play. Calculate the midpoint by adding the two indexes, dividing by two, and rounding down.',
    range: 'all',
    comparison: 'Inspect the middle of the current range.',
  },
  {
    title: 'Rule out a half',
    explanation: 'A sorted array puts smaller values to the left and larger values to the right. Compare the midpoint value with your target to decide which side can still contain it.',
    range: 'right',
    comparison: 'Midpoint is smaller. Move low one position to the right of mid.',
  },
  {
    title: 'Move the boundary',
    explanation: 'Keep the half that can still hold the target. Move low to mid plus one when the middle value is too small. Move high to mid minus one when it is too large.',
    range: 'right',
    comparison: 'The midpoint was too small. Move low one position to the right of mid.',
  },
  {
    title: 'Know when to stop',
    explanation: 'An equal value means you found the target. If the bounds cross before a match, the search has run out of candidate positions and the target is absent.',
    range: 'empty',
    comparison: 'Low beyond high means the range is empty.',
  },
];

function node(tag, text, className) {
  const result = document.createElement(tag);
  if (text) result.textContent = text;
  if (className) result.className = className;
  return result;
}

function button(label, action, style = 'secondary') {
  const control = node('button', label, style);
  control.type = 'button';
  if (action) control.addEventListener('click', action);
  return control;
}

export function searchSketch() {
  const canvas = node('canvas', '', 'search-sketch');
  canvas.width = 560;
  canvas.height = 132;
  canvas.setAttribute('aria-hidden', 'true');
  const ctx = canvas.getContext('2d');
  const x = (position, size) => 52 + position * (456 / (size - 1));

  function line(points, color, dashed = false) {
    ctx.beginPath();
    ctx.setLineDash(dashed ? [5, 5] : []);
    ctx.strokeStyle = color;
    ctx.moveTo(...points[0]);
    for (const point of points.slice(1)) ctx.lineTo(...point);
    ctx.stroke();
  }

  function draw({ size = 5, low = 0, mid = 2, high = 4, keep, sorted = false }) {
    if (!ctx) return;
    ctx.clearRect(0, 0, 560, 132);
    const ink = '#312370';
    const muted = '#786d9b';
    const active = '#8054e6';
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    line([[x(0, size), 63], [x(size - 1, size), 63]], muted, true);
    if (low <= high) line([[x(low, size), 63], [x(high, size), 63]], active);
    for (let i = 0; i < size; i++) {
      const cx = x(i, size);
      ctx.beginPath();
      ctx.fillStyle = i === mid ? active : (i >= low && i <= high ? '#c6b0f8' : '#bfc0cf');
      ctx.arc(cx, 63, i === mid ? 8 : 4.5, 0, 2 * Math.PI);
      ctx.fill();
    }
    ctx.font = '600 19px system-ui';
    ctx.textAlign = 'center';
    ctx.fillStyle = ink;
    if (sorted) {
      line([[x(0, size), 93], [x(size - 1, size), 93], [x(size - 1, size) - 10, 85]], active);
      ctx.fillText('Values increase →', 280, 122);
    } else if (low > high) {
      ctx.fillText('The search range is empty', 280, 107);
    } else {
      ctx.fillText(low === mid && mid === high ? 'Low = Mid = High' : 'Mid', x(mid, size), 23);
      line([[x(mid, size), 29], [x(mid, size), 49], [x(mid, size) - 5, 43]], ink);
      if (low !== high) {
        line([[x(low, size), 83], [x(low, size), 96], [x(high, size), 96], [x(high, size), 83]], active);
        ctx.fillText('Current range', (x(low, size) + x(high, size)) / 2, 122);
      }
      if (keep === 'left' || keep === 'right') {
        const direction = keep === 'left' ? -1 : 1;
        const start = x(mid, size) + direction * 16;
        const end = x(keep === 'left' ? low : high, size);
        line([[start, 40], [end, 40], [end - direction * 8, 34]], active);
      }
    }
  }
  return { canvas, draw };
}

export function createGuide({ onPractice, onCheckpoint, readAloud, stopReading, setVisual }) {
  const section = document.getElementById('guide');
  const stage = document.getElementById('guide-stage');
  const title = document.getElementById('guide-title');
  const description = document.getElementById('guide-description');
  const body = document.getElementById('guide-body');
  const skip = document.getElementById('skip-guide');
  const checkpoints = [...document.querySelectorAll('.checkpoint-list li')];
  const progress = document.getElementById('checkpoint-progress');
  const key = 'teach-dont-tell.checkpoints.v2';
  const completed = new Set();
  try {
    const checked = JSON.parse(sessionStorage.getItem(key));
    if (Array.isArray(checked)) {
      for (const id of checked) if (Number.isInteger(id) && id >= 0 && id < checks.length) completed.add(id);
    }
  } catch { /* Keep in-page progress if storage is unavailable. */ }
  function record(ids) {
    for (const id of ids) completed.add(id);
    try { sessionStorage.setItem(key, JSON.stringify([...completed])); } catch { /* In-page progress still works. */ }
    updateChecklist();
  }
  const firstUnfinished = () => checks.findIndex((_, i) => !completed.has(i));
  const marks = checkpoints.map((item, i) => {
    const mark = node('span', '', 'checkpoint-mark');
    mark.setAttribute('aria-hidden', 'true');
    const heading = item.querySelector('strong');
    heading.replaceWith(button(heading.textContent, () => question(i), 'text-button checkpoint-entry'));
    item.prepend(mark);
    return mark;
  });
  let step;

  function screen(stageText, heading, text, focus = true) {
    stopReading();
    setVisual();
    stage.textContent = stageText;
    title.textContent = heading;
    description.textContent = text;
    description.hidden = !text;
    body.replaceChildren();
    document.getElementById('start-checkpoints').hidden = stageText !== 'Welcome to the lesson';
    if (focus) title.focus();
  }

  function reset(focus = false) {
    section.hidden = false;
    skip.hidden = false;
    updateChecklist();
    screen('Welcome to the lesson', 'Hi! 👋 Let’s learn Binary Search', 'What do you already know? Pick a starting point. I’ll explain the five ideas with visuals, then we’ll check what you understood.', focus);
    const preview = node('div', '', 'lesson-diagram visual-preview');
    const range = node('div', '', 'generic-range');
    range.dataset.keep = 'all';
    range.setAttribute('aria-hidden', 'true');
    for (const position of ['Low', '·', 'Mid', '·', 'High']) range.append(node('span', position));
    const drawing = searchSketch();
    drawing.draw({});
    preview.append(node('h3', 'Binary Search visualizer'), drawing.canvas, range, node('p', 'Start the lesson to watch the range change as you compare the midpoint.'));
    setVisual(preview);
    const label = node('label', 'Your Binary Search experience');
    label.htmlFor = 'knowledge-level';
    const select = node('select');
    select.id = label.htmlFor;
    for (const [value, text] of [
      ['', 'Choose your starting point'],
      ['midpoint', 'New to Binary Search'],
      ['direction', 'Know the idea; boundary moves are tricky'],
      ['stop', 'Can trace a search'],
    ]) {
      const option = node('option', text);
      option.value = value;
      select.append(option);
    }
    const begin = button('Start visual lesson', () => showSlide(0, {
      midpoint: 'We’ll start with the basics and walk through each decision.',
      direction: 'Watch which side stays in play as the midpoint comparison changes.',
      stop: 'Review each rule and look for the two ways a search can end.',
    }[select.value]), 'primary');
    begin.disabled = true;
    select.addEventListener('change', () => { begin.disabled = !select.value; });
    body.append(label, select, begin);
  }

  function updateChecklist() {
    checkpoints.forEach((item, index) => {
      const done = completed.has(index);
      item.dataset.done = String(done);
      marks[index].textContent = done ? '✓' : String(index + 1);
      marks[index].title = done ? 'Completed' : 'To do';
      const entry = item.querySelector('.checkpoint-entry');
      entry.setAttribute('aria-label', entry.textContent + (done ? ', completed' : ', not yet checked'));
    });
    progress.value = completed.size;
    document.getElementById('checkpoint-total').textContent = completed.size + ' of 5 checked';
  }

  function question(index = firstUnfinished()) {
    onCheckpoint();
    if (index === -1) {
      screen('Checkpoints complete', 'Try a new example', 'Apply the method without a hint. Sorted list: [2, 7, 11, 16, 21]. Target: 10.');
      const feedback = node('p', '', 'check-result');
      feedback.setAttribute('role', 'status');
      const choices = node('div', '', 'guide-choices');
      for (const [choice, correct] of [['Found at index 1', false], ['Not found when low passes high', true], ['Found at index 2', false]]) {
        choices.append(button(choice, () => {
          feedback.textContent = correct ? 'Correct. No positions remain after the bounds cross.' : 'Try tracing the midpoint comparisons on this new list.';
        }));
      }
      body.append(choices, feedback, button('Return to trace', onPractice, 'primary'));
      return;
    }
    const check = checks[index];
    screen('Checkpoint ' + (index + 1) + ' of ' + checks.length, check.prompt, '');
    const group = node('div', '', 'guide-choices');
    const feedback = node('p', '', 'check-result');
    feedback.setAttribute('role', 'status');
    const verify = (choice) => {
      if (choice !== check.correct) {
        feedback.textContent = 'Not yet. Try another choice or review the visual lesson.';
        return;
      }
      record([index]);
      feedback.textContent = '✓ Checkpoint complete. ' + check.reason;
      group.querySelectorAll('button, select').forEach((control) => { control.disabled = true; });
      const next = button(firstUnfinished() === -1 ? 'Try a new example' : 'Next unchecked checkpoint',
        () => question(), 'primary');
      body.append(next);
      next.focus();
    };
    if (index === 0 || index === 3) {
      const label = node('label', 'Choose your answer');
      const select = node('select');
      select.id = 'checkpoint-answer';
      label.htmlFor = select.id;
      const placeholder = node('option', 'Select one option');
      placeholder.value = '';
      select.append(placeholder);
      check.options.forEach((option, i) => {
        const row = node('option', option);
        row.value = String(i);
        select.append(row);
      });
      const submit = button('Check answer', () => verify(Number(select.value)), 'primary');
      submit.disabled = true;
      select.addEventListener('change', () => { submit.disabled = select.value === ''; });
      group.append(label, select, submit);
    } else {
      check.options.forEach((option, choice) => group.append(button(option, () => verify(choice))));
    }
    body.append(group, feedback, button('Return to trace', onPractice));
  }

  function showSlide(index, welcome) {
    step = index;
    const slide = slides[step];
    screen('Guided lesson · ' + (step + 1) + ' of ' + slides.length, slide.title, slide.explanation);
    if (welcome) body.append(node('p', welcome, 'small'));
    const diagram = node('div', '', 'lesson-diagram');
    const range = node('div', '', 'generic-range');
    range.setAttribute('aria-hidden', 'true');
    for (const label of (slide.range === 'sorted' ? ['Small', '→', 'Mid', '→', 'Large'] : ['Low', '', 'Mid', '', 'High'])) range.append(node('span', label || '·'));
    const comparison = node('p', '', 'small');
    const drawing = searchSketch();
    comparison.setAttribute('aria-live', 'polite');
    const setRange = (choice, explanation) => {
      range.dataset.keep = choice;
      comparison.textContent = explanation;
      drawing.draw(choice === 'empty' ? { low: 3, high: 1 } : { keep: choice, sorted: choice === 'sorted' });
    };
    setRange(slide.range, slide.comparison);
    diagram.append(drawing.canvas, range, comparison);
    if (slide.range === 'right') {
      const controls = node('div', '', 'actions');
      const smaller = button('Mid is smaller', () => {
        setRange('right', slide.comparison);
        smaller.setAttribute('aria-pressed', 'true');
        larger.setAttribute('aria-pressed', 'false');
      });
      const larger = button('Mid is larger', () => {
        setRange('left', 'Midpoint is larger. Move high one position to the left of mid.');
        smaller.setAttribute('aria-pressed', 'false');
        larger.setAttribute('aria-pressed', 'true');
      });
      smaller.setAttribute('aria-pressed', 'true');
      larger.setAttribute('aria-pressed', 'false');
      controls.append(smaller, larger);
      diagram.append(controls);
    }
    const voiceStatus = node('p', '', 'small voice-message');
    voiceStatus.setAttribute('role', 'status');
    const actions = node('div', '', 'actions lesson-nav');
    actions.append(button('Previous', () => showSlide(step - 1)));
    actions.firstElementChild.disabled = step === 0;
    actions.append(button('Listen', () => readAloud(slide.title + '. ' + slide.explanation + ' ' + comparison.textContent, voiceStatus)));
    actions.append(step === slides.length - 1
      ? button('Start the five checkpoints', () => question(), 'primary')
      : button('Next', () => showSlide(step + 1), 'primary'));
    diagram.prepend(node('h3', 'Binary Search visualizer'));
    setVisual(diagram);
    body.append(actions, voiceStatus);
  }

  skip.addEventListener('click', onPractice);
  document.getElementById('start-checkpoints').addEventListener('click', () => question());
  document.getElementById('resume-checkpoints').addEventListener('click', () => question());
  return { reset, record, startAt(index) {
    onCheckpoint();
    skip.hidden = false;
    showSlide(index, 'This is the first concept to revisit from your skills check.');
  } };
}
