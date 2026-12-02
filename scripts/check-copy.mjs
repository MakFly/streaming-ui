#!/usr/bin/env bun
/* Fails when a copy value is still the "{t.key}" placeholder: React renders that raw text on screen.
 * The i18n extraction left two of them in English (data-analyst totalRevenue, model-compare votesSaved). */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const PLACEHOLDER = /(['"`])\{t\.[\w.]+\}\1/g;
const files = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(join(dir, e.name)) : /\.tsx?$/.test(e.name) ? [join(dir, e.name)] : []));

const hits = files('src').flatMap((file) =>
  readFileSync(file, 'utf8')
    .split('\n')
    .flatMap((line, i) => [...line.matchAll(PLACEHOLDER)].map((m) => `  ${file}:${i + 1} ${m[0]}`)),
);
if (hits.length) {
  console.error(`Unfilled copy placeholders (write the real text):\n${hits.join('\n')}`);
  process.exit(1);
}
