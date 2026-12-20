import {
  AMINO_ACIDS,
  BASES,
  CODON_TABLE,
  SUBSTITUTION_TABLE,
  codonsFor,
  substitutionWeight,
} from "./genetic-code.js?v=tabs";

export const DEFAULT_WALKS = 1000;
export const MIN_WALKS = 1;
export const MAX_WALKS = 100000;
export const MIN_STEPS = 1;
export const MAX_STEPS = 20;

export function translate(codon) {
  const aminoAcid = CODON_TABLE[codon];
  if (!aminoAcid) {
    throw new Error(`Unknown codon ${codon}`);
  }
  return aminoAcid;
}

export function aminoAcidName(code) {
  const name = AMINO_ACIDS[code];
  if (!name) {
    throw new Error(`Unknown amino acid ${code}`);
  }
  return name;
}

function legalChoices(fromBase, weights) {
  return BASES
    .map((base) => ({
      base,
      weight: substitutionWeight(fromBase, base, weights),
    }))
    .filter((choice) => choice.weight > 0);
}

function weightedPick(choices, rng) {
  const total = choices.reduce((sum, choice) => sum + choice.weight, 0);
  let mark = rng() * total;
  for (const choice of choices) {
    if (mark < choice.weight) return choice;
    mark -= choice.weight;
  }
  return choices[choices.length - 1];
}

function pickPosition(codon, weights, rng) {
  const roll = rng();
  const first = Math.min(codon.length - 1, Math.floor(roll * codon.length));
  if (legalChoices(codon[first], weights).length > 0) return first;

  const open = [];
  for (let position = 0; position < codon.length; position += 1) {
    if (legalChoices(codon[position], weights).length > 0) open.push(position);
  }
  if (open.length === 0) {
    throw new Error("No legal mutation from this codon.");
  }
  const fallback = rng();
  return open[Math.min(open.length - 1, Math.floor(fallback * open.length))];
}

export function mutate(codon, rng, weights = SUBSTITUTION_TABLE) {
  const position = pickPosition(codon, weights, rng);
  const fromBase = codon[position];
  const chosen = weightedPick(legalChoices(fromBase, weights), rng);
  const next = `${codon.slice(0, position)}${chosen.base}${codon.slice(position + 1)}`;
  return {
    codon: next,
    position,
    fromBase,
    toBase: chosen.base,
  };
}

export function walk(start, steps, rng, weights = SUBSTITUTION_TABLE) {
  let codon = start;
  const stepsTaken = [];

  for (let index = 0; index < steps; index += 1) {
    const next = mutate(codon, rng, weights);
    codon = next.codon;
    stepsTaken.push({
      codon,
      aminoAcid: translate(codon),
      position: next.position,
      fromBase: next.fromBase,
      toBase: next.toBase,
    });
  }

  return {
    start,
    startAminoAcid: translate(start),
    steps: stepsTaken,
  };
}

export function simulate(start, steps, trials = DEFAULT_WALKS, rng = Math.random, weights = SUBSTITUTION_TABLE) {
  const counts = {};
  const codonCounts = {};

  for (let trial = 0; trial < trials; trial += 1) {
    const result = walk(start, steps, rng, weights);
    result.steps.forEach((step, index) => {
      if (!counts[step.aminoAcid]) {
        counts[step.aminoAcid] = Array(steps).fill(0);
      }
      counts[step.aminoAcid][index] += 1;

      if (!codonCounts[step.aminoAcid]) codonCounts[step.aminoAcid] = {};
      if (!codonCounts[step.aminoAcid][step.codon]) {
        codonCounts[step.aminoAcid][step.codon] = Array(steps).fill(0);
      }
      codonCounts[step.aminoAcid][step.codon][index] += 1;
    });
  }

  return { start, steps, trials, counts, codonCounts };
}

export function simulateTarget(start, target, steps, trials = DEFAULT_WALKS, rng = Math.random, weights = SUBSTITUTION_TABLE) {
  const reached = Array(steps).fill(0);
  const firstReach = Array(steps).fill(0);
  const endedStop = Array(steps).fill(0);
  const stillSearching = Array(steps).fill(0);
  const codonFirst = {};
  const codonReached = {};

  for (const codon of codonsFor(target)) {
    codonFirst[codon] = Array(steps).fill(0);
    codonReached[codon] = Array(steps).fill(0);
  }

  for (let trial = 0; trial < trials; trial += 1) {
    let codon = start;
    let reachedAt = null;
    let reachedCodon = null;
    let stopAt = null;

    for (let index = 0; index < steps; index += 1) {
      const next = mutate(codon, rng, weights);
      codon = next.codon;
      const aminoAcid = translate(codon);
      if (aminoAcid === target) {
        reachedAt = index;
        reachedCodon = codon;
        break;
      }
      if (aminoAcid === "*") {
        stopAt = index;
        break;
      }
    }

    for (let index = 0; index < steps; index += 1) {
      if (reachedAt !== null && reachedAt <= index) {
        reached[index] += 1;
        codonReached[reachedCodon][index] += 1;
        if (reachedAt === index) {
          firstReach[index] += 1;
          codonFirst[reachedCodon][index] += 1;
        }
      } else if (stopAt !== null && stopAt <= index) {
        endedStop[index] += 1;
      } else {
        stillSearching[index] += 1;
      }
    }
  }

  return {
    start,
    target,
    steps,
    trials,
    reached,
    firstReach,
    endedStop,
    stillSearching,
    codonFirst,
    codonReached,
  };
}

export function normalizeCodon(value) {
  return String(value).trim().toUpperCase().replaceAll("T", "U");
}

export function parseCodon(value) {
  const codon = normalizeCodon(value);
  return /^[ACGU]{3}$/.test(codon) ? codon : null;
}

export function parseSteps(value) {
  return parseWholeNumber(value, MIN_STEPS, MAX_STEPS);
}

export function parseWalks(value) {
  return parseWholeNumber(value, MIN_WALKS, MAX_WALKS);
}

function parseWholeNumber(value, min, max) {
  const text = String(value).trim();
  if (!/^\d+$/.test(text)) return null;
  const number = Number(text);
  return number >= min && number <= max ? number : null;
}
