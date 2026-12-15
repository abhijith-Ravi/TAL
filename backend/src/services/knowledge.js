// A deliberately small, reviewed starter catalog. No LLM or paid API required.
const topics = [
  {
    id: 'consistent-hashing', title: 'Consistent hashing',
    aliases: ['consistent hashing', 'hash ring'],
    questions: [
      { id: 'ch-hash', concept: 'Hash-based distribution', prompt: 'With four servers numbered 0–3, which server receives a key whose hash is 10 when using hash % 4?', options: ['0', '2', '3', '10'], answer: 1, explanation: '10 modulo 4 is 2. A hash and modulo can map a key to a server.' },
      { id: 'ch-resize', concept: 'Redistribution on resizing', prompt: 'When the server count changes from 4 to 5 in hash % N, what happens to many existing keys?', options: ['They always stay on their old servers', 'They are all deleted', 'Their assigned server can change', 'Their hash values necessarily change'], answer: 2, explanation: 'The hash may stay the same, but the remainder changes when the divisor changes. Many keys may need to move.' },
      { id: 'ch-transfer', concept: 'Consistent hashing application', prompt: 'On a consistent hash ring, which keys normally move when a new server joins, assuming no replication or virtual nodes?', options: ['Keys in the interval assigned to the new server', 'Every key in the system', 'Only keys already stored on the new server', 'No keys'], answer: 0, explanation: 'The new node takes responsibility for a neighboring interval. Other intervals remain assigned to their previous nodes.' }
    ]
  },
  {
    id: 'idempotency', title: 'API idempotency',
    aliases: ['idempotency', 'idempotent', 'idempotence'],
    questions: [
      { id: 'idem-retry', concept: 'Network retries', prompt: 'A payment request times out after the server charges the customer. What could happen if the client simply retries it?', options: ['The original charge automatically rolls back', 'A second charge may occur', 'The network guarantees exactly one charge', 'The retry always fails'], answer: 1, explanation: 'A timeout does not prove that the server failed to process the request. A retry can duplicate a side effect.' },
      { id: 'idem-unique', concept: 'Atomic uniqueness', prompt: 'Two identical requests arrive simultaneously. Which mechanism can enforce a unique request key even across multiple backend instances?', options: ['A variable in one process', 'A frontend button state', 'An atomic database uniqueness constraint', 'A longer network timeout'], answer: 2, explanation: 'A database uniqueness constraint can atomically reject duplicate keys. The application must also handle the result and side effects consistently.' },
      { id: 'idem-transfer', concept: 'Idempotency application', prompt: 'A user retries a successful payment with the same valid idempotency key and unchanged request body. What should the API do?', options: ['Charge again', 'Return the prior result without another charge', 'Generate a new key and charge', 'Delete the payment'], answer: 1, explanation: 'The API should recognize the logical request and return its prior outcome rather than repeat the side effect.' }
    ]
  },
  {
    id: 'kafka-partitioning', title: 'Kafka partition ordering',
    aliases: ['kafka', 'partition ordering'],
    questions: [
      { id: 'kafka-log', concept: 'Ordered logs', prompt: 'What does an offset identify within a Kafka partition?', options: ['A globally unique event position across all topics', 'The number of brokers', 'A record position within that partition', 'A consumer password'], answer: 2, explanation: 'Offsets identify positions within an individual partition, not across all partitions.' },
      { id: 'kafka-key', concept: 'Partition assignment', prompt: 'With ordinary key-based partitioning and an unchanged partition configuration, why give events for one order the same key?', options: ['To route them to the same partition', 'To remove all replication', 'To make every consumer process every event', 'To guarantee global ordering'], answer: 0, explanation: 'Using the same key normally routes related events to the same partition, where Kafka preserves log order.' },
      { id: 'kafka-transfer', concept: 'Partition ordering application', prompt: 'Events for two different orders go to different partitions. What ordering does Kafka guarantee?', options: ['Global order across both partitions', 'Order only by wall-clock timestamps', 'No ordering at all', 'Log order within each partition, not across partitions'], answer: 3, explanation: 'Kafka guarantees partition-local log ordering. Applications needing cross-partition ordering must design for it.' }
    ]
  }
];

function listTopics(context = '') {
  const text = context.toLowerCase();
  return topics.map(({id, title, aliases}) => ({
    id, title, suggested: aliases.some(alias => text.includes(alias))
  })).sort((a,b) => Number(b.suggested) - Number(a.suggested));
}

function getTopic(id) {
  return topics.find(topic => topic.id === id);
}

function publicTopic(id) {
  const topic = getTopic(id);
  if (!topic) return null;
  return { id: topic.id, title: topic.title, questions: topic.questions.map(({id, concept, prompt, options}) => ({id, concept, prompt, options: [...options]})) };
}

function gradeAnswer(topicId, questionId, choice) {
  const topic = getTopic(topicId);
  const q = topic?.questions.find(item => item.id === questionId);
  if (!q || !Number.isInteger(choice) || choice < 0 || choice >= q.options.length) return null;
  return { concept: q.concept, correct: choice === q.answer, correctOption: q.options[q.answer], explanation: q.explanation };
}

module.exports = { listTopics, publicTopic, gradeAnswer };
