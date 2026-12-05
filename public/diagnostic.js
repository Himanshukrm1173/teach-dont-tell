export const questions = Object.freeze([
  { topic: 'Choosing the algorithm', prompt: 'When is Binary Search a better fit than Linear Search?',
    options: ['When the data is unsorted and read only once.', 'When the data is sorted and supports indexed access.', 'Only when the target is the first item.'], correct: 1,
    explanation: 'On sorted, indexable data, one comparison rules out half. For a one-off search on unsorted input, Linear Search avoids the overhead of sorting.', slide: 0 },
  { topic: 'Midpoint', prompt: 'With inclusive indexes low = 3 and high = 8, which midpoint do you check?',
    options: ['4', '6', '5'], correct: 2,
    explanation: 'Use low + floor((high − low) / 2). Here 3 + floor(5 / 2) = 5.', slide: 1 },
  { topic: 'Discarding a half', prompt: 'The middle value is 18 and you are looking for 24 in an ascending array. Which side can you discard?',
    options: ['The midpoint and everything before it.', 'The midpoint and everything after it.', 'Both halves, because 18 is not the target.'], correct: 0,
    explanation: 'All values at or left of 18 are at most 18, so none can equal 24.', slide: 2 },
  { topic: 'Stopping', prompt: 'There is no match yet, and low = 6 while high = 5. What happens next?',
    options: ['Compare index 6 again.', 'Reset low to zero.', 'Report that the target is absent.'], correct: 2,
    explanation: 'With inclusive bounds, low > high means the candidate range is empty.', slide: 4 },
  { topic: 'Time complexity', prompt: 'What is the worst-case time of Binary Search on a sorted array of n items?',
    options: ['O(n)', 'O(log n)', 'O(n log n)'], correct: 1,
    explanation: 'The remaining range roughly halves after each comparison, so at most logarithmically many checks are needed.' },
  { topic: 'Space complexity', prompt: 'How much extra space does the standard iterative Binary Search use?',
    options: ['O(1)', 'O(log n)', 'O(n)'], correct: 0,
    explanation: 'The iterative version uses only a few index variables. A straightforward recursive version adds O(log n) call-stack space.' },
]);

export function scoreDiagnostic(answers) {
  const score = questions.reduce((total, item, i) => total + Number(item.correct === answers[i]), 0);
  return {
    score,
    level: score <= 2 ? 'Build the foundations' : score <= 4 ? 'Targeted practice' : 'Ready for a challenge',
    missed: questions.map((item, i) => item.correct !== answers[i] ? i : -1).filter(i => i >= 0),
  };
}

export function installDiagnostic({ onResult }) {
  const root = document.getElementById('diagnostic');
  const workspace = document.getElementById('workspace');
  const navigation = document.getElementById('lesson-nav');
  const body = document.getElementById('diagnostic-body');
  const title = document.getElementById('diagnostic-title');
  const stage = document.getElementById('diagnostic-stage');
  const bar = document.getElementById('diagnostic-progress');
  const key = 'teach-dont-tell.diagnostic.v1';
  const make = (tag, text) => {
    const n = document.createElement(tag);
    if (text) n.textContent = text;
    return n;
  };
  let answers = [];
  function show(index) {
    const q = questions[index];
    stage.textContent = 'Question ' + (index + 1) + ' of ' + questions.length + ' · ' + q.topic;
    bar.value = index + 1;
    title.textContent = q.prompt;
    body.replaceChildren();
    const form = make('form');
    const field = make('fieldset');
    field.append(make('legend', 'Select one answer'));
    q.options.forEach((option, value) => {
      const label = make('label');
      label.className = 'diagnostic-option';
      const radio = make('input');
      radio.type = 'radio';
      radio.name = 'diagnostic';
      radio.value = value;
      radio.checked = answers[index] === value;
      radio.required = true;
      label.append(radio, make('span', option));
      field.append(label);
    });
    const nav = make('div');
    nav.className = 'actions';
    const back = make('button', 'Back');
    back.type = 'button';
    back.className = 'secondary';
    back.disabled = index === 0;
    back.onclick = () => show(index - 1);
    const submit = make('button', index + 1 === questions.length ? 'See my learning plan' : 'Next question');
    submit.className = 'primary';
    submit.disabled = answers[index] === undefined;
    form.addEventListener('change', () => { submit.disabled = false; });
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      const value = new FormData(form).get('diagnostic');
      if (value === null) return;
      answers[index] = Number(value);
      if (index + 1 < questions.length) show(index + 1);
      else {
        try { sessionStorage.setItem(key, JSON.stringify(answers)); } catch { /* Optional. */ }
        open(true);
      }
    });
    nav.append(back, submit);
    form.append(field, nav);
    body.append(form);
    title.focus();
  }
  function open(focus) {
    root.hidden = true;
    workspace.hidden = false;
    navigation.hidden = false;
    onResult(scoreDiagnostic(answers), focus);
  }
  document.getElementById('retake-diagnostic').addEventListener('click', () => {
    answers = [];
    try { sessionStorage.removeItem(key); } catch { /* Optional. */ }
    workspace.hidden = true;
    navigation.hidden = true;
    root.hidden = false;
    show(0);
  });
  try {
    const saved = JSON.parse(sessionStorage.getItem(key));
    if (Array.isArray(saved) && saved.length === questions.length &&
      saved.every((n, i) => Number.isInteger(n) && n >= 0 && n < questions[i].options.length)) answers = saved;
  } catch { /* Run the diagnostic when storage is unavailable. */ }
  if (answers.length === questions.length) open(false);
  else { root.hidden = false; show(0); }
}
