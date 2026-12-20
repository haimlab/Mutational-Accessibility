import assert from "node:assert/strict";
import test from "node:test";
import { SUBSTITUTION_TABLE } from "./genetic-code.js";
import { sortLabel, standardSheets, targetSheets } from "./excel.js";
import { buildWorkbook } from "./xlsx.js";

function values(rows) {
  return rows.map((row) => row.map((cell) => cell?.value ?? ""));
}

test("sort labels match the on-page buttons", () => {
  assert.equal(sortLabel("alpha", 0, "desc"), "A–Z");
  assert.equal(sortLabel("sidechain", 0, "desc"), "Chemical property");
  assert.equal(sortLabel("count", 0, "desc"), "1st mutation, descending");
  assert.equal(sortLabel("count", 2, "asc"), "3rd mutation, ascending");
});

test("21 AA workbook matches the page table and tags the start codon", () => {
  const outcome = {
    start: "GUA",
    steps: 2,
    trials: 10,
    counts: {
      V: [8, 5],
      A: [2, 5],
    },
    codonCounts: {
      V: { GUA: [5, 2], GUU: [3, 3] },
      A: { GCA: [2, 5] },
    },
  };
  const rows = [
    { aminoAcid: "V", name: "Valine", countsByStep: [8, 5], isStart: true },
    { aminoAcid: "A", name: "Alanine", countsByStep: [2, 5], isStart: false },
  ];
  const sheets = standardSheets({
    outcome,
    rows,
    sortLabel: "A–Z",
    weights: SUBSTITUTION_TABLE,
  });

  assert.deepEqual(sheets.map((sheet) => sheet.name), ["Results", "Codons", "Weights"]);

  const results = values(sheets[0].rows);
  assert.deepEqual(results[0], ["Page", "All-AA Access"]);
  assert.deepEqual(results[1], ["Baseline codon", "GUA"]);
  assert.deepEqual(results[2], ["Baseline amino acid", "Valine"]);
  assert.deepEqual(results[5], ["Sort", "A–Z"]);
  assert.ok(results[7].includes("Baseline"));
  assert.ok(results[7].includes("Chemical property"));
  assert.deepEqual(results[8].slice(0, 4), ["Valine", "V", "baseline", "Hydrophobic"]);
  assert.deepEqual(results[8].slice(4), [8, 5]);
  assert.equal(results[9][2], "");

  const codons = values(sheets[1].rows);
  const gua = codons.find((row) => row[2] === "GUA");
  assert.deepEqual(gua.slice(0, 4), ["Valine", "V", "GUA", "baseline"]);
  assert.deepEqual(gua.slice(4), [5, 2]);

  const weights = values(sheets[2].rows);
  assert.equal(weights[1][0], "A");
  assert.equal(weights[1][1], 0);
  assert.equal(weights[3][1], 0.25);

  const text = new TextDecoder().decode(buildWorkbook(sheets));
  assert.match(text, /sheet name="Results"/);
  assert.match(text, /sheet name="Codons"/);
  assert.match(text, /sheet name="Weights"/);
});

test("Target workbook uses the absorbing counts and first-reach codons", () => {
  const outcome = {
    start: "GUA",
    target: "T",
    steps: 3,
    trials: 1000,
    reached: [0, 130, 209],
    firstReach: [0, 130, 79],
    endedStop: [0, 16, 31],
    stillSearching: [1000, 854, 760],
    codonFirst: {
      ACU: [0, 0, 24],
      ACC: [0, 0, 13],
      ACA: [0, 130, 4],
      ACG: [0, 0, 38],
    },
    codonReached: {
      ACU: [0, 0, 24],
      ACC: [0, 0, 13],
      ACA: [0, 130, 134],
      ACG: [0, 0, 38],
    },
  };
  const sheets = targetSheets({ outcome, weights: SUBSTITUTION_TABLE });
  assert.deepEqual(sheets.map((sheet) => sheet.name), ["Summary", "Codons", "Weights"]);

  const summary = values(sheets[0].rows);
  assert.deepEqual(summary[0], ["Page", "Target AA Access"]);
  assert.deepEqual(summary[3], ["Target", "Threonine (T)"]);
  const reached = summary.find((row) => row[0] === "Reached by this round");
  assert.deepEqual(reached.slice(1), [0, 130, 209]);
  const searching = summary.find((row) => row[0] === "Stopped / Target not reached");
  assert.deepEqual(searching.slice(1), [1000, 854, 760]);

  const codons = values(sheets[1].rows);
  const firstAca = codons.find((row) => row[0] === "ACA" && row[1] === 0 && row[2] === 130);
  assert.ok(firstAca);
  const keptAca = codons.find((row) => row[0] === "ACA" && row[2] === 130 && row[3] === 134);
  assert.ok(keptAca);
});
