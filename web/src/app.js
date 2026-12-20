import { BASES, SIDE_CHAIN_GROUPS, SUBSTITUTION_TABLE, cloneWeights, codonsFor, parseTarget, sideChainRank } from "./genetic-code.js?v=tabs";
import { aminoAcidName, parseCodon, parseSteps, parseWalks, simulate, simulateTarget, translate } from "./simulate.js?v=tabs";
import { sortLabel, standardSheets, targetSheets } from "./excel.js?v=rename";
import { buildWorkbook } from "./xlsx.js?v=excel";

const tiles = [...document.querySelectorAll(".tile")];
const stepsInput = document.querySelector("#steps");
const walksInput = document.querySelector("#walks");
const targetInput = document.querySelector("#target");
const form = document.querySelector("#walk-form");
const codonNote = document.querySelector("#codon-note");
const stepsNote = document.querySelector("#steps-note");
const walksNote = document.querySelector("#walks-note");
const targetNote = document.querySelector("#target-note");
const startLine = document.querySelector("#start-line");
const sumLine = document.querySelector("#sum-line");
const downloadButton = document.querySelector("#download");
const tableHead = document.querySelector("#fraction-table thead");
const tableBody = document.querySelector("#fraction-table tbody");
const standardResults = document.querySelector("#standard-results");
const targetResults = document.querySelector("#target-results");
const targetWorkflowLine = document.querySelector("#target-workflow-line");
const targetStartLine = document.querySelector("#target-start-line");
const targetSumLine = document.querySelector("#target-sum-line");
const targetDownload = document.querySelector("#target-download");
const targetHead = document.querySelector("#target-table thead");
const targetBody = document.querySelector("#target-table tbody");
const chartSvg = document.querySelector("#target-chart");
const chartTip = document.querySelector("#chart-tip");
const chartScale = document.querySelector("#chart-scale");
const targetGhost = document.querySelector("#target-ghost");
const weightsDialog = document.querySelector("#weights-dialog");
const weightsForm = document.querySelector("#weights-form");
const weightsBody = document.querySelector("#weights-body");
const weightsError = document.querySelector("#weights-error");
const weightsOpen = document.querySelector("#weights-open");
const weightsFlag = document.querySelector("#weights-flag");
const runMeta = document.querySelector("#run-meta");
const targetRunMeta = document.querySelector("#target-run-meta");

const view = {
  page: "standard",
  standardOutcome: null,
  targetOutcome: null,
  sortColumn: 0,
  sortDirection: "desc",
  rowSort: "count",
  weights: cloneWeights(),
  openAminoAcids: new Set(),
  targetOpen: false,
  standardRun: null,
  targetRun: null,
};

buildWeightsGrid();
showPage(pageFromHash());
window.addEventListener("hashchange", () => showPage(pageFromHash()));
keepAlive();
form.addEventListener("input", syncStale);
document.querySelectorAll(".stale-run").forEach((button) => {
  button.addEventListener("click", () => form.requestSubmit());
});

tiles.forEach((tile, index) => {
  tile.addEventListener("input", () => {
    const letter = tile.value.toUpperCase().replace(/[^ACGTU]/g, "").slice(-1);
    tile.value = letter;
    if (letter && index < tiles.length - 1) tiles[index + 1].focus();
    clearCodonState();
  });

  tile.addEventListener("keydown", (event) => {
    if (event.key === "Backspace" && tile.value === "" && index > 0) {
      tiles[index - 1].focus();
      tiles[index - 1].value = "";
      event.preventDefault();
    }
    if (event.key === "ArrowLeft" && index > 0) {
      tiles[index - 1].focus();
      event.preventDefault();
    }
    if (event.key === "ArrowRight" && index < tiles.length - 1) {
      tiles[index + 1].focus();
      event.preventDefault();
    }
  });

  tile.addEventListener("paste", (event) => {
    const letters = event.clipboardData.getData("text").toUpperCase().replace(/[^ACGTU]/g, "");
    if (!letters) return;
    event.preventDefault();
    if (letters.length === 1) {
      tile.value = letters;
      if (index < tiles.length - 1) tiles[index + 1].focus();
    } else {
      letters.slice(0, tiles.length).split("").forEach((letter, offset) => {
        tiles[offset].value = letter;
      });
      tiles[Math.min(letters.length, tiles.length) - 1].focus();
    }
    clearCodonState();
  });

  tile.addEventListener("focus", () => tile.select());
});

document.querySelectorAll(".stepper").forEach((stepper) => {
  const input = stepper.querySelector("input");
  stepper.querySelectorAll(".stepper-btn").forEach((button) => {
    button.addEventListener("click", () => {
      const min = Number(input.min);
      const max = Number(input.max);
      const current = Number(input.value);
      const base = input.value.trim() !== "" && Number.isFinite(current) ? current : min - 1;
      const next = Math.min(max, Math.max(min, base + Number(button.dataset.step)));
      input.value = String(next);
      input.dispatchEvent(new Event("input", { bubbles: true }));
    });
  });
});

stepsInput.addEventListener("input", () => {
  stepsNote.textContent = "";
  stepsInput.removeAttribute("aria-invalid");
});

walksInput.addEventListener("input", () => {
  walksNote.textContent = "";
  walksInput.removeAttribute("aria-invalid");
});

function syncTargetGhost() {
  targetGhost.hidden = targetInput.value.trim() !== "";
}

targetInput.addEventListener("input", () => {
  targetNote.textContent = "";
  targetInput.removeAttribute("aria-invalid");
  syncTargetGhost();
});

form.addEventListener("submit", (event) => {
  event.preventDefault();
  const raw = tiles.map((tile) => tile.value).join("");
  const codon = parseCodon(raw);
  const steps = parseSteps(stepsInput.value);
  const walks = parseWalks(walksInput.value);
  let valid = true;

  if (!codon) {
    codonNote.textContent = "Enter three bases: A, C, G, or U.";
    codonNote.classList.remove("is-quiet");
    tiles.forEach((tile) => tile.setAttribute("aria-invalid", "true"));
    valid = false;
  } else {
    codon.split("").forEach((base, index) => {
      tiles[index].value = base;
    });
    tiles.forEach((tile) => tile.removeAttribute("aria-invalid"));
    if (raw.toUpperCase().includes("T")) {
      codonNote.textContent = "T is read as U.";
      codonNote.classList.add("is-quiet");
    } else {
      codonNote.textContent = "";
      codonNote.classList.remove("is-quiet");
    }
  }

  if (steps === null) {
    stepsNote.textContent = "Use a whole number from 1 to 20.";
    stepsInput.setAttribute("aria-invalid", "true");
    valid = false;
  } else {
    stepsInput.value = String(steps);
    stepsNote.textContent = "";
    stepsInput.removeAttribute("aria-invalid");
  }

  if (walks === null) {
    walksNote.textContent = "Use a whole number from 1 to 100,000.";
    walksInput.setAttribute("aria-invalid", "true");
    valid = false;
  } else {
    walksInput.value = String(walks);
    walksNote.textContent = "";
    walksInput.removeAttribute("aria-invalid");
  }

  let targetCode = null;
  if (view.page === "target") {
    const target = parseTarget(targetInput.value);
    if (!target.ok) {
      targetNote.textContent = "Use one amino acid letter, such as T.";
      targetInput.setAttribute("aria-invalid", "true");
      valid = false;
    } else if (!target.code) {
      targetNote.textContent = "Enter a target amino acid, such as T.";
      targetInput.setAttribute("aria-invalid", "true");
      valid = false;
    } else if (target.code === "*") {
      targetNote.textContent = "Stop is not a target.";
      targetInput.setAttribute("aria-invalid", "true");
      valid = false;
    } else if (codon && translate(codon) === target.code) {
      targetNote.textContent = `${codon} already makes ${aminoAcidName(target.code)}. Pick a different target.`;
      targetInput.setAttribute("aria-invalid", "true");
      valid = false;
    } else {
      targetNote.textContent = "";
      targetInput.removeAttribute("aria-invalid");
      targetInput.value = target.code;
      targetCode = target.code;
      syncTargetGhost();
    }
  }

  if (!valid) return;

  if (view.page === "target") {
    view.targetOutcome = simulateTarget(codon, targetCode, steps, walks, Math.random, view.weights);
    view.targetRun = { inputs: currentInputs("target"), weights: cloneTable(view.weights), custom: isCustomWeights(view.weights) };
    view.targetOpen = true;
    paintTarget();
    targetResults.hidden = false;
    syncStale();
    return;
  }

  if (view.sortColumn >= steps) {
    view.sortColumn = 0;
    view.sortDirection = "desc";
  }
  view.openAminoAcids = new Set();
  view.standardOutcome = simulate(codon, steps, walks, Math.random, view.weights);
  view.standardRun = { inputs: currentInputs("standard"), weights: cloneTable(view.weights), custom: isCustomWeights(view.weights) };
  paintStandard();
  standardResults.hidden = false;
  syncStale();
});

downloadButton.addEventListener("click", () => {
  const outcome = view.standardOutcome;
  if (!outcome) return;
  downloadExcel(
    standardSheets({
      outcome,
      rows: tableRows(),
      sortLabel: sortLabel(view.rowSort, view.sortColumn, view.sortDirection),
      weights: view.standardRun.weights,
    }),
    `MutationalAccessibility_${outcome.start}_${outcome.trials}.xlsx`,
  );
});

targetDownload.addEventListener("click", () => {
  const outcome = view.targetOutcome;
  if (!outcome) return;
  downloadExcel(
    targetSheets({
      outcome,
      weights: view.targetRun.weights,
    }),
    `MutationalAccessibility_${outcome.start}_${outcome.target}_${outcome.trials}.xlsx`,
  );
});

tableBody.addEventListener("click", (event) => {
  const button = event.target.closest(".aa-toggle");
  if (!button || !view.standardOutcome) return;
  const aminoAcid = button.dataset.aminoAcid;
  if (view.openAminoAcids.has(aminoAcid)) view.openAminoAcids.delete(aminoAcid);
  else view.openAminoAcids.add(aminoAcid);
  paintStandardTable();
});

tableHead.addEventListener("click", (event) => {
  const button = event.target.closest(".sort-btn");
  if (!button || !view.standardOutcome) return;
  const column = Number(button.dataset.column);
  if (view.rowSort === "count" && column === view.sortColumn) {
    view.sortDirection = view.sortDirection === "desc" ? "asc" : "desc";
  } else {
    view.sortColumn = column;
    view.sortDirection = "desc";
  }
  view.rowSort = "count";
  syncSortButtons();
  paintStandardTable();
});

document.querySelectorAll(".sort-mode").forEach((button) => {
  button.addEventListener("click", () => {
    const next = button.dataset.rowSort;
    view.rowSort = view.rowSort === next ? "count" : next;
    syncSortButtons();
    if (view.standardOutcome) paintStandardTable();
  });
});

targetBody.addEventListener("click", (event) => {
  const button = event.target.closest(".aa-toggle");
  if (!button || !view.targetOutcome) return;
  view.targetOpen = !view.targetOpen;
  paintTargetTable();
});

function pageFromHash() {
  const hash = window.location.hash.replace("#", "");
  if (hash === "target" || hash === "about") return hash;
  return "standard";
}

function showPage(page) {
  view.page = page;
  document.body.dataset.page = page;
  document.querySelectorAll(".tab").forEach((tab) => {
    const active = tab.dataset.page === page;
    tab.classList.toggle("is-active", active);
    if (active) tab.setAttribute("aria-current", "page");
    else tab.removeAttribute("aria-current");
  });
  syncStale();
}

function currentInputs(page) {
  const inputs = {
    codon: parseCodon(tiles.map((tile) => tile.value).join("")),
    steps: parseSteps(stepsInput.value),
    walks: parseWalks(walksInput.value),
    weights: JSON.stringify(view.weights),
  };
  if (page === "target") inputs.target = parseTarget(targetInput.value).code ?? null;
  return JSON.stringify(inputs);
}

function syncStale() {
  [
    [standardResults, view.standardRun, "standard"],
    [targetResults, view.targetRun, "target"],
  ].forEach(([section, run, page]) => {
    const stale = Boolean(run) && run.inputs !== currentInputs(page);
    section.classList.toggle("is-stale", stale);
    section.querySelector(".stale-note").hidden = !stale;
  });
}

function cloneTable(table) {
  return Object.fromEntries(Object.entries(table).map(([from, row]) => [from, { ...row }]));
}

function isCustomWeights(table) {
  return BASES.some((from) => BASES.some((to) => from !== to
    && Math.abs(table[from][to] - SUBSTITUTION_TABLE[from][to]) > 1e-9));
}

function syncWeightsFlag() {
  const custom = isCustomWeights(view.weights);
  weightsFlag.hidden = !custom;
  weightsOpen.classList.toggle("is-custom", custom);
}

function paintRunMeta(node, outcome, run) {
  const parts = [
    `${outcome.steps} allowed substitution${outcome.steps === 1 ? "" : "s"}`,
    `${outcome.trials.toLocaleString("en-US")} iterations`,
    run.custom ? "Custom weights" : "Default weights",
  ];
  node.replaceChildren(...parts.map((text, index) => {
    const chip = document.createElement("span");
    chip.className = index === 2 && run.custom ? "meta-chip is-custom" : "meta-chip";
    chip.textContent = text;
    return chip;
  }));
}

function clearCodonState() {
  codonNote.textContent = "";
  codonNote.classList.remove("is-quiet");
  tiles.forEach((tile) => tile.removeAttribute("aria-invalid"));
}

function paintStandard() {
  const outcome = view.standardOutcome;
  const trialsLabel = outcome.trials.toLocaleString("en-US");
  paintStartLine(startLine, outcome.start);
  paintRunMeta(runMeta, outcome, view.standardRun);
  sumLine.textContent = `Each column sums to ${trialsLabel}.`;
  syncSortButtons();
  paintStandardTable();
}

function paintStartLine(node, start) {
  node.replaceChildren();
  const kicker = document.createElement("span");
  kicker.className = "start-kicker";
  kicker.textContent = "Baseline";
  const codon = document.createElement("span");
  codon.className = "start-codon";
  codon.textContent = start;
  const name = document.createElement("span");
  name.className = "start-name";
  name.textContent = aminoAcidName(translate(start));
  node.append(kicker, codon, name);
}

function tableRows() {
  const outcome = view.standardOutcome;
  const startAcid = translate(outcome.start);
  return Object.entries(outcome.counts)
    .map(([aminoAcid, countsByStep]) => ({
      aminoAcid,
      name: aminoAcidName(aminoAcid),
      countsByStep,
      total: countsByStep.reduce((sum, count) => sum + count, 0),
      isStart: aminoAcid === startAcid,
    }))
    .filter((row) => row.total > 0)
    .sort((left, right) => compareRows(left, right));
}

function compareRows(left, right) {
  if (view.rowSort === "alpha") {
    return alphaKey(left.aminoAcid).localeCompare(alphaKey(right.aminoAcid));
  }
  if (view.rowSort === "sidechain") {
    return sideChainRank(left.aminoAcid) - sideChainRank(right.aminoAcid);
  }
  const delta = left.countsByStep[view.sortColumn] - right.countsByStep[view.sortColumn];
  if (delta !== 0) return view.sortDirection === "asc" ? delta : -delta;
  return left.name.localeCompare(right.name);
}

function alphaKey(code) {
  return code === "*" ? "ZZ" : code;
}

function paintStandardTable() {
  const outcome = view.standardOutcome;
  const rows = tableRows();
  const startCodon = outcome.start;
  tableHead.replaceChildren(mutationHeadRow("Amino acid", true));

  const body = document.createDocumentFragment();
  let lastGroup = null;
  rows.forEach((row) => {
    if (view.rowSort === "sidechain") {
      const group = SIDE_CHAIN_GROUPS.find((entry) => entry.codes.includes(row.aminoAcid));
      if (group && group.id !== lastGroup) {
        lastGroup = group.id;
        body.append(groupRow(group.label, outcome.steps + 1));
      }
    }
    const open = view.openAminoAcids.has(row.aminoAcid);
    const tr = document.createElement("tr");
    if (open) tr.classList.add("is-open");
    tr.append(aminoHeading(row, open));

    const codonRows = codonsFor(row.aminoAcid).map((codon) => ({
      codon,
      countsByStep: outcome.codonCounts[row.aminoAcid]?.[codon] || Array(outcome.steps).fill(0),
      isStart: codon === startCodon,
    }));

    row.countsByStep.forEach((count, index) => {
      const td = document.createElement("td");
      if (view.rowSort === "count" && index === view.sortColumn) td.classList.add("is-sorted");
      td.append(meterFor(count, outcome.trials));
      if (open) td.append(codonDetail(codonRows, index, count, outcome.trials));
      tr.append(td);
    });
    body.append(tr);
  });
  tableBody.replaceChildren(body);
}

function mutationHeadRow(cornerLabel, sortable) {
  const outcome = view.page === "target" ? view.targetOutcome : view.standardOutcome;
  const headRow = document.createElement("tr");
  const corner = document.createElement("th");
  corner.scope = "col";
  corner.className = "corner";
  corner.textContent = cornerLabel;
  headRow.append(corner);

  for (let step = 1; step <= outcome.steps; step += 1) {
    const column = step - 1;
    const cell = document.createElement("th");
    cell.scope = "col";
    if (sortable) {
      const active = view.rowSort === "count" && column === view.sortColumn;
      if (active) cell.classList.add("is-sorted");
      cell.setAttribute("aria-sort", active ? (view.sortDirection === "asc" ? "ascending" : "descending") : "none");
      const button = document.createElement("button");
      button.type = "button";
      button.className = active
        ? `sort-btn is-active${view.sortDirection === "asc" ? " is-asc" : ""}`
        : "sort-btn";
      button.dataset.column = String(column);
      const direction = active
        ? (view.sortDirection === "asc" ? "ascending" : "descending")
        : "not sorted";
      button.setAttribute("aria-label", `Sort by ${ordinal(step)} mutation, ${direction}`);
      const label = document.createElement("span");
      label.textContent = `${ordinal(step)} mutation`;
      const arrow = document.createElement("span");
      arrow.className = "arrow";
      arrow.setAttribute("aria-hidden", "true");
      button.append(label, arrow);
      cell.append(button);
    } else {
      cell.textContent = `${ordinal(step)} mutation`;
      cell.style.padding = "14px";
    }
    headRow.append(cell);
  }
  return headRow;
}

function aminoHeading(row, open) {
  const heading = document.createElement("th");
  heading.scope = "row";
  const toggle = document.createElement("button");
  toggle.type = "button";
  toggle.className = "aa-toggle";
  toggle.dataset.aminoAcid = row.aminoAcid;
  toggle.setAttribute("aria-expanded", open ? "true" : "false");
  toggle.setAttribute("aria-label", `${open ? "Close" : "Open"} ${row.name} codons`);
  const chevron = document.createElement("span");
  chevron.className = "aa-chevron";
  chevron.setAttribute("aria-hidden", "true");
  const letter = document.createElement("span");
  letter.className = "aa-letter";
  letter.textContent = row.aminoAcid;
  const name = document.createElement("span");
  name.className = "aa-name";
  name.textContent = row.name;
  toggle.append(chevron, letter, name);
  if (row.isStart) toggle.append(startTag());
  heading.append(toggle);
  return heading;
}

function groupRow(label, columns) {
  const tr = document.createElement("tr");
  tr.className = "group-row";
  const th = document.createElement("th");
  th.colSpan = columns;
  th.textContent = label;
  tr.append(th);
  return tr;
}

function startTag() {
  const tag = document.createElement("span");
  tag.className = "start-tag";
  tag.textContent = "baseline";
  return tag;
}

function meterFor(count, trials) {
  const meter = document.createElement("div");
  meter.className = "meter";
  const fill = document.createElement("span");
  fill.className = "meter-fill";
  fill.style.width = `${(count / trials) * 100}%`;
  const label = document.createElement("span");
  label.className = count === 0 ? "meter-label is-zero" : "meter-label";
  label.textContent = `${count.toLocaleString("en-US")} / ${trials.toLocaleString("en-US")}`;
  meter.append(fill, label);
  return meter;
}

function codonDetail(codonRows, stepIndex, aminoTotal, trials) {
  const list = document.createElement("div");
  list.className = "codon-list";
  codonRows.forEach((codonRow) => {
    const count = codonRow.countsByStep[stepIndex];
    const line = document.createElement("div");
    line.className = "codon-line";
    const name = document.createElement("span");
    name.className = "codon-name";
    name.append(codonRow.codon);
    if (codonRow.isStart) name.append(startTag());
    const track = document.createElement("span");
    track.className = "codon-track";
    const fill = document.createElement("span");
    fill.style.width = aminoTotal === 0 ? "0%" : `${(count / aminoTotal) * 100}%`;
    track.append(fill);
    const value = document.createElement("span");
    value.className = count === 0 ? "codon-count is-zero" : "codon-count";
    value.textContent = count.toLocaleString("en-US");
    line.append(name, track, value);
    list.append(line);
  });
  list.dataset.trials = String(trials);
  return list;
}

function syncSortButtons() {
  document.querySelectorAll(".sort-mode").forEach((button) => {
    button.classList.toggle("is-active", button.dataset.rowSort === view.rowSort);
  });
}

function paintTarget() {
  const outcome = view.targetOutcome;
  const trialsLabel = outcome.trials.toLocaleString("en-US");
  const targetName = aminoAcidName(outcome.target);
  targetWorkflowLine.textContent = `Target AA Access · ${targetName}`;
  paintStartLine(targetStartLine, outcome.start);
  const extra = document.createElement("span");
  extra.className = "start-name";
  extra.textContent = `→ ${targetName}`;
  targetStartLine.append(extra);
  paintRunMeta(targetRunMeta, outcome, view.targetRun);
  targetSumLine.textContent = `Reached, ended at stop codon, and stopped / target not reached add up to ${trialsLabel}. A run that reaches ${targetName} stops there.`;
  paintChart(outcome);
  paintTargetTable();
}

function chartCeiling(outcome) {
  const peak = Math.max(
    0,
    ...outcome.reached.map((count, index) => count + outcome.endedStop[index]),
  );
  const trials = outcome.trials;
  if (peak <= 0) return trials;
  const padded = Math.max(peak * 1.2, peak + Math.max(12, Math.ceil(peak * 0.12)));
  return Math.min(trials, Math.max(peak, niceCeiling(padded)));
}

function niceCeiling(value) {
  if (value <= 0) return 1;
  const exp = Math.floor(Math.log10(value));
  const frac = value / 10 ** exp;
  let nice = 10;
  if (frac <= 1) nice = 1;
  else if (frac <= 1.2) nice = 1.2;
  else if (frac <= 1.5) nice = 1.5;
  else if (frac <= 2) nice = 2;
  else if (frac <= 2.5) nice = 2.5;
  else if (frac <= 3) nice = 3;
  else if (frac <= 4) nice = 4;
  else if (frac <= 5) nice = 5;
  else if (frac <= 6) nice = 6;
  else if (frac <= 8) nice = 8;
  return nice * 10 ** exp;
}

function formatPercent(count, trials) {
  if (!trials) return "0%";
  const rounded = Math.round((count / trials) * 1000) / 10;
  const body = Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
  return `${body}%`;
}

function paintChart(outcome) {
  const ns = "http://www.w3.org/2000/svg";
  const width = 1120;
  const height = 340;
  const left = 92;
  const right = 22;
  const top = 16;
  const bottom = 68;
  const plotW = width - left - right;
  const plotH = height - top - bottom;
  const trials = outcome.trials;
  const yMax = chartCeiling(outcome);
  const steps = outcome.steps;
  const reached = [0, ...outcome.reached];
  const endedStop = [0, ...outcome.endedStop];
  const stillSearching = [trials, ...outcome.stillSearching];
  const count = reached.length;
  const xs = Array.from({ length: count }, (_, index) => left + (steps === 0 ? 0 : (index / steps) * plotW));
  const yAt = (value) => {
    const clipped = Math.max(0, Math.min(value, yMax));
    return top + plotH - (clipped / yMax) * plotH;
  };
  const reachedY = reached.map(yAt);
  const stopY = reached.map((value, index) => yAt(value + endedStop[index]));
  const topY = xs.map(() => top);
  const bottomY = xs.map(() => top + plotH);
  const last = count - 1;
  const svg = chartSvg;

  svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
  svg.setAttribute("preserveAspectRatio", "xMidYMid meet");
  svg.replaceChildren();

  const defs = document.createElementNS(ns, "defs");
  const clip = document.createElementNS(ns, "clipPath");
  clip.setAttribute("id", "plot-clip");
  const clipRect = document.createElementNS(ns, "rect");
  clipRect.setAttribute("x", String(left));
  clipRect.setAttribute("y", String(top));
  clipRect.setAttribute("width", String(plotW));
  clipRect.setAttribute("height", String(plotH));
  clipRect.setAttribute("rx", "10");
  clip.append(clipRect);
  defs.append(
    clip,
    linearGradient(ns, "reached-fill", "#b7dcc6", "#6eaf8b"),
    linearGradient(ns, "stop-fill", "#e4c4be", "#c98b84"),
    linearGradient(ns, "search-fill", "#e7e1d4", "#d4ccbc"),
  );
  svg.append(defs);

  const frame = document.createElementNS(ns, "rect");
  frame.setAttribute("x", String(left));
  frame.setAttribute("y", String(top));
  frame.setAttribute("width", String(plotW));
  frame.setAttribute("height", String(plotH));
  frame.setAttribute("rx", "10");
  frame.setAttribute("fill", "#fbf9f4");
  frame.setAttribute("stroke", "#e0dbd0");
  svg.append(frame);

  const bands = document.createElementNS(ns, "g");
  bands.setAttribute("clip-path", "url(#plot-clip)");
  bands.append(
    area(xs, stopY, topY, "url(#search-fill)"),
    area(xs, reachedY, stopY, "url(#stop-fill)"),
    area(xs, bottomY, reachedY, "url(#reached-fill)"),
  );
  svg.append(bands);

  [0.25, 0.5, 0.75, 1].forEach((part) => {
    const value = Math.round(yMax * part);
    const y = yAt(value);
    const grid = document.createElementNS(ns, "line");
    grid.setAttribute("x1", String(left));
    grid.setAttribute("x2", String(width - right));
    grid.setAttribute("y1", String(y));
    grid.setAttribute("y2", String(y));
    grid.setAttribute("stroke", "rgba(48, 83, 49, 0.08)");
    svg.append(grid);
    const label = document.createElementNS(ns, "text");
    label.setAttribute("x", String(left - 10));
    label.setAttribute("y", String(y + 4));
    label.setAttribute("text-anchor", "end");
    label.setAttribute("fill", "#5c5a55");
    label.setAttribute("font-size", "14");
    label.textContent = formatPercent(value, trials);
    svg.append(label);
  });

  const zero = document.createElementNS(ns, "text");
  zero.setAttribute("x", String(left - 10));
  zero.setAttribute("y", String(top + plotH + 4));
  zero.setAttribute("text-anchor", "end");
  zero.setAttribute("fill", "#5c5a55");
  zero.setAttribute("font-size", "14");
  zero.textContent = "0%";
  svg.append(zero);

  const yTitle = document.createElementNS(ns, "text");
  yTitle.setAttribute("x", "18");
  yTitle.setAttribute("y", String(top + plotH / 2));
  yTitle.setAttribute("text-anchor", "middle");
  yTitle.setAttribute("fill", "#5c5a55");
  yTitle.setAttribute("font-size", "15");
  yTitle.setAttribute("font-weight", "600");
  yTitle.setAttribute("transform", `rotate(-90 18 ${top + plotH / 2})`);
  yTitle.textContent = "Percent of iterations";
  svg.append(yTitle);

  xs.forEach((x, index) => {
    const guide = document.createElementNS(ns, "line");
    guide.setAttribute("x1", String(x));
    guide.setAttribute("x2", String(x));
    guide.setAttribute("y1", String(top));
    guide.setAttribute("y2", String(top + plotH));
    guide.setAttribute("stroke", "rgba(48, 83, 49, 0.12)");
    svg.append(guide);
  });

  const reachedLine = document.createElementNS(ns, "path");
  reachedLine.setAttribute("d", linePath(xs, reachedY));
  reachedLine.setAttribute("fill", "none");
  reachedLine.setAttribute("stroke", "#305331");
  reachedLine.setAttribute("stroke-width", "2.5");
  reachedLine.setAttribute("stroke-linejoin", "round");
  reachedLine.setAttribute("stroke-linecap", "round");
  svg.append(reachedLine);

  xs.forEach((x, index) => {
    const tick = document.createElementNS(ns, "text");
    tick.setAttribute("x", String(x));
    tick.setAttribute("y", String(height - 32));
    tick.setAttribute("text-anchor", index === 0 ? "start" : index === last ? "end" : "middle");
    tick.setAttribute("fill", "#5c5a55");
    tick.setAttribute("font-size", "14");
    tick.textContent = index === 0 ? "Baseline" : ordinal(index);
    svg.append(tick);

    const dot = document.createElementNS(ns, "circle");
    dot.setAttribute("cx", String(x));
    dot.setAttribute("cy", String(reachedY[index]));
    dot.setAttribute("r", "5");
    dot.setAttribute("fill", "#305331");
    dot.setAttribute("stroke", "#fbf9f4");
    dot.setAttribute("stroke-width", "2");
    svg.append(dot);
  });

  const xTitle = document.createElementNS(ns, "text");
  xTitle.setAttribute("x", String(left + plotW / 2));
  xTitle.setAttribute("y", String(height - 10));
  xTitle.setAttribute("text-anchor", "middle");
  xTitle.setAttribute("fill", "#5c5a55");
  xTitle.setAttribute("font-size", "15");
  xTitle.setAttribute("font-weight", "600");
  xTitle.textContent = "Allowed substitutions";
  svg.append(xTitle);

  const searchBand = stopY[last] - top;
  const searchLabelY = (top + stopY[last]) / 2 + 5;
  const clearOfReached = Math.abs(searchLabelY - (reachedY[last] - 14)) > 26;
  if (stillSearching[last] > 0 && searchBand > 36 && clearOfReached && stillSearching[last] <= yMax) {
    svg.append(bandLabel(ns, xs[last] - 14, (top + stopY[last]) / 2 + 5, formatPercent(stillSearching[last], trials), "#6f6b63"));
  }
  if (reached[last] > 0) {
    const above = reachedY[last] - 14;
    const y = above < top + 20 ? reachedY[last] + 26 : above;
    const label = bandLabel(ns, xs[last] - 12, y, `Reached ${formatPercent(reached[last], trials)}`, "#1f3a20");
    label.setAttribute("font-size", "17");
    label.setAttribute("font-weight", "700");
    label.setAttribute("stroke", "#fbf9f4");
    label.setAttribute("stroke-width", "4");
    label.setAttribute("stroke-linejoin", "round");
    label.setAttribute("paint-order", "stroke");
    svg.append(label);
  }

  if (chartScale) {
    chartScale.textContent = yMax < trials
      ? `This run is drawn 0–${formatPercent(yMax, trials)}, a little above reached and stop codon. If those go higher, the top of the chart moves up, as far as 100%.`
      : "";
  }

  xs.forEach((x, index) => {
    const hit = document.createElementNS(ns, "rect");
    const pad = (index === 0 ? xs[1] - xs[0] : xs[index] - xs[index - 1]) / 2 || plotW / 2;
    hit.setAttribute("x", String(x - pad));
    hit.setAttribute("y", String(top));
    hit.setAttribute("width", String(pad * 2));
    hit.setAttribute("height", String(plotH));
    hit.setAttribute("fill", "transparent");
    const title = index === 0 ? "Baseline" : `${ordinal(index)} substitution`;
    hit.addEventListener("pointerenter", () => {
      chartTip.hidden = false;
      chartTip.textContent = `${title} · Reached ${formatPercent(reached[index], trials)} · Ended at stop codon ${formatPercent(endedStop[index], trials)} · Stopped / Target not reached ${formatPercent(stillSearching[index], trials)}`;
    });
    hit.addEventListener("pointerleave", () => {
      chartTip.hidden = true;
      chartTip.textContent = "";
    });
    svg.append(hit);
  });
}

function bandLabel(ns, x, y, value, fill) {
  const label = document.createElementNS(ns, "text");
  label.setAttribute("x", String(x));
  label.setAttribute("y", String(y));
  label.setAttribute("text-anchor", "end");
  label.setAttribute("fill", fill);
  label.setAttribute("font-size", "15");
  label.setAttribute("font-weight", "600");
  label.textContent = value;
  return label;
}

function linearGradient(ns, id, from, to) {
  const gradient = document.createElementNS(ns, "linearGradient");
  gradient.setAttribute("id", id);
  gradient.setAttribute("x1", "0");
  gradient.setAttribute("y1", "1");
  gradient.setAttribute("x2", "0");
  gradient.setAttribute("y2", "0");
  const start = document.createElementNS(ns, "stop");
  start.setAttribute("offset", "0");
  start.setAttribute("stop-color", from);
  const end = document.createElementNS(ns, "stop");
  end.setAttribute("offset", "1");
  end.setAttribute("stop-color", to);
  gradient.append(start, end);
  return gradient;
}

function linePath(xs, ys) {
  return xs.map((x, index) => `${index === 0 ? "M" : "L"}${x.toFixed(1)} ${ys[index].toFixed(1)}`).join(" ");
}

function area(xs, low, high, fill) {
  const ns = "http://www.w3.org/2000/svg";
  const path = document.createElementNS(ns, "path");
  const forward = xs.map((x, index) => `${index === 0 ? "M" : "L"}${x.toFixed(1)} ${high[index].toFixed(1)}`).join(" ");
  const back = [...xs].reverse().map((x, index) => {
    const y = low[xs.length - 1 - index];
    return `L${x.toFixed(1)} ${y.toFixed(1)}`;
  }).join(" ");
  path.setAttribute("d", `${forward} ${back} Z`);
  path.setAttribute("fill", fill);
  return path;
}

function paintTargetTable() {
  const outcome = view.targetOutcome;
  targetHead.replaceChildren(mutationHeadRow("Runs", false));
  const rows = [
    { key: "reached", name: "Reached by this round", counts: outcome.reached, openable: true },
    { key: "first", name: "New this round", counts: outcome.firstReach, openable: false },
    { key: "stop", name: "Ended at stop codon", counts: outcome.endedStop, openable: false },
    { key: "search", name: "Stopped / Target not reached", counts: outcome.stillSearching, openable: false },
  ];
  const body = document.createDocumentFragment();
  rows.forEach((row) => {
    const open = row.openable && view.targetOpen;
    const tr = document.createElement("tr");
    if (open) tr.classList.add("is-open");
    const heading = document.createElement("th");
    heading.scope = "row";
    if (row.openable) {
      const toggle = document.createElement("button");
      toggle.type = "button";
      toggle.className = "aa-toggle";
      toggle.setAttribute("aria-expanded", open ? "true" : "false");
      toggle.setAttribute("aria-label", `${open ? "Close" : "Open"} target codons`);
      const chevron = document.createElement("span");
      chevron.className = "aa-chevron";
      chevron.setAttribute("aria-hidden", "true");
      const name = document.createElement("span");
      name.className = "aa-name";
      name.textContent = row.name;
      toggle.append(chevron, name);
      heading.append(toggle);
    } else {
      heading.style.padding = "14px 16px";
      heading.textContent = row.name;
    }
    tr.append(heading);

    const codonRows = row.openable
      ? codonsFor(outcome.target).map((codon) => ({
        codon,
        countsByStep: outcome.codonReached[codon] || Array(outcome.steps).fill(0),
        isStart: false,
      }))
      : [];

    row.counts.forEach((count, index) => {
      const td = document.createElement("td");
      td.append(meterFor(count, outcome.trials));
      if (open) td.append(codonDetail(codonRows, index, count, outcome.trials));
      tr.append(td);
    });
    body.append(tr);
  });
  targetBody.replaceChildren(body);
}

function downloadExcel(sheets, filename) {
  const bytes = buildWorkbook(sheets);
  const blob = new Blob([bytes], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

function buildWeightsGrid() {
  BASES.forEach((from) => {
    const row = document.createElement("tr");
    const heading = document.createElement("th");
    heading.scope = "row";
    heading.textContent = from;
    row.append(heading);
    BASES.forEach((to) => {
      const cell = document.createElement("td");
      if (from === to) {
        const fixed = document.createElement("span");
        fixed.className = "weight-fixed";
        fixed.textContent = "—";
        fixed.title = `${from} cannot stay ${from}`;
        fixed.setAttribute("aria-label", `${from} cannot stay ${from}`);
        cell.append(fixed);
        row.append(cell);
        return;
      }
      const input = document.createElement("input");
      input.className = "weight-input";
      input.type = "number";
      input.min = "0";
      input.step = "0.001";
      input.inputMode = "decimal";
      input.dataset.from = from;
      input.dataset.to = to;
      input.setAttribute("aria-label", `${from} to ${to}`);
      cell.append(input);
      row.append(cell);
    });
    weightsBody.append(row);
  });
}

function weightInputs() {
  return [...weightsBody.querySelectorAll(".weight-input")];
}

function fillWeightInputs(table) {
  weightInputs().forEach((input) => {
    const value = table[input.dataset.from][input.dataset.to];
    input.value = String(Math.round(value * 1000) / 1000);
    input.removeAttribute("aria-invalid");
  });
  weightsError.textContent = "";
}

function readWeightInputs() {
  const table = cloneWeights();
  let message = "";
  BASES.forEach((base) => {
    table[base][base] = 0;
  });
  weightInputs().forEach((input) => {
    const from = input.dataset.from;
    const to = input.dataset.to;
    const text = input.value.trim();
    const value = Number(text);
    const valid = text !== "" && Number.isFinite(value) && value >= 0;
    input.toggleAttribute("aria-invalid", !valid);
    if (!valid && !message) message = "Use a zero or a positive number in every cell.";
    if (valid) table[from][to] = value;
  });
  if (!message) {
    const empty = BASES.find((from) => BASES.every((to) => table[from][to] === 0));
    if (empty) message = `Give ${empty} at least one change with a weight above zero.`;
  }
  return { table, message };
}

weightsOpen.addEventListener("click", () => {
  fillWeightInputs(view.weights);
  weightsDialog.showModal();
});

document.querySelector("#weights-cancel").addEventListener("click", () => {
  weightsDialog.close();
});

document.querySelector("#weights-reset").addEventListener("click", () => {
  fillWeightInputs(SUBSTITUTION_TABLE);
});

weightsForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const { table, message } = readWeightInputs();
  if (message) {
    weightsError.textContent = message;
    return;
  }
  view.weights = table;
  syncWeightsFlag();
  syncStale();
  weightsDialog.close();
});

function keepAlive() {
  const beat = () => {
    fetch("/alive", { cache: "no-store" }).catch(() => {});
  };
  beat();
  window.setInterval(beat, 1000);
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) beat();
  });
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
