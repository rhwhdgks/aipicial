#!/usr/bin/env node

import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const prdPath = path.join(root, "docs/baseline/v0.11/AI피셜_PRD_v0.11.md");
const outputPath = path.join(root, "backend/src/prototype/cards.generated.ts");

function fail(message) {
  throw new Error(`PROTOTYPE_CARD_GENERATION_FAILED: ${message}`);
}

function sectionBetween(source, startHeading, endHeading) {
  const start = source.indexOf(startHeading);
  const end = source.indexOf(endHeading, start + startHeading.length);
  if (start < 0 || end < 0 || end <= start) {
    fail(`missing section boundary ${startHeading} -> ${endHeading}`);
  }
  return source.slice(start, end);
}

function parseVersion(value, id) {
  const match = /^v([1-9][0-9]*)$/.exec(value);
  if (match === null) fail(`${id} has invalid version ${value}`);
  return Number(match[1]);
}

function assertSequentialIds(rows, prefix, expectedCount) {
  if (rows.length !== expectedCount) {
    fail(`${prefix} expected ${expectedCount} cards, found ${rows.length}`);
  }
  const seen = new Set();
  for (let index = 0; index < rows.length; index += 1) {
    const expected = `${prefix}-${String(index + 1).padStart(3, "0")}`;
    const actual = rows[index]?.id;
    if (actual !== expected) fail(`${prefix} expected ${expected}, found ${actual}`);
    if (seen.has(actual)) fail(`${prefix} duplicate ${actual}`);
    seen.add(actual);
  }
}

function tableCells(line) {
  return line.slice(1, -1).split("|").map((cell) => cell.trim());
}

function parseSal(section) {
  const rows = [];
  for (const line of section.split("\n")) {
    if (!/^\| SAL-[0-9]{3} \|/.test(line)) continue;
    const cells = tableCells(line);
    if (cells.length !== 3) fail(`SAL row has ${cells.length} columns: ${line}`);
    const [id, version, prompt] = cells;
    if (!id || !version || !prompt) fail(`SAL row has an empty field: ${line}`);
    rows.push({ id, version: parseVersion(version, id), prompt });
  }
  assertSequentialIds(rows, "SAL", 100);
  return rows;
}

function parseBalance(section) {
  const rows = [];
  for (const line of section.split("\n")) {
    if (!/^\| BAL-[0-9]{3} \|/.test(line)) continue;
    const cells = tableCells(line);
    if (cells.length !== 4) fail(`BAL row has ${cells.length} columns: ${line}`);
    const [id, version, optionA, optionB] = cells;
    if (!id || !version || !optionA || !optionB) {
      fail(`BAL row has an empty field: ${line}`);
    }
    rows.push({ id, version: parseVersion(version, id), optionA, optionB });
  }
  assertSequentialIds(rows, "BAL", 60);
  return rows;
}

function parseAct(section) {
  const rows = [];
  for (const line of section.split("\n")) {
    if (!/^\| ACT-[0-9]{3} \|/.test(line)) continue;
    const cells = tableCells(line);
    if (cells.length !== 3) fail(`ACT row has ${cells.length} columns: ${line}`);
    const [id, version, prompt] = cells;
    if (!id || !version || !prompt) fail(`ACT row has an empty field: ${line}`);
    rows.push({ id, version: parseVersion(version, id), prompt });
  }
  assertSequentialIds(rows, "ACT", 40);
  return rows;
}

function parseLiar(section) {
  const rows = [];
  for (const line of section.split("\n")) {
    if (!/^\| LIAR-[0-9]{3} \|/.test(line)) continue;
    const cells = tableCells(line);
    if (cells.length !== 5) fail(`LIAR row has ${cells.length} columns: ${line}`);
    const [id, version, location, jobA, jobB] = cells;
    if (!id || !version || !location || !jobA || !jobB) {
      fail(`LIAR row has an empty field: ${line}`);
    }
    rows.push({ id, version: parseVersion(version, id), location, jobA, jobB });
  }
  assertSequentialIds(rows, "LIAR", 40);
  return rows;
}

function generatedSource(salCards, actCards, liarCards, balanceCards) {
  return `/* This file is generated from the frozen PRD by scripts/generate_prototype_cards.mjs. */
/* All entries remain private-playtest candidates; generation does not enable them for launch. */

export const GENERATED_PROTOTYPE_SAL_CARDS = ${JSON.stringify(salCards, null, 2)} as const;

export const GENERATED_PROTOTYPE_ACT_CARDS = ${JSON.stringify(actCards, null, 2)} as const;

export const GENERATED_PROTOTYPE_LIAR_CARDS = ${JSON.stringify(liarCards, null, 2)} as const;

export const GENERATED_PROTOTYPE_BAL_CARDS = ${JSON.stringify(balanceCards, null, 2)} as const;
`;
}

const prd = await readFile(prdPath, "utf8");
const salCards = parseSal(sectionBetween(
  prd,
  "## 33. 이걸 살리네 카드 100장",
  "## 34. AI 연기대결 카드 40장",
));
const actCards = parseAct(sectionBetween(
  prd,
  "## 34. AI 연기대결 카드 40장",
  "## 35. 직업 라이어 카드 40쌍",
));
const liarCards = parseLiar(sectionBetween(
  prd,
  "## 35. 직업 라이어 카드 40쌍",
  "## 36. AI 밸런스 재판 카드 60장",
));
const balanceCards = parseBalance(sectionBetween(
  prd,
  "## 36. AI 밸런스 재판 카드 60장",
  "## 37. 최종 요약",
));
const output = generatedSource(salCards, actCards, liarCards, balanceCards);

if (process.argv.includes("--check")) {
  const current = await readFile(outputPath, "utf8").catch(() => "");
  if (current !== output) fail("generated card file is stale; run npm run generate:prototype-cards");
  console.log(`PROTOTYPE_CARD_SNAPSHOT=PASS SAL=${salCards.length} ACT=${actCards.length} LIAR=${liarCards.length} FROZEN_BAL=${balanceCards.length}`);
} else {
  await writeFile(outputPath, output, "utf8");
  console.log(`Generated ${salCards.length} SAL, ${actCards.length} ACT, ${liarCards.length} LIAR, and ${balanceCards.length} frozen BAL cards.`);
}
