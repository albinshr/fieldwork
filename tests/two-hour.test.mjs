import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
const days=JSON.parse(html.match(/<script id="curriculum" type="application\/json">([\s\S]*?)<\/script>/)[1]);
const levels=['Remember','Understand','Apply','Analyze','Evaluate','Create'];

test('all 32 lessons use four Pomodoro focus blocks, real breaks, and a 60-minute pause',()=>{
 assert.equal(days.length,32);
 for(const d of days){
  const t=d.session;
  assert.equal(d.minutes,120,d.id);
  assert.equal(d.optionalMinutes,0,d.id);
  assert.deepEqual(t.budget.map(b=>b.minutes),[25,5,25,5,25,5,25,5],d.id);
  assert.equal(t.budget.reduce((n,b)=>n+b.minutes,0),120);
  assert.deepEqual(t.guided.steps.map(s=>s.minutes),[10,10,5,10,5]);
  assert.equal(t.budget.slice(0,4).reduce((n,b)=>n+b.minutes,0),60);
  assert.equal(t.budget.filter(b=>b.kind==='focus').length,4);
  assert.equal(t.budget.filter(b=>b.kind==='break').length,3);
  assert.equal(t.budget.filter(b=>b.kind==='wrap').length,1);
  assert.equal(t.pomodoro.goals.length,4);
  assert.ok(t.pomodoro.parts.every(parts=>parts.reduce((n,v)=>n+v,0)===25));
  assert.ok(t.pomodoro.longBreak.includes('outside'));
  assert.ok(!JSON.stringify(t).includes('Copy example replaces editor'));
  assert.ok(t.pause&&t.report&&t.recall.prompt&&t.recall.check);
 }
});

test('expanded lessons teach vocabulary, mechanism, trace and concrete microsteps',()=>{
 for(const d of days){
  const t=d.session;
  assert.ok(t.vocabulary.length>=3,d.id);
  assert.ok(t.vocabulary.every(v=>v.term&&v.meaning));
  assert.ok(t.learn.explanation.length>=3);
  assert.ok(t.learn.explanation.join(' ').split(/\s+/).length>=100,d.id);
  assert.ok(t.learn.code&&t.learn.prediction.prompt&&t.learn.prediction.check);
  assert.ok(t.learn.trace.rows.length>=2);
  assert.ok(t.learn.trace.rows.every(row=>row.length===t.learn.trace.headers.length));
  assert.equal(t.guided.steps.length,5);
  assert.ok(t.guided.steps.every(s=>s.action&&s.check&&s.microsteps.length>=2));
  assert.ok(t.guided.hints.length>=3);
  assert.equal(new Set(t.guided.hints.map(h=>h.text)).size,t.guided.hints.length);
  assert.ok(t.independent.task&&t.independent.tests.length>=3&&t.independent.debug.length>=2);
  assert.ok(t.independent.tests.every(c=>c.input&&c.expected&&c.reason));
 }
});

test('all six Bloom lenses use distinct task-specific prompts and useful self-checks',()=>{
 const prompts=[];
 for(const d of days){
  assert.deepEqual(d.questions.map(q=>q.level),levels);
  assert.deepEqual(d.questions,d.session.questions);
  assert.ok(d.questions.every(q=>q.prompt.length>=15&&q.check.length>=15));
  prompts.push(...d.questions.map(q=>q.prompt.trim().toLowerCase()));
 }
 assert.ok(new Set(prompts).size>=180);
});

test('beginner day supplies executable exception and independent-variation checks',()=>{
 const t=days[0].session;
 assert.match(t.guided.steps[4].code,/except ValueError/);
 assert.match(t.independent.testCode,/assert rare_users/);
 assert.match(t.independent.testCode,/except ValueError/);
 assert.equal(days[9].session.environment,'external-scikit-learn');
 assert.ok(html.includes('outside the 120-minute plan'));
});
