export const lesson = Object.freeze({
  title: 'Binary Search',
  values: Object.freeze([3, 8, 12, 17, 23, 31, 38, 42, 56]),
  target: 31,
  tasks: Object.freeze([
    'Give the initial low and high indexes.',
    'List the midpoint index and inspected value at each iteration.',
    'Explain how the comparison changes the search boundary.',
    'Give the final zero-based index and the number of middle elements inspected.',
  ]),
});

// This module is imported on the server. The preview renders only lesson.values,
// lesson.target and lesson.tasks. It never exposes the reference or prompts.
export const referenceTrace = Object.freeze([
  Object.freeze({ low: 0, high: 8, mid: 4, value: 23, move: 'Below the target. Discard the left side through the midpoint and set low to 5.' }),
  Object.freeze({ low: 5, high: 8, mid: 6, value: 38, move: 'Above the target. Discard the right side from the midpoint and set high to 5.' }),
  Object.freeze({ low: 5, high: 5, mid: 5, value: 31, move: 'target found at index 5' }),
]);
