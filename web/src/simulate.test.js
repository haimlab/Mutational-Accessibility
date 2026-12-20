import assert from "node:assert/strict";
import test from "node:test";
import { AMINO_ACIDS, CODON_TABLE, SIDE_CHAIN_GROUPS, SUBSTITUTION_TABLE, codonsFor, parseTarget, substitutionWeight } from "./genetic-code.js";
import { mutate, parseCodon, parseSteps, parseWalks, simulate, simulateTarget, translate, walk } from "./simulate.js";

function scripted(values) {
  let index = 0;
  return () => {
    if (index >= values.length) {
      throw new Error("Random source ran out of values.");
    }
    const value = values[index];
    index += 1;
    return value;
  };
}

test("default substitution weights match the supplied table", () => {
  assert.equal(substitutionWeight("A", "A"), 0);
  assert.equal(substitutionWeight("C", "A"), 0.059);
  assert.equal(substitutionWeight("U", "A"), 0.019);
  assert.equal(substitutionWeight("G", "A"), 0.25);
  assert.equal(substitutionWeight("A", "C"), 0.047);
  assert.equal(substitutionWeight("C", "C"), 0);
  assert.equal(substitutionWeight("U", "C"), 0.226);
  assert.equal(substitutionWeight("G", "C"), 0.017);
  assert.equal(substitutionWeight("A", "U"), 0.082);
  assert.equal(substitutionWeight("C", "U"), 0.074);
  assert.equal(substitutionWeight("U", "U"), 0);
  assert.equal(substitutionWeight("G", "U"), 0.088);
  assert.equal(substitutionWeight("A", "G"), 0.108);
  assert.equal(substitutionWeight("C", "G"), 0.004);
  assert.equal(substitutionWeight("U", "G"), 0.027);
  assert.equal(substitutionWeight("G", "G"), 0);
  for (const base of ["A", "C", "G", "U"]) {
    assert.equal(SUBSTITUTION_TABLE[base][base], 0);
  }
});

test("translates every codon, including valine and stop", () => {
  assert.equal(Object.keys(CODON_TABLE).length, 64);
  for (const aminoAcid of Object.values(CODON_TABLE)) {
    assert.ok(AMINO_ACIDS[aminoAcid]);
  }
  assert.equal(translate("GUA"), "V");
  assert.equal(translate("GUU"), "V");
  assert.equal(translate("UAA"), "*");
  assert.equal(translate("UAG"), "*");
  assert.equal(translate("UGA"), "*");
});

test("the same position may change back to the base it just left", () => {
  const result = walk("GUA", 2, scripted([0.9, 0.83, 0.9, 0]));
  assert.equal(result.steps[0].codon, "GUU");
  assert.equal(result.steps[0].toBase, "U");
  assert.equal(result.steps[1].codon, "GUA");
  assert.equal(result.steps[1].position, 2);
  assert.equal(result.steps[1].toBase, "A");
});

test("a base with all the weight is the one that is written", () => {
  const weights = {
    A: { A: 0, C: 0, G: 0, U: 1 },
    C: { A: 1, C: 0, G: 0, U: 0 },
    G: { A: 1, C: 0, G: 0, U: 0 },
    U: { A: 1, C: 0, G: 0, U: 0 },
  };
  const result = mutate("GUA", scripted([0.9, 0.2]), weights);
  assert.equal(result.codon, "GUU");
});

test("valine codons are GUU, GUC, GUA, and GUG, and codon counts add up", () => {
  assert.deepEqual(codonsFor("V"), ["GUU", "GUC", "GUA", "GUG"]);
  const result = simulate("GUA", 2, 40, () => 0.4);
  for (const [aminoAcid, steps] of Object.entries(result.counts)) {
    steps.forEach((total, index) => {
      const codonSum = Object.values(result.codonCounts[aminoAcid]).reduce((sum, row) => sum + row[index], 0);
      assert.equal(codonSum, total);
    });
    for (const codon of Object.keys(result.codonCounts[aminoAcid])) {
      assert.equal(CODON_TABLE[codon], aminoAcid);
    }
  }
});

test("each mutation column sums to the trial count", () => {
  const trials = 40;
  const steps = 3;
  const result = simulate("GUA", steps, trials, () => 0.5);
  const totals = Array(steps).fill(0);

  for (const counts of Object.values(result.counts)) {
    assert.equal(counts.length, steps);
    counts.forEach((count, index) => {
      totals[index] += count;
    });
  }

  assert.deepEqual(totals, [trials, trials, trials]);
});

test("reads T as U and accepts a step count from 1 to 20", () => {
  assert.equal(parseCodon("gta"), "GUA");
  assert.equal(parseCodon(" GUA "), "GUA");
  assert.equal(parseCodon("GU"), null);
  assert.equal(parseCodon("GUX"), null);
  assert.equal(parseSteps("3"), 3);
  assert.equal(parseSteps(1), 1);
  assert.equal(parseSteps("0"), null);
  assert.equal(parseSteps("21"), null);
  assert.equal(parseSteps("3.5"), null);
  assert.equal(parseWalks("100"), 100);
  assert.equal(parseWalks(1), 1);
  assert.equal(parseWalks("100000"), 100000);
  assert.equal(parseWalks("0"), null);
  assert.equal(parseWalks("100001"), null);
  assert.deepEqual(parseTarget(""), { ok: true, code: null });
  assert.deepEqual(parseTarget("t"), { ok: true, code: "T" });
  assert.deepEqual(parseTarget("Threonine"), { ok: true, code: "T" });
  assert.deepEqual(parseTarget("Stop"), { ok: true, code: "*" });
  assert.equal(parseTarget("Z").ok, false);
});

test("side-chain groups list every amino acid once, in the given order", () => {
  const codes = SIDE_CHAIN_GROUPS.flatMap((group) => group.codes);
  assert.deepEqual(codes, ["*", "E", "D", "R", "K", "H", "Q", "N", "S", "T", "P", "G", "C", "A", "V", "I", "L", "M", "F", "Y", "W"]);
  assert.equal(codes.length, Object.keys(AMINO_ACIDS).length);
  assert.equal(new Set(codes).size, codes.length);
});

test("a targeted run stops once it reaches the target and stays counted", () => {
  const result = simulateTarget("GUA", "T", 3, 1, scripted([0, 0, 0.4, 0.1]));
  assert.deepEqual(result.reached, [0, 1, 1]);
  assert.deepEqual(result.firstReach, [0, 1, 0]);
  assert.deepEqual(result.endedStop, [0, 0, 0]);
  assert.deepEqual(result.stillSearching, [1, 0, 0]);
  assert.deepEqual(result.codonReached.ACA, [0, 1, 1]);
  assert.deepEqual(result.codonFirst.ACA, [0, 1, 0]);
  assert.deepEqual(result.codonReached.ACU, [0, 0, 0]);
});

test("a targeted run that hits a stop codon ends there as a failure", () => {
  const result = simulateTarget("UUA", "T", 3, 1, scripted([0.4, 0]));
  assert.deepEqual(result.reached, [0, 0, 0]);
  assert.deepEqual(result.firstReach, [0, 0, 0]);
  assert.deepEqual(result.endedStop, [1, 1, 1]);
  assert.deepEqual(result.stillSearching, [0, 0, 0]);
});

test("targeted columns stay non-decreasing for reached and sum to the trial count", () => {
  const trials = 40;
  const steps = 3;
  const result = simulateTarget("GUA", "T", steps, trials, () => 0.5);
  for (let index = 0; index < steps; index += 1) {
    assert.equal(result.reached[index] + result.endedStop[index] + result.stillSearching[index], trials);
    if (index > 0) {
      assert.ok(result.reached[index] >= result.reached[index - 1]);
      assert.equal(result.firstReach[index], result.reached[index] - result.reached[index - 1]);
    } else {
      assert.equal(result.firstReach[0], result.reached[0]);
    }
    const codonSum = Object.values(result.codonReached).reduce((sum, row) => sum + row[index], 0);
    assert.equal(codonSum, result.reached[index]);
  }
});
