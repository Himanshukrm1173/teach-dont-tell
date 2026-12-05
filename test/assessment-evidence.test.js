import test from 'node:test';
import assert from 'node:assert/strict';
import { validateTutorAssessment, selectHint } from '../src/ai/coaching.js';

const statements = {
  initial: ['0 8', 'Start low=0 and high=8.'],
  first_mid: ['4 23', 'At mid=4, I inspect value 23.'],
  first_move: ['low 5', 'Since 23 is below 31, set low=5.'],
  second_mid: ['6 38', 'At mid=6, I inspect value 38.'],
  second_move: ['high 5', 'Since 38 is above 31, set high=5.'],
  third_mid: ['5 31', 'At mid=5, I inspect value 31.'],
  result: ['5', 'Found at index 5.'],
  inspections: ['3', 'I inspected 3 middle elements.'],
};
const answer = Object.values(statements).map(([,quote]) => quote).join(' ');
const full = () => ({intent:'attempt', verdict:'complete', gap:'none', question:'',
  claims:Object.entries(statements).map(([field,[values,quote]]) => ({field,values:values.split(' '),quote})),
});

test('model evidence verifies a complete ordered trace', () => {
  assert.equal(validateTutorAssessment(full(),answer).complete,true);
});

test('model cannot invent a midpoint quote or hide an index-only answer behind a complete verdict', () => {
  assert.equal(validateTutorAssessment(full(),'Found at index 5.'),null);
  const a = full();
  a.claims = a.claims.filter(c => c.field==='result');
  assert.equal(validateTutorAssessment(a,'Found at index 5.').complete,false);
});

test('reverse midpoint order fails even when every numeric claim matches', () => {
  const b = Object.values(statements).map(([,quote]) => quote).reverse().join(' ');
  const result=validateTutorAssessment(full(),b);
  assert.equal(result.matching,8);
  assert.equal(result.complete,false);
});

test('same token soup cannot prove three inspected pairs', () => {
  const quote='0 8 4 23 low 5 6 38 high 5 5 31 index 5 checked 3';
  const a=full();
  a.claims=a.claims.map(c=>({...c,quote}));
  assert.equal(validateTutorAssessment(a,quote).complete,false);
});

test('falsely asserted boundary values fail closed', () => {
  const a=full();
  const moved=a.claims.find(c=>c.field==='first_move');
  moved.quote='Since 23 is below 31, set high=5.';
  const b=answer.replace(statements.first_move[1],moved.quote);
  const result=validateTutorAssessment(a,b);
  assert.equal(result.complete,false);
  assert.ok(!result.matchingFields.includes('first_move'));
});

test('model question with a concrete answer is rejected in favor of a safe hint', () => {
  const hint=selectHint({gap:'wrong_boundary',question:'Did you find the target at index five?'},1,[]);
  assert.doesNotMatch(hint,/index five|^[^?]*\d/i);
  assert.match(hint,/\?$/);
});
