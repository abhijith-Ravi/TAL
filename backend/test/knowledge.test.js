const test = require('node:test');
const assert = require('node:assert/strict');
const { listTopics, publicTopic, gradeAnswer } = require('../src/services/knowledge');

test('context suggests relevant topics without claiming unsupported ones', () => {
  assert.equal(listTopics('What is CONSISTENT HASHING?')[0].id, 'consistent-hashing');
  assert.equal(listTopics('What is CONSISTENT HASHING?')[0].suggested, true);
  assert.ok(listTopics('a random unrelated sentence').every(t => !t.suggested));
});
test('public diagnostics do not expose answers or explanations', () => {
  for (const topic of listTopics()) {
    const data = publicTopic(topic.id);
    assert.equal(data.questions.length, 3);
    for (const q of data.questions) {
      assert.ok(!Object.hasOwn(q, 'answer'));
      assert.ok(!Object.hasOwn(q, 'explanation'));
      assert.equal(q.options.length, 4);
      assert.equal(q.options.filter((_, i) => gradeAnswer(topic.id, q.id, i).correct).length, 1);
    }
  }
});
test('grading identifies evidence of a possible gap', () => {
  assert.equal(gradeAnswer('consistent-hashing', 'ch-hash', 0).correct, false);
  const result = gradeAnswer('consistent-hashing', 'ch-hash', 1);
  assert.equal(result.correct, true);
  assert.equal(result.concept, 'Hash-based distribution');
});
test('reject malformed choices and mismatched question identifiers', () => {
  for (const choice of [-1, 4, '1', 1.5, null, undefined]) {
    assert.equal(gradeAnswer('consistent-hashing', 'ch-hash', choice), null);
  }
  assert.equal(gradeAnswer('idempotency', 'ch-hash', 1), null);
  assert.equal(publicTopic('missing'), null);
});
