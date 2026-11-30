import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Script } from 'node:vm';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');

test('lessons have a title and no eagerly loaded external runtime assets', () => {
  assert.match(html, /<title>Fieldwork — Python & AI practice<\/title>/);
  assert.doesNotMatch(html, /<script\b[^>]*\bsrc\s*=/i);
  assert.doesNotMatch(html, /<link\b[^>]*\brel\s*=\s*["']stylesheet["']/i);
  assert.doesNotMatch(html, /(?:src|href)\s*=\s*["']\/(?!\/)/i);
});

test('every executable inline script parses', () => {
  const scripts = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)];
  assert.ok(scripts.length > 0);
  for (const [, attributes, source] of scripts) {
    if (/type\s*=\s*["']application\/json["']/i.test(attributes)) {
      JSON.parse(source);
    } else {
      new Script(source);
    }
  }
});

test('daily curriculum has complete teaching scaffolds', () => {
  const source = html.match(/<script id="curriculum" type="application\/json">([\s\S]*?)<\/script>/)[1];
  const days = JSON.parse(source);
  assert.equal(days.length, 38);
  assert.equal(days.filter(d => !d.track).length, 32);
  assert.equal(days.filter(d => d.track === 'post-training').length, 6);
  assert.equal(new Set(days.map(d => d.id)).size, days.length);
  for (const d of days) {
    assert.ok(d.title && d.nextAction && d.code && d.sections.length && d.practice.length && d.trace.rows.length, d.title);
    assert.equal(d.date, undefined, 'Public lessons use sequence numbers, not a personal calendar.');
    assert.equal(d.scheduleNote, 'Suggested Pomodoro plan: 4×25-minute focus blocks + 3×5-minute short breaks + 5-minute wrap-up = 120 minutes.');
    assert.deepEqual(d.questions.map(q => q.level), ['Remember','Understand','Apply','Analyze','Evaluate','Create']);
    assert.ok(d.questions.every(q => q.prompt && q.check));
  }
});

test('each day has clear steps, a test case, and a safe external practice link', () => {
  const days = JSON.parse(html.match(/<script id="curriculum" type="application\/json">([\s\S]*?)<\/script>/)[1]);
  const hosts = new Set(['leetcode.com', 'docs.python.org', 'scikit-learn.org', 'docs.pytorch.org', 'huggingface.co', 'www.anthropic.com', 'platform.openai.com']);
  for (const d of days) {
    const g = d.guide;
    assert.ok(g.outcome && g.learn.length >= 2 && g.steps.length === 3, d.id);
    assert.ok(g.example.input && g.example.output && g.link.label && g.link.note, d.id);
    const u = new URL(g.link.url);
    assert.equal(u.protocol, 'https:');
    assert.ok(hosts.has(u.hostname), u.hostname);
    if (u.hostname === 'leetcode.com') assert.match(u.pathname, /^\/problems\/[a-z0-9-]+\/$/);
    assert.ok(g.steps.every(step => !/^\d+\./.test(step)), 'The list supplies step numbers.');
  }
});

test('original course remains standalone with its unchanged progress key', () => {
  const archive = readFileSync(new URL('../ai-lab.html', import.meta.url), 'utf8');
  assert.match(archive, /fieldwork-sde-ai-v1/);
  for (const [, attrs, source] of archive.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) {
    if (/application\/json/.test(attrs)) JSON.parse(source); else new Script(source);
  }
});

test('local progress and backup controls remain available', () => {
  assert.match(html, /localStorage\.setItem/);
  for (const id of ['backup', 'import', 'download', 'restore-dialog']) {
    assert.ok(html.includes(`id="${id}"`), `missing ${id}`);
  }
});
