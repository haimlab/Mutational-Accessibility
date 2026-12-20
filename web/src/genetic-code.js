export const BASES = ["A", "C", "G", "U"];

// Weights are from-base, then to-base. Zero means that change never happens.
export const SUBSTITUTION_TABLE = {
  A: { A: 0, C: 0.047, G: 0.108, U: 0.082 },
  C: { A: 0.059, C: 0, G: 0.004, U: 0.074 },
  G: { A: 0.25, C: 0.017, G: 0, U: 0.088 },
  U: { A: 0.019, C: 0.226, G: 0.027, U: 0 },
};

export const CODON_TABLE = {
  UUU: "F", UUC: "F", UUA: "L", UUG: "L",
  UCU: "S", UCC: "S", UCA: "S", UCG: "S",
  UAU: "Y", UAC: "Y", UAA: "*", UAG: "*",
  UGU: "C", UGC: "C", UGA: "*", UGG: "W",
  CUU: "L", CUC: "L", CUA: "L", CUG: "L",
  CCU: "P", CCC: "P", CCA: "P", CCG: "P",
  CAU: "H", CAC: "H", CAA: "Q", CAG: "Q",
  CGU: "R", CGC: "R", CGA: "R", CGG: "R",
  AUU: "I", AUC: "I", AUA: "I", AUG: "M",
  ACU: "T", ACC: "T", ACA: "T", ACG: "T",
  AAU: "N", AAC: "N", AAA: "K", AAG: "K",
  AGU: "S", AGC: "S", AGA: "R", AGG: "R",
  GUU: "V", GUC: "V", GUA: "V", GUG: "V",
  GCU: "A", GCC: "A", GCA: "A", GCG: "A",
  GAU: "D", GAC: "D", GAA: "E", GAG: "E",
  GGU: "G", GGC: "G", GGA: "G", GGG: "G",
};

export const AMINO_ACIDS = {
  A: "Alanine",
  R: "Arginine",
  N: "Asparagine",
  D: "Aspartic acid",
  C: "Cysteine",
  E: "Glutamic acid",
  Q: "Glutamine",
  G: "Glycine",
  H: "Histidine",
  I: "Isoleucine",
  L: "Leucine",
  K: "Lysine",
  M: "Methionine",
  F: "Phenylalanine",
  P: "Proline",
  S: "Serine",
  T: "Threonine",
  W: "Tryptophan",
  Y: "Tyrosine",
  V: "Valine",
  "*": "Stop",
};

export const SIDE_CHAIN_GROUPS = [
  { id: "stop", label: "Stop", codes: ["*"] },
  { id: "acidic", label: "Acidic", codes: ["E", "D"] },
  { id: "basic", label: "Basic", codes: ["R", "K", "H"] },
  { id: "polar", label: "Polar", codes: ["Q", "N", "S", "T"] },
  { id: "special", label: "Special", codes: ["P", "G", "C"] },
  { id: "hydrophobic", label: "Hydrophobic", codes: ["A", "V", "I", "L", "M"] },
  { id: "aromatic", label: "Aromatic", codes: ["F", "Y", "W"] },
];

export function sideChainRank(code) {
  for (let group = 0; group < SIDE_CHAIN_GROUPS.length; group += 1) {
    const index = SIDE_CHAIN_GROUPS[group].codes.indexOf(code);
    if (index >= 0) return group * 10 + index;
  }
  return 999;
}

export function parseTarget(value) {
  const text = String(value ?? "").trim();
  if (!text) return { ok: true, code: null };
  const upper = text.toUpperCase();
  if (upper === "*" || upper === "STOP") return { ok: true, code: "*" };
  if (upper.length === 1 && AMINO_ACIDS[upper]) return { ok: true, code: upper };
  const named = Object.entries(AMINO_ACIDS).find(([, name]) => name.toUpperCase() === upper);
  if (named) return { ok: true, code: named[0] };
  return { ok: false, code: null };
}

export function codonsFor(aminoAcid) {
  return Object.entries(CODON_TABLE)
    .filter(([, code]) => code === aminoAcid)
    .map(([codon]) => codon);
}

export function cloneWeights(table = SUBSTITUTION_TABLE) {
  return Object.fromEntries(BASES.map((from) => [from, { ...table[from] }]));
}

export function substitutionWeight(from, to, table = SUBSTITUTION_TABLE) {
  const row = table[from];
  if (!row || row[to] === undefined) {
    throw new Error(`Unknown base pair ${from} to ${to}`);
  }
  return row[to];
}
