import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Script } from 'node:vm';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');

test('standalone app has its title and no external runtime assets', () => {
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
  assert.equal(days.length, 32);
  assert.equal(new Set(days.map(d => d.id)).size, days.length);
  for (const d of days) {
    assert.ok(d.title && d.nextAction && d.code && d.sections.length && d.practice.length && d.trace.rows.length, d.title);
    assert.equal(d.date, undefined, 'Public lessons use sequence numbers, not a personal calendar.');
    assert.ok(['Optional movable practice. Skip or revisit as useful.', 'A suggested one-hour learning block; split or move it as needed.'].includes(d.scheduleNote));
    assert.deepEqual(d.questions.map(q => q.level), ['Remember','Understand','Apply','Analyze','Evaluate','Create']);
    assert.ok(d.questions.every(q => q.prompt && q.check));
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
