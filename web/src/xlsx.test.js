import assert from "node:assert/strict";
import test from "node:test";
import { buildWorkbook } from "./xlsx.js";

test("builds an Excel workbook with the amino acid sheet and a joined codon sheet", () => {
  const bytes = buildWorkbook([
    {
      name: "Results",
      rows: [
        [
          { type: "s", value: "Codon" },
          { type: "s", value: "GUA" },
          { type: "s", value: "Count" },
          { type: "n", value: 100 },
        ],
        [],
        [
          { type: "s", value: "Amino acid" },
          { type: "s", value: "Code" },
          { type: "s", value: "1st mutation" },
        ],
        [
          { type: "s", value: "Valine" },
          { type: "s", value: "V" },
          { type: "n", value: 34 },
        ],
      ],
    },
    {
      name: "Codons",
      merges: ["A4:A7", "B4:B7"],
      rows: [
        [
          { type: "s", value: "Amino acid" },
          { type: "s", value: "Code" },
          { type: "s", value: "Codon" },
          { type: "s", value: "1st mutation" },
        ],
        [],
        [],
        [
          { type: "s", value: "Valine" },
          { type: "s", value: "V" },
          { type: "s", value: "GUU" },
          { type: "n", value: 10 },
        ],
        [
          { type: "s", value: "" },
          { type: "s", value: "" },
          { type: "s", value: "GUC" },
          { type: "n", value: 8 },
        ],
      ],
    },
  ]);

  assert.equal(bytes[0], 0x50);
  assert.equal(bytes[1], 0x4b);
  const text = new TextDecoder().decode(bytes);
  assert.match(text, /sheet name="Results"/);
  assert.match(text, /sheet name="Codons"/);
  assert.match(text, /sheet1\.xml/);
  assert.match(text, /sheet2\.xml/);
  assert.match(text, /mergeCell ref="A4:A7"/);
  assert.match(text, /GUU/);
  assert.match(text, /<v>10<\/v>/);
  assert.match(text, /<v>34<\/v>/);
});
