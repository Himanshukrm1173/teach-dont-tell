import { DEMO_VALUES, DEMO_TARGETS, makeDemoTrace } from './demo-trace.js?v=1';

const ns = 'http://www.w3.org/2000/svg';
const add = (parent, type, attributes, content) => {
  const n = document.createElementNS(ns, type);
  for (const [key, value] of Object.entries(attributes)) n.setAttribute(key, String(value));
  if (content !== undefined) n.textContent = content;
  parent.append(n);
  return n;
};

export function installVisualLab({ request }) {
  const section = document.getElementById('visual-lab');
  const targetInput = document.getElementById('lab-target');
  const diagram = document.getElementById('lab-diagram');
  const narration = document.getElementById('lab-caption');
  const response = document.getElementById('lab-explanation');
  const back = document.getElementById('lab-back');
  const next = document.getElementById('lab-next');
  const explain = document.getElementById('lab-explain');
  let target = DEMO_TARGETS[0];
  let frames = makeDemoTrace(target);
  let step = 0;
  let requestId = 0;
  for (const value of DEMO_TARGETS) {
    const option = document.createElement('option');
    option.value = value;
    option.textContent = 'Find ' + value;
    targetInput.append(option);
  }
  function describe(frame) {
    if (frame.kind === 'absent') return 'No candidates remain: low ' + frame.low + ' is greater than high ' + frame.high + '. Target not found.';
    if (frame.kind === 'found') return 'Value ' + frame.value + ' equals the target at index ' + frame.mid + '. The search stops.';
    const bound = frame.kind === 'right' ? 'move low to ' + frame.nextLow : 'move high to ' + frame.nextHigh;
    return 'Index ' + frame.mid + ' holds ' + frame.value + '. It is ' +
      (frame.kind === 'right' ? 'below' : 'above') + ' the target, so ' + bound + '.';
  }
  function draw() {
    const frame = frames[step];
    const label = 'Step ' + (step + 1) + ' of ' + frames.length + ' · ' + describe(frame);
    narration.textContent = label;
    response.textContent = '';
    explain.disabled = false;
    requestId++;
    back.disabled = step === 0;
    next.disabled = step >= frames.length - 1;
    const svg = document.createElementNS(ns, 'svg');
    Object.entries({ xmlns: ns, viewBox: '0 0 700 230', role: 'img', 'aria-label': label,
      class: 'lab-frame', 'font-family': 'system-ui, sans-serif' }).forEach(([k,v]) => svg.setAttribute(k,v));
    add(svg, 'title', {}, label);
    add(svg, 'rect', { width: 700, height: 230, rx: 18, fill: '#181519' });
    add(svg, 'text', { x: 32, y: 38, fill: '#fff', 'font-size': 22, 'font-weight': 700 }, 'Binary Search · target ' + target);
    add(svg, 'text', { x: 32, y: 66, fill: '#d9d0fa', 'font-size': 15 }, 'Step ' + (step + 1) + ' of ' + frames.length + ' · low ' + frame.low + ' · high ' + frame.high);
    DEMO_VALUES.forEach((value, i) => {
      const x = 32 + i * 92;
      const midpoint = i === frame.mid;
      const active = i >= frame.low && i <= frame.high;
      const fill = midpoint ? (frame.kind === 'found' ? '#77e2ac' : '#ff8598') : active ? '#602332' : '#302930';
      add(svg, 'rect', { x, y: 93, width: 82, height: 62, rx: 11, fill,
        stroke: midpoint ? '#fff' : active ? '#d56a7d' : '#5f5676', 'stroke-width': midpoint ? 3 : 1 });
      add(svg, 'text', { x: x + 41, y: 130, fill: midpoint ? '#251944' : '#fff',
        'text-anchor': 'middle', 'font-weight': 700, 'font-size': 22 }, value);
      add(svg, 'text', { x: x + 41, y: 179, fill: '#ede8fa', 'text-anchor': 'middle', 'font-size': 14 }, midpoint ? 'Mid · ' + i : i);
    });
    add(svg, 'text', { x: 32, y: 209, fill: '#f1e9ff', 'font-size': 14 }, describe(frame));
    diagram.replaceChildren(svg);
  }
  targetInput.addEventListener('change', () => {
    target = Number(targetInput.value);
    frames = makeDemoTrace(target);
    step = 0;
    draw();
  });
  back.addEventListener('click', () => { if (step > 0) { step--; draw(); } });
  next.addEventListener('click', () => { if (step < frames.length - 1) { step++; draw(); } });
  explain.addEventListener('click', async () => {
    const id = ++requestId;
    explain.disabled = true;
    response.textContent = 'Gemini is explaining this step…';
    try {
      const result = await request({ target, step });
      if (id === requestId) response.textContent = 'Gemini: ' + result.answer;
    } catch (error) {
      if (id === requestId) response.textContent = 'Gemini could not explain this step. The exact diagram is still available. ' + error.message;
    } finally {
      if (id === requestId) explain.disabled = false;
    }
  });
  document.getElementById('lab-download').addEventListener('click', () => {
    const svg = diagram.querySelector('svg');
    const blob = new Blob([new XMLSerializer().serializeToString(svg)], { type: 'image/svg+xml' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'binary-search-target-' + target + '-step-' + (step + 1) + '.svg';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  });
  draw();
  document.getElementById('lab-link').addEventListener('click', () => { section.open = true; });
}
