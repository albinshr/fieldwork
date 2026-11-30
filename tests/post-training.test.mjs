import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
const days=JSON.parse(html.match(/<script id="curriculum" type="application\/json">([\s\S]*?)<\/script>/)[1]);
const core=days.filter(d=>!d.track),pt=days.filter(d=>d.track==='post-training');
const tests=JSON.parse(html.match(/<script id="lesson-tests" type="application\/json">([\s\S]*?)<\/script>/)[1]);

test('optional post-training IDs are separate from all original coding IDs',()=>{
 assert.equal(core.length,32);assert.equal(pt.length,6);assert.equal(days.length,38);
 assert.deepEqual(core.map(d=>d.id),Array.from({length:32},(_,i)=>'day-'+String(i+1).padStart(2,'0')));
 assert.deepEqual(pt.map(d=>d.id),Array.from({length:6},(_,i)=>'pt-'+String(i+1).padStart(2,'0')));
 assert.equal(new Set(days.map(d=>d.id)).size,38);
 assert.ok(html.includes('id="track-select"'));
 assert.ok(html.includes('post-training-toys-v1'));
});

test('each post-training session has primary and official hands-on sources with bounded reading',()=>{
 for(const d of pt){
  assert.ok(d.resources.some(r=>r.kind==='primary'&&new URL(r.url).hostname==='arxiv.org'),d.id);
  assert.ok(d.resources.some(r=>r.kind==='hands-on'&&new URL(r.url).hostname==='huggingface.co'),d.id);
  assert.ok(d.resources.length<=3);
  assert.ok(d.resources.reduce((n,r)=>n+r.minutes,0)<=10);
  for(const r of d.resources){assert.ok(r.title&&r.section&&r.why);assert.match(r.checked,/^\d{4}-\d{2}-\d{2}$/);assert.ok(r.minutes>0);assert.equal(new URL(r.url).protocol,'https:')}
  assert.equal(d.guide.link.url,d.externalLab.url);
  assert.ok(d.externalLab.steps.length>=3&&d.externalLab.requirements.length>=3);
  assert.match(d.externalLab.timing,/outside.*120/i);
  assert.match(d.externalLab.cost,/No automatic/i);
 }
 assert.equal(pt[0].companionCourse.url,'https://huggingface.co/learn/llm-course/chapter11/1');
});

test('all new exercises are explicitly toys, with real visible numeric checks',()=>{
 for(const d of pt){
  assert.equal(d.session.environment,'browser-standard-library');
  assert.ok(d.scopeNote&&/toy|math|not.*train/i.test(d.scopeNote));
  assert.match(d.code,/# YOUR IMPLEMENTATION DRILL/);
  assert.ok(d.solution&&tests[d.id]&&tests[d.id].includes('assert'));
  assert.ok(d.session.learn.code.includes('assert'));
  assert.doesNotMatch(d.session.learn.code,/^\s*(?:from|import)\s+(?:torch|transformers|trl|peft|numpy|sklearn)\b/m);
  assert.equal(d.minutes,120);assert.equal(d.optionalMinutes,0);
  assert.deepEqual(d.session.budget.map(b=>b.minutes),[25,5,25,5,25,5,25,5]);
 }
 assert.ok(html.includes('No LLM was trained.'));
});

test('module covers distinct objectives and evaluation limitations rather than generic follow-up advice',()=>{
 const text=JSON.stringify(pt).toLowerCase();
 for(const term of ['supervised','lora','preference','reward model','kl','dpo','ppo','grpo','verifier','regression'])assert.ok(text.includes(term),term);
 assert.equal(new Set(pt.flatMap(d=>d.questions.map(q=>q.prompt))).size,36);
 assert.ok(text.includes('population'));
 assert.ok(text.includes('quantization'));
 assert.ok(text.includes('reference'));
 assert.ok(text.includes('held-out')||text.includes('holdout'));
});
