import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Script } from 'node:vm';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');

test('standalone app has its title and no external runtime assets', () => {
  assert.match(html, /<title>Fieldwork — AI for software engineers<\/title>/);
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

test('local progress and backup controls remain available', () => {
  assert.match(html, /localStorage\.setItem/);
  for (const id of ['backup', 'import', 'download', 'restore-dialog']) {
    assert.ok(html.includes(`id="${id}"`), `missing ${id}`);
  }
});
