// Read-only guard for accepted feedback components; never refreshes expected hashes.
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {dirname, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
if (args.length > 1 || args.some(arg => arg !== '--self-test')) throw Error('Use no arguments or --self-test');
const manifest = JSON.parse(await readFile(resolve(root, 'tests/fixtures/feedback-freezes.json'), 'utf8'));
assert.equal(manifest.schemaVersion, 1);
assert.deepEqual(Object.keys(manifest.components).sort(), [
  'TEXT_VERDICT_VOICE', 'TEXT_VERDICT_FIELD_DESCRIPTION',
  'OBJ_SYSTEM_INSTRUCTION', 'NAM_INLINE_TEMPLATE', 'OBJ_COMPACT_TRANSFORM',
  'ACT_SYSTEM_INSTRUCTION', 'BALANCE_SYSTEM_INSTRUCTION',
  'COOK_JUDGE_SYSTEM_INSTRUCTION', 'PICTURE_SYSTEM_INSTRUCTION',
  'SCORE_DISTRIBUTION_GUIDANCE',
].sort());
const source = await readFile(resolve(root, manifest.source), 'utf8');
const ledger = await readFile(resolve(root, manifest.ledger), 'utf8');
const hash = text => createHash('sha256').update(text).digest('hex');

function unique(matches, name) {
  if (matches.length !== 1) throw Error(`Missing or ambiguous freeze component: ${name}`);
  return matches[0];
}

function extract(text, name) {
  if (name === 'NAM_INLINE_TEMPLATE') {
    const start = '? `You judge a Korean absurd naming contest. Players submit a full name';
    const end = '`\n            : SYSTEM_INSTRUCTION';
    const offset = unique([...text.matchAll(/\? `You judge a Korean absurd naming contest\. Players submit a full name/gu)].map(match => match.index), name);
    const tail = text.slice(offset);
    const endOffset = unique([...tail.matchAll(/`\n            : SYSTEM_INSTRUCTION/gu)].map(match => match.index), name);
    if (!tail.startsWith(start) || !tail.slice(endOffset).startsWith(end)) throw Error(`Invalid markers: ${name}`);
    return tail.slice(0, endOffset + 1);
  }
  if (name === 'OBJ_COMPACT_TRANSFORM') {
    return unique(text.split('\n').filter(line => line.trimStart().startsWith('.replace("Return a short Korean reason supported only by visible evidence.", ')), name).trim();
  }
  if (!['TEXT_VERDICT_VOICE', 'TEXT_VERDICT_FIELD_DESCRIPTION', 'COOK_JUDGE_SYSTEM_INSTRUCTION', 'OBJ_SYSTEM_INSTRUCTION', 'ACT_SYSTEM_INSTRUCTION', 'BALANCE_SYSTEM_INSTRUCTION', 'PICTURE_SYSTEM_INSTRUCTION', 'SCORE_DISTRIBUTION_GUIDANCE'].includes(name)) throw Error(`Unknown freeze component: ${name}`);
  const pattern = new RegExp('^const ' + name + ' = (?:`[\\s\\S]*?`|"(?:\\\\.|[^"\\\\])*");', 'gm');
  return unique([...text.matchAll(pattern)].map(match => match[0]), name);
}

function check(text, components = manifest.components) {
  for (const [name, component] of Object.entries(components)) {
    if (!/^[a-f0-9]{64}$/u.test(component.sha256)) throw Error(`Invalid expected hash: ${name}`);
    if (component.documented && !ledger.includes(component.sha256)) throw Error(`Missing ledger hash: ${name}`);
    if (hash(extract(text, name)) !== component.sha256) throw Error(`Frozen feedback changed: ${name}`);
  }
}

check(source);
assert.ok(Array.isArray(manifest.history) && manifest.history.length > 0, 'Historical checkpoints must be retained');
for (const checkpoint of manifest.history) {
  const report = JSON.parse(await readFile(resolve(root, checkpoint.sourceSnapshotReport), 'utf8'));
  assert.equal(report.sourceSnapshot.sha256, checkpoint.sourceSha256);
  assert.equal(hash(report.sourceSnapshot.text), checkpoint.sourceSha256);
  check(report.sourceSnapshot.text, checkpoint.components);
}
if (args.includes('--self-test')) {
  for (const name of Object.keys(manifest.components)) {
    const fragment = extract(source, name);
    assert.throws(() => check(source.replace(fragment, fragment.replace(' ', '  '))), /Frozen feedback changed|Missing or ambiguous/);
    assert.throws(() => extract(source.replace(fragment, ''), name), /Missing or ambiguous/);
    assert.throws(() => extract(source + '\n' + fragment + (name === 'NAM_INLINE_TEMPLATE' ? '\n            : SYSTEM_INSTRUCTION' : ''), name), /Missing or ambiguous/);
  }
  console.log('Self-test: every component rejects in-memory changes, missing markers, and ambiguous duplicates.');
}
console.log(`PASS: ${Object.keys(manifest.components).length} current six-game feedback components and ${manifest.history.length} historical checkpoint match; verification is read-only.`);
