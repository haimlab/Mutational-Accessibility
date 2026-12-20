# Mutational Accessibility

Mutational Accessibility starts from a baseline RNA codon and applies one-base substitutions. Each substitution changes one randomly chosen position to a different base. The new base is chosen from the substitution weights. The path is repeated for many independent iterations, and the app reports how often each amino acid appears.

The app runs locally in the browser. It does not need a database or an internet connection.

## Run the app

### Mac

1. Download `Executables/Mutational-Accessibility-Mac.zip` and unzip it.
2. Open `Mutational Accessibility.app`.
3. If macOS blocks the app, right-click it and choose **Open**. The app is not signed with an Apple developer certificate.

### Windows

Open `Executables/Mutational Accessibility.exe`, or unzip `Executables/Mutational-Accessibility-Windows.zip` and open the program inside.

The app opens in the default browser. Close that browser tab to quit. On Windows, you can also right-click the tray icon and choose **Quit**. On Mac, you can also quit from the Dock.

## Use the pages

### All-AA Access

1. Enter a **Baseline codon** using A, C, G, or U. T is read as U.
2. Set **Allowed substitutions** from 1 to 20.
3. Set **No. of iterations** from 1 to 100,000.
4. Choose **Run**.

Each column counts the amino acid each iteration is on after that substitution. A count can go down in a later column if iterations mutate away. Each column sums to the number of iterations.

Click a mutation heading to sort by count. **A–Z** sorts by the one-letter code. **Chemical property** sorts by Stop, then acidic, basic, polar, special, hydrophobic, and aromatic. Click an amino acid name to see its codon counts.

### Target AA Access

Use the same inputs, and also enter a **Target AA** as one letter. Stop is not a valid target. The baseline codon cannot already code for the target.

An iteration stops when it reaches the target. If it reaches a stop codon first, that iteration ends as a failure. The table shows:

- **Reached by this round**
- **New this round**
- **Ended at stop codon**
- **Stopped / Target not reached**

Those four rows sum to the number of iterations. Open **Reached by this round** to see the codon at which each iteration first reached the target. The chart shows the same split as a percentage of iterations.

### Weights and download

**Edit weights** sets how often one base changes into another. A base cannot stay the same, so the diagonal is fixed. A weight of zero never happens. **Use these weights** applies the table to the next run. **Reset to default** restores the built-in weights.

**Download Excel** saves the current results and the weights used for that run.

If an input changes after a run, the results fade and the page asks you to run again.

## Run from the source files

Python 3 is required.

On Mac:

```bash
./scripts/start.sh
```

On Windows, double-click `scripts/start.bat`.

Then open [http://localhost:8765/](http://localhost:8765/).

## Tests

Node.js is required.

```bash
node --test web/src/*.test.js
```

## Rebuild the executables

The build needs Go. On Mac it also needs `iconutil` and `codesign`. The build script uses the Go program at `/tmp/mutant-access-go/sdk/go/bin/go`, or the path in `GO_BIN`.

```bash
./scripts/build-apps.sh
```

The Mac zip, Windows program, and Windows zip are written to `Executables/`. The unzipped Mac app is not kept there, because GitHub shows a Mac app as a folder.

## Project layout

| Path | Contents |
| --- | --- |
| `web/` | Page, styles, fonts, logo, and simulation |
| `desktop/` | Local app that opens the page |
| `assets/` | Mac and Windows app icons |
| `scripts/` | Start and build scripts |
| `Executables/` | Mac zip, Windows program, and Windows zip |
