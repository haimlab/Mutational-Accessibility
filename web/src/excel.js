import { BASES, SIDE_CHAIN_GROUPS, codonsFor } from "./genetic-code.js";
import { aminoAcidName, translate } from "./simulate.js";

function s(value) {
  return { type: "s", value };
}

function n(value) {
  return { type: "n", value };
}

function pairs(rows) {
  return rows.map(([label, value]) => [
    s(label),
    typeof value === "number" ? n(value) : s(String(value)),
  ]);
}

function ordinal(number) {
  const mod100 = number % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${number}th`;
  switch (number % 10) {
    case 1: return `${number}st`;
    case 2: return `${number}nd`;
    case 3: return `${number}rd`;
    default: return `${number}th`;
  }
}

function mutationHeaders(steps) {
  return Array.from({ length: steps }, (_, index) => s(`${ordinal(index + 1)} mutation`));
}

function groupLabel(code) {
  return SIDE_CHAIN_GROUPS.find((group) => group.codes.includes(code))?.label ?? "";
}

function codeLabel(code) {
  return code === "*" ? "*" : code;
}

export function sortLabel(rowSort, sortColumn, sortDirection) {
  if (rowSort === "alpha") return "A–Z";
  if (rowSort === "sidechain") return "Chemical property";
  return `${ordinal(sortColumn + 1)} mutation, ${sortDirection === "asc" ? "ascending" : "descending"}`;
}

export function weightsSheet(weights) {
  return {
    name: "Weights",
    rows: [
      [s("From"), s("To A"), s("To C"), s("To G"), s("To U")],
      ...BASES.map((from) => [
        s(from),
        ...BASES.map((to) => n(weights[from][to])),
      ]),
      [],
      [s("A row is the base you have. A column is the base it changes into. The diagonal is fixed at zero. A weight of zero never happens.")],
    ],
  };
}

export function standardSheets({ outcome, rows, sortLabel: order, weights }) {
  const startAcid = translate(outcome.start);
  const info = pairs([
    ["Page", "All-AA Access"],
    ["Baseline codon", outcome.start],
    ["Baseline amino acid", aminoAcidName(startAcid)],
    ["No. of iterations", outcome.trials],
    ["Allowed substitutions", outcome.steps],
    ["Sort", order],
  ]);
  const headers = mutationHeaders(outcome.steps);

  const results = {
    name: "Results",
    rows: [
      ...info,
      [],
      [s("Amino acid"), s("Code"), s("Baseline"), s("Chemical property"), ...headers],
      ...rows.map((row) => [
        s(row.name),
        s(codeLabel(row.aminoAcid)),
        s(row.isStart ? "baseline" : ""),
        s(groupLabel(row.aminoAcid)),
        ...row.countsByStep.map((count) => n(count)),
      ]),
      [],
      [s("Each column sums to the number of iterations. Baseline marks the amino acid of the codon you typed.")],
    ],
  };

  const codonRows = [];
  rows.forEach((row) => {
    codonsFor(row.aminoAcid).forEach((codon) => {
      const counts = outcome.codonCounts[row.aminoAcid]?.[codon] || Array(outcome.steps).fill(0);
      codonRows.push([
        s(row.name),
        s(codeLabel(row.aminoAcid)),
        s(codon),
        s(codon === outcome.start ? "baseline" : ""),
        ...counts.map((count) => n(count)),
      ]);
    });
  });

  const codons = {
    name: "Codons",
    rows: [
      ...info,
      [],
      [s("Amino acid"), s("Code"), s("Codon"), s("Baseline"), ...headers],
      ...codonRows,
    ],
  };

  return [results, codons, weightsSheet(weights)];
}

export function targetSheets({ outcome, weights }) {
  const startAcid = translate(outcome.start);
  const targetName = aminoAcidName(outcome.target);
  const info = pairs([
    ["Page", "Target AA Access"],
    ["Baseline codon", outcome.start],
    ["Baseline amino acid", aminoAcidName(startAcid)],
    ["Target", `${targetName} (${outcome.target})`],
    ["No. of iterations", outcome.trials],
    ["Allowed substitutions", outcome.steps],
  ]);
  const headers = mutationHeaders(outcome.steps);
  const note = s("Once a run reaches the target, it stops mutating. A run that hits a stop codon first ends there as a failure. Reached, ended at stop codon, and stopped / target not reached add up to the number of iterations.");

  const summary = {
    name: "Summary",
    rows: [
      ...info,
      [],
      [note],
      [],
      [s("Runs"), ...headers],
      [s("Reached by this round"), ...outcome.reached.map((count) => n(count))],
      [s("New this round"), ...outcome.firstReach.map((count) => n(count))],
      [s("Ended at stop codon"), ...outcome.endedStop.map((count) => n(count))],
      [s("Stopped / Target not reached"), ...outcome.stillSearching.map((count) => n(count))],
    ],
  };

  const firstHeaders = [s("Codon"), ...headers.map((header) => s(`${header.value} · first reach`))];
  const reachedHeaders = [s("Codon"), ...headers.map((header) => s(`${header.value} · reached by this round`))];

  const codons = {
    name: "Codons",
    rows: [
      ...info,
      [],
      [s("Codon that first made the target")],
      [s("Each successful run is counted once, on the round and codon where it first reached the target.")],
      firstHeaders,
      ...codonsFor(outcome.target).map((codon) => [
        s(codon),
        ...(outcome.codonFirst[codon] || Array(outcome.steps).fill(0)).map((count) => n(count)),
      ]),
      [],
      [s("Reached by this round, by that codon")],
      [s("After a run reaches the target, that codon stays counted in later rounds.")],
      reachedHeaders,
      ...codonsFor(outcome.target).map((codon) => [
        s(codon),
        ...(outcome.codonReached[codon] || Array(outcome.steps).fill(0)).map((count) => n(count)),
      ]),
    ],
  };

  return [summary, codons, weightsSheet(weights)];
}
