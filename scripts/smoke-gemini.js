import { assessWithGemini, assessTutorTurn, assertGeminiReady, GEMINI_MODEL, ProviderFailure } from '../src/ai/gemini.js';

// Fixed synthetic fixtures, with no learner identity or real student information.
const cases = [
  {
    name: 'Official example (equivalent wording)',
    text: 'low=0, high=8. At mid 4 I inspect 23. 31 is greater, so low=5. Mid 6 has 38; 31 is smaller, so high=5. Mid 5 has 31. Found index 5 after three middle elements.',
    verdict: 'complete', gap: 'none',
  },
  {
    name: 'Equivalent table',
    text: 'low | high | mid | value | action\n0 | 8 | 4 | 23 | target is greater, raise low to 5\n5 | 8 | 6 | 38 | target is smaller, lower high to 5\n5 | 5 | 5 | 31 | hit\nFound at zero-based index 5 after 3 comparisons.',
    verdict: 'complete', gap: 'none',
  },
  {
    name: 'Index only',
    text: 'It is at index 5.',
    verdict: 'partial', gap: 'incomplete_trace',
  },
  {
    name: 'Contradictory boundary move',
    text: 'I start from low 0 and high 8. Middle index 4 holds 23. Since the target is 31, I set high to 3 and search the left side.',
    verdict: 'incorrect', gap: 'wrong_boundary',
  },
];

try {
  assertGeminiReady(process.env);
  const useTutor = process.argv.includes('--tutor');
  const evaluate = useTutor ? assessTutorTurn : assessWithGemini;
  console.log('Live smoke: ' + GEMINI_MODEL + ' (four synthetic cases, ' + (useTutor ? 'tutor' : 'assessment') + ')');
  let passed = 0;
  for (const fixture of cases) {
    const start = performance.now();
    const result = await evaluate(fixture.text);
    const match = result.verdict === fixture.verdict && result.gap === fixture.gap;
    if (match) passed++;
    console.log((match ? 'PASS ' : 'FAIL ') + fixture.name + ' (' + Math.round(performance.now() - start) + ' ms). Expected ' +
      fixture.verdict + '/' + fixture.gap + ', got ' + result.verdict + '/' + result.gap + '.');
  }
  console.log(passed + '/' + cases.length + ' live model cases passed.');
  if (passed !== cases.length) process.exitCode = 1;
} catch (error) {
  if (error instanceof ProviderFailure) {
    console.error('Live smoke blocked or interrupted [' + error.code + ']: ' + error.message);
  } else {
    console.error('Live smoke stopped due to an unexpected error.');
  }
  process.exitCode = 1;
}
