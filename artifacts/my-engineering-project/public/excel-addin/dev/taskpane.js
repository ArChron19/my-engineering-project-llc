"use strict";
(() => {
  // src/core/text.ts
  var SUPER_SCRIPT = [
    "\xB7",
    "\u2070",
    "\xB9",
    "\xB2",
    "\xB3",
    "\u2074",
    "\u2075",
    "\u2076",
    "\u2077",
    "\u2078",
    "\u2079",
    "\u207A",
    "\u207B",
    "\u18DF",
    "\u207D",
    "\u207E",
    "\u2071",
    "\u207F"
  ];
  var REGULAR_CHARS = [
    ".",
    "0",
    "1",
    "2",
    "3",
    "4",
    "5",
    "6",
    "7",
    "8",
    "9",
    "+",
    "-",
    "*",
    "(",
    ")",
    "i",
    "n"
  ];
  var MENU_CHARACTERS = [
    "\u2248",
    "\u2202",
    "\u2206",
    "\u220F",
    "\u2211",
    "\u222B",
    "\xD7",
    "\u22C5",
    "\u0393",
    "\u0394",
    "\u0398",
    "\u03A0",
    "\u03A3",
    "\u03A6",
    "\u03A8",
    "\u03A9",
    "\u03B1",
    "\u03B2",
    "\u03B3",
    "\u03B4",
    "\u03B5",
    "\u03B6",
    "\u03B7",
    "\u03B8",
    "\u03B9",
    "\u03BA",
    "\u03BB",
    "\u03BC",
    "\u03BD",
    "\u03BE",
    "\u03BF",
    "\u03C0",
    "\u03C1",
    "\u03C3",
    "\u03C4",
    "\u03C5",
    "\u03C6",
    "\u03C7",
    "\u03C8",
    "\u03C9"
  ];
  var SUB_SCRIPT = [
    "\u2080",
    "\u2081",
    "\u2082",
    "\u2083",
    "\u2084",
    "\u2085",
    "\u2086",
    "\u2087",
    "\u2088",
    "\u2089",
    "\u208A",
    "\u208B",
    "\u208D",
    "\u208E",
    "\u2090",
    "\u2091",
    "\u2092",
    "\u2093",
    "\u2094",
    "\u2095",
    "\u2096",
    "\u2097",
    "\u2098",
    "\u2099",
    "\u209A",
    "\u209B",
    "\u209C"
  ];
  var INEQUALITY_CHARACTERS = ["\u2265", "\u2264", "\u2192", "\u221A", "\xF7", "\u2212"];
  function convertSuperscriptsToRegular(input) {
    let result = "";
    let i = 0;
    while (i < input.length) {
      if (SUPER_SCRIPT.includes(input[i])) {
        let sub = "";
        while (i < input.length && SUPER_SCRIPT.includes(input[i])) {
          sub += REGULAR_CHARS[SUPER_SCRIPT.indexOf(input[i])];
          i++;
        }
        result += "^(" + sub + ")";
      } else {
        result += input[i];
        i++;
      }
    }
    return result;
  }
  function normalizeMath(text) {
    let t = text.replace(/ +(?= )/g, "");
    t = t.replace(/[{[]/g, "(").replace(/[}\]]/g, ")");
    t = convertSuperscriptsToRegular(t);
    t = t.replace(/[×⋅]/g, "*").replace(/÷/g, "/").replace(/−/g, "-");
    t = t.replace(/√\s*\(/g, "SQRT(");
    t = t.replace(/>=/g, "\u2265").replace(/<=/g, "\u2264");
    return t;
  }
  function isNumeric(s) {
    return s.trim() !== "" && !Number.isNaN(Number(s));
  }
  var OPERATOR_START = /^[+\-*/^&,=<>≤≥:(%]/;
  var OPERATOR_END = /[+\-*/^&,=<>≤≥:(]$/;
  function splitValueUnit(rhs) {
    const s = rhs.trim();
    let depth = 0;
    let inString = false;
    for (let i = 0; i < s.length; i++) {
      const c = s[i];
      if (c === '"') inString = !inString;
      if (inString) continue;
      if (c === "(") depth++;
      else if (c === ")") depth = Math.max(0, depth - 1);
      else if (c === " " && depth === 0) {
        const before = s.slice(0, i).trimEnd();
        const after = s.slice(i).trimStart();
        if (!OPERATOR_END.test(before) && !OPERATOR_START.test(after)) {
          return { expr: before, unit: after };
        }
      }
    }
    return { expr: s, unit: "" };
  }
  function countChar(text, ch) {
    let n = 0;
    for (const c of text) if (c === ch) n++;
    return n;
  }
  function eng(x, fractionDigits = 3, mode = "nearest") {
    if (typeof x !== "number" || !Number.isFinite(x)) return String(x);
    if (x === 0) return "0E0";
    const neg = x < 0;
    const [m, ex] = Math.abs(x).toExponential(20).split("e");
    const n = Number(ex);
    const digits = m.replace(".", "");
    let e = Math.floor(n / 3) * 3;
    const intLen = n - e + 1;
    let intPart = digits.slice(0, intLen);
    const frac = digits.slice(intLen);
    const keep = frac.slice(0, fractionDigits).padEnd(fractionDigits, "0");
    const rest = frac.slice(fractionDigits);
    const away = mode === "up" && !neg || mode === "down" && neg;
    const inc = mode === "nearest" ? rest[0] >= "5" : away ? /[1-9]/.test(rest) : false;
    let whole = (BigInt(intPart + keep) + (inc ? 1n : 0n)).toString().padStart(intLen + fractionDigits, "0");
    intPart = whole.slice(0, whole.length - fractionDigits);
    let fracOut = whole.slice(whole.length - fractionDigits);
    if (intPart.length > 3) {
      e += 3;
      fracOut = (intPart.slice(1) + fracOut).slice(0, fractionDigits);
      intPart = intPart.slice(0, 1);
    }
    fracOut = fracOut.replace(/0+$/, "");
    return (neg ? "-" : "") + intPart + (fracOut ? "." + fracOut : "") + "E" + e;
  }
  function digitsFor(precision) {
    if (!(precision < 1)) return 14;
    return Math.min(14, Math.max(3, Math.ceil(-Math.log10(1 - precision)) + 1));
  }
  function colLetter(col) {
    let s = "";
    for (let n = col + 1; n > 0; n = Math.floor((n - 1) / 26)) {
      s = String.fromCharCode(65 + (n - 1) % 26) + s;
    }
    return s;
  }
  function quoteSheetName(name) {
    return "'" + String(name).replace(/'/g, "''") + "'";
  }
  function asCellText(text) {
    return /^[=+\-@]/.test(text) ? "'" + text : text;
  }

  // src/core/parse.ts
  var DEFAULT_MIN = -1e15;
  var DEFAULT_MAX = 1e15;
  var MARKERS = [">", "\u2265", "<", "\u2264"];
  function splitDomain(rhs) {
    let depth = 0;
    const cuts = [];
    for (let i = 0; i < rhs.length; i++) {
      const c = rhs[i];
      if (c === "(") depth++;
      else if (c === ")") depth = Math.max(0, depth - 1);
      else if (depth === 0 && MARKERS.includes(c)) cuts.push(i);
    }
    if (cuts.length === 0) return null;
    const out = { head: rhs.slice(0, cuts[0]).trim() };
    for (let k = 0; k < cuts.length; k++) {
      const sym = rhs[cuts[k]];
      const end = k + 1 < cuts.length ? cuts[k + 1] : rhs.length;
      const numText = rhs.slice(cuts[k] + 1, end).trim();
      if (!isNumeric(numText)) {
        out.bad = true;
        continue;
      }
      const num = Number(numText);
      if (sym === ">" || sym === "\u2265") {
        out.min = num;
        out.minSymbol = sym;
      } else {
        out.max = num;
        out.maxSymbol = sym;
      }
    }
    return out;
  }
  function parseCells(cells) {
    const entries = [];
    const lookups = [];
    const functions = [];
    const notices = [];
    const names = /* @__PURE__ */ new Set();
    for (const cell of cells) {
      if (typeof cell.text !== "string" || cell.text.trim() === "") continue;
      let original = cell.text;
      const arrowAt = original.indexOf("\u2192");
      if (arrowAt >= 0) original = original.slice(0, arrowAt).trimEnd();
      const t = normalizeMath(original);
      if (countChar(t, "=") === 1) {
        const eq = t.indexOf("=");
        const lhs = t.slice(0, eq).trim();
        let rhs = t.slice(eq + 1).trim();
        if (lhs === "") continue;
        if (rhs === "") {
          lookups.push({ name: lhs, cell });
          continue;
        }
        if (isNumeric(lhs)) {
          notices.push(`Skipped "${cell.text}": the left side is a number.`);
          continue;
        }
        const base = { id: -1, cell, text: original, lhs, unit: "" };
        if (rhs.includes("|")) {
          const [before, after] = rhs.split("|");
          const p = Number((after ?? "").trim());
          if (!(p > 0 && p <= 1)) {
            notices.push(`Skipped "${cell.text}": precision after | must be more than 0 and at most 1.`);
            continue;
          }
          entries.push({ ...base, type: "Equation", rhs: before.trim(), value: "", precision: p, sortKey: 1e3 });
          continue;
        }
        const domain = splitDomain(rhs);
        if (domain) {
          if (names.has(lhs)) {
            notices.push(`${lhs} is defined twice; the first one is used.`);
            continue;
          }
          if (domain.bad) notices.push(`Check the domain in "${cell.text}".`);
          const { expr: expr2, unit: unit2 } = splitValueUnit(domain.head);
          let min = domain.min ?? DEFAULT_MIN;
          let max = domain.max ?? DEFAULT_MAX;
          if (min > max) {
            [min, max] = [max, min];
            notices.push(`Swapped the domain of ${lhs} so the smaller limit comes first.`);
          }
          names.add(lhs);
          entries.push({
            ...base,
            type: "Variable",
            rhs: domain.head,
            value: expr2,
            unit: unit2,
            min,
            max,
            minSymbol: domain.minSymbol ?? ">",
            maxSymbol: domain.maxSymbol ?? "<",
            sortKey: lhs.length
          });
          continue;
        }
        if (names.has(lhs)) {
          notices.push(`${lhs} is defined twice; the first one is used.`);
          continue;
        }
        names.add(lhs);
        const { expr, unit } = splitValueUnit(rhs);
        rhs = expr;
        entries.push({
          ...base,
          type: isNumeric(expr) ? "Constant" : "Derived",
          rhs,
          value: expr,
          unit,
          sortKey: lhs.length
        });
        continue;
      }
      if (countChar(t, "=") === 0) {
        const rel = [...t].filter((c) => MARKERS.includes(c));
        if (rel.length === 1) {
          const at = t.search(/[<>≤≥]/);
          const sym = t[at];
          const lhs = t.slice(0, at).trim();
          const rhs = t.slice(at + 1).trim();
          if (lhs && rhs) {
            entries.push({
              id: -1,
              cell,
              text: original,
              type: "Constraint",
              lhs,
              rhs,
              value: "",
              unit: "",
              relation: sym === "<" || sym === "\u2264" ? "\u2264" : "\u2265",
              sortKey: 999
            });
          }
          continue;
        }
      }
      const fm = /(?:Formulas|Functions):(.*)$/.exec(cell.text);
      if (fm) {
        for (const name of fm[1].split(";")) if (name.trim()) functions.push(name.trim());
      }
    }
    entries.sort((a, b) => b.sortKey - a.sortKey);
    entries.forEach((e, i) => {
      e.id = i;
    });
    return { entries, lookups, functions, notices };
  }

  // src/core/model.ts
  var PH = "";
  var IDENT = /[\p{L}\p{N}_.\u00B7\u2080-\u209C$!'#]/u;
  var CELL_REF = /(^|[^\p{L}\p{N}_.$!'"\u0002#:])(\$?[A-Za-z]{1,3}\$?\d{1,7}(?::\$?[A-Za-z]{1,3}\$?\d{1,7})?|\$?[A-Za-z]{1,3}:\$?[A-Za-z]{1,3}|\$?\d{1,7}:\$?\d{1,7})(?![\p{L}\p{N}_.(!\u0002:])/gu;
  function aliasNames(expr, names) {
    let out = "";
    let i = 0;
    while (i < expr.length) {
      const c = expr[i];
      if (c === '"') {
        const end = expr.indexOf('"', i + 1);
        const stop = end < 0 ? expr.length : end + 1;
        out += expr.slice(i, stop);
        i = stop;
        continue;
      }
      const prev = i > 0 ? expr[i - 1] : "";
      let matched = false;
      if (!prev || !IDENT.test(prev)) {
        for (const n of names) {
          if (!expr.startsWith(n.name, i)) continue;
          const next = expr[i + n.name.length] ?? "";
          if (next && IDENT.test(next)) continue;
          const rest = expr.slice(i + n.name.length).trimStart();
          if (rest.startsWith("(")) continue;
          out += PH + n.id + PH;
          i += n.name.length;
          matched = true;
          break;
        }
      }
      if (!matched) {
        out += c;
        i++;
      }
    }
    return out;
  }
  function qualifyCellRefs(expr, sheetName) {
    const parts = expr.split('"');
    for (let k = 0; k < parts.length; k += 2) {
      parts[k] = parts[k].replace(CELL_REF, (_m, pre, ref) => `${pre}${quoteSheetName(sheetName)}!${ref}`);
    }
    return parts.join('"');
  }
  var CalcModel = class _CalcModel {
    constructor(parsed, sourceSheet, unknownIds) {
      /** Constraint rows whose sides aren't numbers (a label such as "keep a < 5"); they count as met. */
      this.invalidConstraints = /* @__PURE__ */ new Set();
      this.checked = false;
      this.entries = parsed.entries;
      this.rows = this.entries.length;
      this.unknowns = unknownIds;
      this.targets = [
        ...this.entries.filter((e) => e.type === "Equation").map((e) => e.id),
        ...this.entries.filter((e) => e.type === "Constraint").map((e) => e.id)
      ];
      const names = this.entries.filter((e) => e.type !== "Equation" && e.type !== "Constraint").map((e) => ({ name: e.lhs, id: e.id })).sort((a, b) => b.name.length - a.name.length);
      const f = (expr) => "=" + qualifyCellRefs(aliasNames(expr, names), sourceSheet);
      this.templates = this.entries.map((e) => {
        switch (e.type) {
          case "Constant":
            return { V: Number(e.value) };
          case "Variable":
            return { V: startValue(e) };
          case "Derived":
            return { V: f(e.rhs) };
          case "Equation":
          case "Constraint":
            return { L: f(e.lhs), R: f(e.rhs) };
        }
      });
    }
    static colV(block) {
      return 3 * block;
    }
    /** Cell contents for one block: rows x [V, L, R]. Empty cells are "". */
    cellsForBlock(block) {
      const v = colLetter(_CalcModel.colV(block));
      const render = (s) => typeof s === "string" ? s.replace(/\u0002(\d+)\u0002/g, (_m, id) => `$${v}$${Number(id) + 1}`) : s ?? "";
      return this.templates.map((t) => [render(t.V), render(t.L), render(t.R)]);
    }
    /** Starting values of the unknowns. */
    startPoint() {
      return this.unknowns.map((id) => startValue(this.entries[id]));
    }
    /** Turns one block's loaded values (rows x 3) into residuals. */
    readBlock(values, withValues) {
      const num = (x) => typeof x === "number" ? x : x === "" || x === null ? 0 : NaN;
      const lhs = [];
      const rhs = [];
      const residuals = [];
      for (const id of this.targets) {
        const e = this.entries[id];
        const l = num(values[id][1]);
        const r = num(values[id][2]);
        lhs.push(l);
        rhs.push(r);
        if (e.type === "Equation") residuals.push(r - l);
        else if (this.invalidConstraints.has(id)) residuals.push(0);
        else if (!this.checked && (Number.isNaN(l) || Number.isNaN(r))) {
          this.invalidConstraints.add(id);
          residuals.push(0);
        } else if (e.relation === "\u2264") residuals.push(Math.max(0, l - r));
        else residuals.push(Math.max(0, r - l));
      }
      this.checked = true;
      const out = { residuals, lhs, rhs };
      if (withValues) out.values = values.map((row) => row[0]);
      return out;
    }
  };
  function startValue(e) {
    const v = Number(e.value);
    if (e.value.trim() !== "" && Number.isFinite(v)) return v;
    const lo = e.min ?? 0, hi = e.max ?? 0;
    return Number.isFinite(lo + hi) ? (lo + hi) / 2 : 0;
  }

  // src/core/bisect.ts
  var EPSILON = 1e-15;
  var TIMEOUT_MS = 6e4;
  function sortBy(arr, col) {
    return arr.sort((a, b) => a[col] - b[col]);
  }
  function argMin(arr, col) {
    let min = Infinity;
    let at = -1;
    arr.forEach((row, i) => {
      if (row[col] < min) {
        min = row[col];
        at = i;
      }
    });
    return at;
  }
  function signChange(a, b) {
    return a[1] < 0 && b[1] > 0 || a[1] > 0 && b[1] < 0;
  }
  async function bisect(respond, min, max, precision, now = Date.now, timeoutMs = TIMEOUT_MS) {
    let evaluations = 0;
    const responses = async (xs) => {
      evaluations += xs.length;
      return respond(xs);
    };
    let da = [[0, 0, 0], [0, 0, 0]];
    const [r0, r1] = await responses([min, max]);
    da[0] = [min, r0, Math.abs(r0)];
    da[1] = [max, r1, Math.abs(r1)];
    const aveAdd = async (arr, a, b) => {
      const x = (arr[a][0] + arr[b][0]) / 2;
      const [r] = await responses([x]);
      return arr.push([x, r, Math.abs(r)]) - 1;
    };
    const grind = async (arr) => {
      sortBy(arr, 0);
      const last = arr.length - 1;
      const xs = [];
      for (let i = 0; i < last; i++) xs.push((arr[i][0] + arr[i + 1][0]) / 2);
      if (xs.length === 0) return;
      const rs = await responses(xs);
      xs.forEach((x, k) => arr.push([x, rs[k], Math.abs(rs[k])]));
    };
    const findCrossOver = (arr) => {
      sortBy(arr, 0);
      for (let i = 0; i < arr.length - 1; i++) if (signChange(arr[i], arr[i + 1])) return i;
      return -1;
    };
    const isClose = (arr, row) => arr[row][2] <= 1 - precision || arr[row][2] <= EPSILON;
    const start = now();
    let elapsed = 0;
    let minIndex;
    let lastIndex;
    const done = (kind, index) => ({ kind, index, da, ms: now() - start, evaluations });
    const exactRoot = () => {
      sortBy(da, 0);
      return da.findIndex((row) => row[1] === 0);
    };
    let z = exactRoot();
    if (z >= 0) return done("solved", z);
    while (elapsed < timeoutMs) {
      elapsed = now() - start;
      minIndex = findCrossOver(da);
      if (minIndex >= 0) {
        if (signChange(da[minIndex], da[minIndex + 1])) {
          lastIndex = await aveAdd(da, minIndex, minIndex + 1);
          if (da[lastIndex][1] === 0) return done("solved", exactRoot());
          while (signChange(da[minIndex], da[lastIndex])) {
            lastIndex = await aveAdd(da, minIndex, lastIndex);
            if (da[lastIndex][1] === 0) return done("solved", exactRoot());
            if (isClose(da, lastIndex)) {
              minIndex = findCrossOver(da);
              return done("solved", minIndex);
            }
          }
        }
      }
      minIndex = findCrossOver(da);
      if (minIndex < 0) {
        z = exactRoot();
        if (z >= 0) return done("solved", z);
        await grind(da);
        await grind(da);
        z = exactRoot();
        if (z >= 0) return done("solved", z);
        sortBy(da, 0);
        minIndex = argMin(da, 2);
        if (minIndex === 0) {
          if (Math.abs(da[1][0] - da[0][0]) <= 1 - precision || Math.abs(da[1][0] - da[0][0]) <= EPSILON) {
            if (Math.abs(da[minIndex + 1][0] - da[minIndex][0]) <= precision) {
              da = da.slice(0, 3);
              return done("not-found", 1);
            }
          }
        } else {
          if (Math.abs(da[minIndex][0] - da[minIndex - 1][0]) <= 1 - precision || Math.abs(da[minIndex][0] - da[minIndex - 1][0]) <= EPSILON) {
            da = [da[minIndex - 1], da[minIndex]];
            await grind(da);
            sortBy(da, 0);
            return done("not-found", 1);
          }
        }
        sortBy(da, 2);
        da = da.slice(0, 3);
      }
    }
    sortBy(da, 0);
    minIndex = argMin(da, 0);
    return done("timeout", minIndex);
  }

  // src/core/lm.ts
  var DAMPING_TRIALS = [1, 10, 100, 0.1];
  function solveLinear(A, b) {
    const n = b.length;
    const M = A.map((row, i) => [...row, b[i]]);
    for (let c = 0; c < n; c++) {
      let p = c;
      for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
      if (!(Math.abs(M[p][c]) > 1e-300)) return null;
      [M[c], M[p]] = [M[p], M[c]];
      for (let r = c + 1; r < n; r++) {
        const f = M[r][c] / M[c][c];
        if (f === 0) continue;
        for (let k = c; k <= n; k++) M[r][k] -= f * M[c][k];
      }
    }
    const x = new Array(n).fill(0);
    for (let r = n - 1; r >= 0; r--) {
      let s = M[r][n];
      for (let k = r + 1; k < n; k++) s -= M[r][k] * x[k];
      x[r] = s / M[r][r];
    }
    return x;
  }
  function mulberry32(seed) {
    return () => {
      seed |= 0;
      seed = seed + 1831565813 | 0;
      let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  var cost = (r) => {
    let s = 0;
    for (const v of r) s += v * v;
    return Number.isFinite(s) ? s / 2 : Infinity;
  };
  async function levenbergMarquardt(f, x0, opts) {
    const now = opts.now ?? Date.now;
    const timeoutMs = opts.timeoutMs ?? TIMEOUT_MS;
    const maxIterations = opts.maxIterations ?? 200;
    const starts = opts.starts ?? 4;
    const n = x0.length;
    const { lo, hi, tol } = opts;
    const start = now();
    let evaluations = 0;
    let iterations = 0;
    const F = async (pts) => {
      evaluations += pts.length;
      return f(pts);
    };
    const clip = (x) => x.map((v, j) => Math.min(hi[j], Math.max(lo[j], v)));
    const met = (r) => r.every((v, i) => Math.abs(v) <= tol[i]);
    const rand = mulberry32(20231117);
    let best = { x: clip(x0), r: [], c: Infinity };
    for (let s = 0; s < starts; s++) {
      let x;
      if (s === 0) x = clip(x0);
      else {
        x = x0.map((v, j) => {
          const span = hi[j] - lo[j];
          if (Number.isFinite(span) && span <= 1e6 * (1 + Math.abs(v))) return lo[j] + rand() * span;
          return v + (rand() * 2 - 1) * 10 * (1 + Math.abs(v));
        });
        x = clip(x);
      }
      let [r] = await F([x]);
      let c = cost(r);
      let lambda = 1e-3;
      while (iterations < maxIterations && now() - start < timeoutMs) {
        if (met(r)) break;
        iterations++;
        const h = x.map((v, j) => {
          let step = 149e-10 * Math.max(Math.abs(v), 1);
          if (v + step > hi[j]) step = -step;
          return step;
        });
        const pts = x.map((_, j) => x.map((v, k) => k === j ? v + h[j] : v));
        const rs = await F(pts);
        const m = r.length;
        const J = Array.from({ length: m }, (_, i) => Array.from({ length: n }, (_2, j) => (rs[j][i] - r[i]) / h[j]));
        const A = Array.from({ length: n }, (_, a) => Array.from({ length: n }, (_2, b) => {
          let sum = 0;
          for (let i = 0; i < m; i++) sum += J[i][a] * J[i][b];
          return sum;
        }));
        const g = Array.from({ length: n }, (_, a) => {
          let sum = 0;
          for (let i = 0; i < m; i++) sum += J[i][a] * r[i];
          return sum;
        });
        if (!g.every(Number.isFinite)) break;
        const trials = [];
        for (const k of DAMPING_TRIALS) {
          const lam = lambda * k;
          const Ad = A.map((row, a) => row.map((v, b) => a === b ? v + lam * Math.max(v, 1e-12) : v));
          const d = solveLinear(Ad, g.map((v) => -v));
          if (d && d.every(Number.isFinite)) trials.push({ lam, x: clip(x.map((v, j) => v + d[j])) });
        }
        if (trials.length === 0) break;
        const trs = await F(trials.map((t) => t.x));
        let pick = -1;
        let pickCost = c;
        trs.forEach((tr, k) => {
          const tc = cost(tr);
          if (tc < pickCost) {
            pickCost = tc;
            pick = k;
          }
        });
        if (pick < 0) {
          lambda *= 1e3;
          if (lambda > 1e15) break;
          continue;
        }
        const moved = trials[pick].x.some((v, j) => Math.abs(v - x[j]) > EPSILON * Math.max(1, Math.abs(v)));
        x = trials[pick].x;
        r = trs[pick];
        c = pickCost;
        lambda = Math.max(trials[pick].lam / 3, 1e-12);
        if (!moved) break;
      }
      if (c < best.c || best.r.length === 0) best = { x, r, c };
      if (met(best.r) || now() - start >= timeoutMs || iterations >= maxIterations) break;
    }
    return {
      x: best.x,
      residuals: best.r,
      converged: best.r.length > 0 && met(best.r),
      iterations,
      evaluations,
      ms: now() - start
    };
  }

  // src/core/tiers.ts
  var BASIC = { unknowns: 1, multipleRanges: false, constraints: false, reset: false, library: false };
  var PRO = { unknowns: 30, multipleRanges: true, constraints: true, reset: true, library: false };
  var LIMITS = {
    basic: BASIC,
    basic_plus: BASIC,
    pro: PRO,
    classroom: { ...PRO, library: true }
  };
  var PLAN_NAMES = {
    basic: "selectNsolve\u2122 Basic",
    basic_plus: "selectNsolve\u2122 Basic Plus",
    pro: "selectNsolve\u2122 Pro",
    classroom: "selectNsolve\u2122 Classroom"
  };
  var PRICING_URL = "https://myengineeringproject.com/pricing";
  function isPlan(p) {
    return p === "basic" || p === "basic_plus" || p === "pro" || p === "classroom";
  }

  // src/core/run.ts
  var fmt = (v) => typeof v === "number" ? eng(v) : String(v);
  function variableText(e, x, lo, hi, digits) {
    const unit = e.unit ? " " + e.unit : "";
    const lower = Math.min(lo, x), upper = Math.max(hi, x);
    return `${e.lhs} = ${eng(x, digits)}${unit} ${e.minSymbol ?? ">"} ${eng(lower, digits + 1, "down")} ${e.maxSymbol ?? "<"} ${eng(upper, digits + 1, "up")}`;
  }
  function bumpPrecision(text, p) {
    const pipe = text.split("|");
    const sides = pipe[0].split("=");
    const base = `${sides[0].trim()} = ${(sides[1] ?? "").trim()} | `;
    if (p >= 1) return base + "1";
    if (p < 0.9) return base + "0.9";
    return text.trim() + "9";
  }
  async function runSolve(cells, sheetName, plan, makeEvaluator, now = Date.now) {
    const t0 = now();
    const limits = LIMITS[plan];
    const notices = [];
    const messages = [];
    const summary = {
      status: "evaluated",
      method: "none",
      messages,
      notices,
      unknowns: 0,
      equations: 0,
      seconds: 0,
      evaluations: 0
    };
    if (!limits.multipleRanges && cells.some((c) => c.area > 0)) {
      cells = cells.filter((c) => c.area === 0);
      notices.push("Basic solves the first selected range. Solving several ranges at once is part of Pro.");
    }
    const parsed = parseCells(cells);
    notices.push(...parsed.notices);
    if (!limits.constraints && parsed.entries.some((e) => e.type === "Constraint")) {
      parsed.entries = parsed.entries.filter((e) => e.type !== "Constraint");
      notices.push("Constraint rows (\u2264 / \u2265) are part of Pro, so they were left out.");
    }
    parsed.entries.forEach((e, i) => {
      e.id = i;
    });
    const vars = parsed.entries.filter((e) => e.type === "Variable");
    const eqs = parsed.entries.filter((e) => e.type === "Equation");
    const cons = parsed.entries.filter((e) => e.type === "Constraint");
    summary.unknowns = vars.length;
    summary.equations = eqs.length;
    if (parsed.entries.length === 0) {
      summary.status = "error";
      messages.push("No math text found in the selection.");
      summary.seconds = (now() - t0) / 1e3;
      return { writes: [], summary };
    }
    let unknowns = [];
    let method = "none";
    let writeVariables = true;
    if (vars.length > limits.unknowns) {
      summary.status = "blocked";
      writeVariables = false;
      notices.push(plan === "pro" || plan === "classroom" ? `This selection has ${vars.length} unknowns. selectNsolve\u2122 solves up to ${limits.unknowns} at a time.` : `This selection has ${vars.length} unknowns. Basic solves one equation with one unknown; Pro solves systems of up to ${LIMITS.pro.unknowns} unknowns.`);
    } else if (vars.length === 1 && eqs.length === 1 && cons.length === 0) {
      unknowns = vars;
      method = "bisection";
    } else if (vars.length > 0 && eqs.length + cons.length > 0 && limits.unknowns > 1) {
      unknowns = vars;
      method = "levenberg-marquardt";
    } else if (vars.length > 0 && eqs.length > 1) {
      notices.push("Basic solves one equation with one unknown. Pro solves systems of equations.");
    }
    summary.method = method;
    const model = new CalcModel(parsed, sheetName, unknowns.map((e) => e.id));
    const ev = await makeEvaluator(model);
    const writes = [];
    let final;
    const point = model.startPoint();
    const domains = /* @__PURE__ */ new Map();
    let solved = false;
    const digits = Math.max(3, ...eqs.map((e) => digitsFor(e.precision ?? 0)));
    try {
      if (method === "bisection") {
        const v = unknowns[0];
        const eq = eqs[0];
        const res = await bisect(
          async (xs) => (await ev.evaluate(xs.map((x2) => [x2]))).map((p) => p.residuals[0]),
          v.min,
          v.max,
          eq.precision,
          now
        );
        summary.evaluations = res.evaluations;
        const x = res.da[res.index][0];
        const upper = res.da[res.index + 1]?.[0] ?? v.max;
        point[0] = x;
        domains.set(v.id, [x, upper]);
        [final] = await ev.evaluate([point], true);
        if (res.kind === "solved") {
          summary.status = "solved";
          const absErr = Math.abs(final.rhs[0] - final.lhs[0]);
          const relErr = final.rhs[0] !== 0 ? 100 * absErr / Math.abs(final.rhs[0]) : "";
          messages.push(`Answer is found to be approximately: ${eng(x, digits)}`);
          messages.push(`Equation absolute Error is: ${eng(absErr)}`);
          messages.push(`Equation relative Error is: ${relErr === "" ? "" : eng(relErr)} %`);
        } else if (res.kind === "not-found") {
          summary.status = "not-found";
          messages.push(`Approximately: ${eng(x)}`, "Solution not found.");
        } else {
          summary.status = "timeout";
          messages.push(`Close to: ${eng(x)}`, "(1 minute timeout.)");
        }
        solved = res.kind === "solved";
      } else if (method === "levenberg-marquardt") {
        const lo = unknowns.map((e) => e.min);
        const hi = unknowns.map((e) => e.max);
        const tol = model.targets.map((id) => {
          const e = model.entries[id];
          return e.type === "Equation" ? Math.max(1 - e.precision, EPSILON) : 1e-12;
        });
        const res = await levenbergMarquardt(
          async (pts) => (await ev.evaluate(pts)).map((p) => p.residuals),
          point,
          { lo, hi, tol, now }
        );
        summary.evaluations = res.evaluations;
        res.x.forEach((x, j) => {
          point[j] = x;
        });
        [final] = await ev.evaluate([point], true);
        const worst = final.residuals.reduce((m, r) => Math.max(m, Math.abs(r)), 0);
        unknowns.forEach((e, j) => {
          let a = lo[j], b = hi[j];
          if (res.converged) {
            const span = (b - a) / 10;
            a = Math.max(a, res.x[j] - span / 2);
            b = Math.min(b, res.x[j] + span / 2);
          }
          domains.set(e.id, [a, b]);
        });
        if (res.converged) {
          summary.status = "solved";
          messages.push(`Solved ${unknowns.length} unknowns with ${eqs.length} equations${cons.length ? ` and ${cons.length} constraints` : ""}.`);
        } else {
          summary.status = res.ms >= 6e4 ? "timeout" : "not-found";
          messages.push("Solution not found. The closest point found is shown.");
          if (res.ms >= 6e4) messages.push("(1 minute timeout.)");
        }
        unknowns.forEach((e, j) => messages.push(`${e.lhs} \u2248 ${eng(res.x[j], digits)}${e.unit ? " " + e.unit : ""}`));
        messages.push(`Largest equation error: ${eng(worst)}`);
        solved = res.converged;
      } else {
        [final] = await ev.evaluate([point], true);
      }
    } finally {
      if (ev.dispose) await ev.dispose();
    }
    const values = final.values ?? [];
    for (const e of model.entries) {
      if (e.type === "Derived") {
        writes.push({ row: e.cell.row, col: e.cell.col, value: `${e.text.trim()} \u2192 ${fmt(values[e.id])}`, isMathText: true });
      } else if (e.type === "Variable" && writeVariables && domains.has(e.id)) {
        const j = model.unknowns.indexOf(e.id);
        const [a, b] = domains.get(e.id);
        writes.push({ row: e.cell.row, col: e.cell.col, value: variableText(e, point[j], a, b, digits), isMathText: true });
      } else if (e.type === "Equation" && solved) {
        writes.push({ row: e.cell.row, col: e.cell.col, value: bumpPrecision(e.text, e.precision), isMathText: true });
      }
    }
    for (const lk of parsed.lookups) {
      const e = model.entries.find((x) => x.lhs === lk.name && x.type !== "Equation" && x.type !== "Constraint");
      if (!e) {
        notices.push(`${lk.name} = has no matching definition in the selection.`);
        continue;
      }
      writes.push({ row: lk.cell.row, col: lk.cell.col + 1, value: values[e.id], isMathText: false });
    }
    for (const id of model.invalidConstraints) {
      notices.push(`Left out "${model.entries[id].cell.text}": it reads as a constraint but isn't math Excel can calculate.`);
    }
    summary.seconds = (now() - t0) / 1e3;
    messages.push(`Calculation time: ${summary.seconds} seconds`);
    return { writes, summary };
  }

  // src/excel/calcSheet.ts
  var CALC_SHEET_PREFIX = "sns_calc_";
  var MAX_BLOCKS_PER_SYNC = 64;
  async function createExcelEvaluator(model) {
    const name = CALC_SHEET_PREFIX + Date.now();
    let manualCalc = false;
    await Excel.run(async (ctx) => {
      const ws = ctx.workbook.worksheets.add(name);
      ws.visibility = Excel.SheetVisibility.hidden;
      const app = ctx.workbook.application;
      app.load("calculationMode");
      await ctx.sync();
      manualCalc = app.calculationMode === Excel.CalculationMode.manual;
    });
    let blocks = 0;
    const problems = /* @__PURE__ */ new Set();
    async function writeBlock(ctx, ws, b) {
      const cells = model.cellsForBlock(b);
      for (const id of problems) cells[id] = cells[id].map((c) => typeof c === "string" && c.startsWith("=") ? "=NA()" : c);
      ws.getRangeByIndexes(0, CalcModel.colV(b), model.rows, 3).formulas = cells;
      try {
        await ctx.sync();
      } catch {
        for (let r = 0; r < model.rows; r++) {
          for (let c = 0; c < 3; c++) {
            const f = cells[r][c];
            if (f === "") continue;
            ws.getCell(r, CalcModel.colV(b) + c).formulas = [[f]];
            try {
              await ctx.sync();
            } catch {
              problems.add(r);
              ws.getCell(r, CalcModel.colV(b) + c).formulas = [["=NA()"]];
              await ctx.sync();
            }
          }
        }
      }
    }
    async function evaluate(points, withValues = false) {
      const out = [];
      await Excel.run(async (ctx) => {
        const ws = ctx.workbook.worksheets.getItem(name);
        for (let s = 0; s < points.length; s += MAX_BLOCKS_PER_SYNC) {
          const chunk = points.slice(s, s + MAX_BLOCKS_PER_SYNC);
          while (blocks < chunk.length) await writeBlock(ctx, ws, blocks++);
          chunk.forEach((p, b) => {
            model.unknowns.forEach((id, j) => {
              ws.getCell(id, CalcModel.colV(b)).values = [[p[j]]];
            });
          });
          if (manualCalc) ws.getRangeByIndexes(0, 0, model.rows, 3 * chunk.length).calculate();
          const ranges = chunk.map((_, b) => ws.getRangeByIndexes(0, CalcModel.colV(b), model.rows, 3).load("values"));
          await ctx.sync();
          for (const r of ranges) out.push(model.readBlock(r.values, withValues));
        }
      });
      return out;
    }
    async function dispose() {
      await Excel.run(async (ctx) => {
        ctx.workbook.worksheets.getItem(name).delete();
        await ctx.sync();
      });
    }
    return { evaluate, dispose, problems };
  }
  async function removeLeftoverCalcSheets() {
    await Excel.run(async (ctx) => {
      const sheets = ctx.workbook.worksheets;
      sheets.load("items/name");
      await ctx.sync();
      for (const ws of sheets.items) {
        if (ws.name.startsWith(CALC_SHEET_PREFIX) || ws.name.startsWith("ca$lc") || ws.name.startsWith("da$ta")) {
          ws.visibility = Excel.SheetVisibility.hidden;
          ws.delete();
        }
      }
      await ctx.sync();
    });
  }

  // src/excel/solve.ts
  var RESET_KEY = "selectNsolve.reset.v1";
  function supports(version) {
    return Office.context.requirements.isSetSupported("ExcelApi", version);
  }
  async function readAreas(rangeSpec) {
    return Excel.run(async (ctx) => {
      let areas = [];
      if (rangeSpec && rangeSpec.trim()) {
        for (const part of rangeSpec.split(",").map((p) => p.trim()).filter(Boolean)) {
          const named = ctx.workbook.names.getItemOrNullObject(part);
          await ctx.sync();
          if (!named.isNullObject) {
            areas.push(named.getRange());
            continue;
          }
          const bang = part.lastIndexOf("!");
          if (bang > 0) {
            const sheet2 = part.slice(0, bang).replace(/^'(.*)'$/, "$1").replace(/''/g, "'");
            areas.push(ctx.workbook.worksheets.getItem(sheet2).getRange(part.slice(bang + 1)));
          } else {
            areas.push(ctx.workbook.worksheets.getActiveWorksheet().getRange(part));
          }
        }
      } else if (supports("1.9")) {
        const sel = ctx.workbook.getSelectedRanges();
        sel.areas.load("items");
        await ctx.sync();
        areas = sel.areas.items;
      } else {
        areas = [ctx.workbook.getSelectedRange()];
      }
      areas = areas.map((a) => {
        a.worksheet.load("name");
        return a.getIntersectionOrNullObject(a.worksheet.getUsedRange());
      });
      for (const a of areas) {
        a.load("values,formulas,rowIndex,columnIndex");
        a.worksheet.load("name");
      }
      await ctx.sync();
      areas = areas.filter((a) => !a.isNullObject);
      if (areas.length === 0) return { sheet: "", cells: [] };
      const sheet = areas[0].worksheet.name;
      if (areas.some((a) => a.worksheet.name !== sheet)) {
        throw new Error("All ranges in one run must be on the same sheet.");
      }
      const cells = [];
      areas.forEach((a, area) => {
        a.values.forEach((row, i) => row.forEach((v, j) => {
          const f = a.formulas[i][j];
          if (typeof f === "string" && f.startsWith("=")) return;
          if (typeof v === "string" && v.trim()) cells.push({ row: a.rowIndex + i, col: a.columnIndex + j, area, text: v });
        }));
      });
      return { sheet, cells };
    });
  }
  function loadResetStore() {
    const raw = Office.context.document.settings.get(RESET_KEY);
    return raw && typeof raw === "object" ? raw : {};
  }
  function saveSettings() {
    return new Promise((resolve) => Office.context.document.settings.saveAsync(() => resolve()));
  }
  async function applyWrites(sheet, writes) {
    if (writes.length === 0) return;
    const store2 = loadResetStore();
    const mine = store2[sheet] = store2[sheet] ?? {};
    await Excel.run(async (ctx) => {
      const ws = ctx.workbook.worksheets.getItem(sheet);
      const originals = writes.map((w) => {
        const r = ws.getCell(w.row, w.col);
        r.load("formulas");
        return { w, r };
      });
      await ctx.sync();
      for (const { w, r } of originals) {
        const key = `${w.row},${w.col}`;
        const now = r.formulas[0][0];
        if (!(key in mine) || mine[key].w !== now) mine[key] = { o: now, w: w.value };
        else mine[key].w = w.value;
      }
      for (const w of writes) {
        ws.getCell(w.row, w.col).values = [[typeof w.value === "string" ? asCellText(w.value) : w.value]];
      }
      await ctx.sync();
    });
    Office.context.document.settings.set(RESET_KEY, store2);
    await saveSettings();
  }
  async function solveInExcel(plan, rangeSpec) {
    const { sheet, cells } = await readAreas(rangeSpec);
    if (!sheet) {
      return { summary: { status: "error", method: "none", messages: ["No math text found in the selection."], notices: [], unknowns: 0, equations: 0, seconds: 0, evaluations: 0 } };
    }
    let evaluator = null;
    let calcModel = null;
    const out = await runSolve(cells, sheet, plan, async (model) => {
      calcModel = model;
      evaluator = await createExcelEvaluator(model);
      return evaluator;
    });
    const ev = evaluator;
    const m = calcModel;
    if (ev && m && ev.problems.size) {
      const where = [...ev.problems].map((id) => a1(m.entries[id].cell.row, m.entries[id].cell.col));
      out.summary.notices.push(`Excel couldn't read the math in ${where.join(", ")}. Check it for a typing error.`);
    }
    await applyWrites(sheet, out.writes);
    return { summary: out.summary };
  }
  async function resetMathText() {
    const store2 = loadResetStore();
    let count = 0;
    await Excel.run(async (ctx) => {
      for (const [sheet, cellsMap] of Object.entries(store2)) {
        const ws = ctx.workbook.worksheets.getItemOrNullObject(sheet);
        await ctx.sync();
        if (ws.isNullObject) continue;
        for (const [key, cell] of Object.entries(cellsMap)) {
          const [row, col] = key.split(",").map(Number);
          const o = cell.o;
          if (typeof o === "string" && o.startsWith("=")) ws.getCell(row, col).formulas = [[o]];
          else ws.getCell(row, col).values = [[typeof o === "string" ? asCellText(o) : o]];
          count++;
        }
      }
      await ctx.sync();
    });
    Office.context.document.settings.remove(RESET_KEY);
    await saveSettings();
    return count;
  }
  function hasResetPoint() {
    return Object.values(loadResetStore()).some((m) => Object.keys(m).length > 0);
  }
  function a1(row, col) {
    return colLetter(col) + (row + 1);
  }

  // src/auth/plan.ts
  var SITE = "https://myengineeringproject.com";
  var SIGN_IN_URL = `${SITE}/addon/excel/sign-in`;
  var ENTITLEMENT_URL = `${SITE}/api/addon/entitlement`;
  var TOKEN_KEY = "sns.token";
  var PLAN_KEY = "sns.plan";
  var DEV_PLAN_KEY = "sns.devPlan";
  var CACHE_MS = 6 * 60 * 60 * 1e3;
  function store() {
    try {
      return window.localStorage;
    } catch {
      return null;
    }
  }
  function getToken() {
    return store()?.getItem(TOKEN_KEY) ?? null;
  }
  function signIn() {
    return new Promise((resolve) => {
      Office.context.ui.displayDialogAsync(SIGN_IN_URL, { height: 60, width: 30, promptBeforeOpen: false }, (res) => {
        if (res.status !== Office.AsyncResultStatus.Succeeded) {
          resolve(false);
          return;
        }
        const dialog = res.value;
        dialog.addEventHandler(Office.EventType.DialogMessageReceived, (arg) => {
          if (arg.origin && arg.origin !== SITE && arg.origin !== "https://www.myengineeringproject.com") return;
          try {
            const msg = JSON.parse(arg.message);
            if (typeof msg.token === "string" && msg.token.length > 10) {
              store()?.setItem(TOKEN_KEY, msg.token);
              store()?.removeItem(PLAN_KEY);
              dialog.close();
              resolve(true);
              return;
            }
          } catch {
          }
          dialog.close();
          resolve(false);
        });
        dialog.addEventHandler(Office.EventType.DialogEventReceived, () => resolve(false));
      });
    });
  }
  function signOut() {
    store()?.removeItem(TOKEN_KEY);
    store()?.removeItem(PLAN_KEY);
  }
  async function getPlan(fresh = false) {
    if (true) {
      const dev = store()?.getItem(DEV_PLAN_KEY);
      if (isPlan(dev)) return { plan: dev, role: dev === "classroom" ? "instructor" : void 0, signedIn: true };
    }
    const token = getToken();
    if (!token) return { plan: "basic", signedIn: false };
    if (!fresh) {
      try {
        const cached = JSON.parse(store()?.getItem(PLAN_KEY) ?? "null");
        if (cached && isPlan(cached.plan) && Date.now() - cached.at < CACHE_MS) {
          return { plan: cached.plan, role: cached.role, signedIn: true };
        }
      } catch {
      }
    }
    try {
      const res = await fetch(ENTITLEMENT_URL, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "X-SNS-Host": "excel" }
      });
      if (res.status === 401) {
        signOut();
        return { plan: "basic", signedIn: false };
      }
      if (!res.ok) return { plan: "basic", signedIn: true };
      const body = await res.json();
      const plan = isPlan(body?.plan) ? body.plan : "basic";
      const role = body?.role === "instructor" || body?.role === "student" ? body.role : void 0;
      store()?.setItem(PLAN_KEY, JSON.stringify({ plan, role, at: Date.now() }));
      return { plan, role, signedIn: true };
    } catch {
      return { plan: "basic", signedIn: true };
    }
  }
  function setDevPlan(plan) {
    if (false) return;
    if (plan) store()?.setItem(DEV_PLAN_KEY, plan);
    else store()?.removeItem(DEV_PLAN_KEY);
  }

  // src/classroom/library.ts
  var DASHBOARD_URL = `${SITE}/classroom`;
  async function call(path, init = {}) {
    const token = getToken();
    if (!token) throw new Error("Sign in to use Classroom libraries.");
    const res = await fetch(`${SITE}/api/classroom${path}`, {
      ...init,
      headers: { ...init.headers ?? {}, Authorization: `Bearer ${token}`, "Content-Type": "application/json" }
    });
    if (res.status === 403) throw new Error("Your Classroom seat does not allow this.");
    if (!res.ok) throw new Error(`The library service answered ${res.status}. Try again later.`);
    return res.json();
  }
  async function listLibraries() {
    return (await call("/libraries")).libraries ?? [];
  }
  async function listItems(libraryId) {
    return (await call(`/libraries/${encodeURIComponent(libraryId)}/items`)).items ?? [];
  }
  async function publishItem(libraryId, title, lines) {
    return call(`/libraries/${encodeURIComponent(libraryId)}/items`, {
      method: "POST",
      body: JSON.stringify({ title, lines })
    });
  }
  async function insertItem(item, overwriteAt) {
    if (item.lines.length === 0) return { busy: 0, address: "" };
    return Excel.run(async (ctx) => {
      const cell = ctx.workbook.getActiveCell();
      cell.load("rowIndex,columnIndex");
      await ctx.sync();
      const target = cell.worksheet.getRangeByIndexes(cell.rowIndex, cell.columnIndex, item.lines.length, 1);
      target.load("values,address");
      await ctx.sync();
      const busy2 = target.values.filter((r) => r[0] !== "" && r[0] !== null).length;
      if (busy2 > 0 && overwriteAt !== target.address) return { busy: busy2, address: target.address };
      target.values = item.lines.map((l) => [/^[=+\-@]/.test(l) ? "'" + l : l]);
      await ctx.sync();
      return { busy: 0, address: target.address };
    });
  }
  async function selectionLines() {
    return Excel.run(async (ctx) => {
      const r = ctx.workbook.getSelectedRange();
      r.load("values");
      await ctx.sync();
      return r.values.flat().filter((v) => typeof v === "string" && v.trim() !== "");
    });
  }

  // src/taskpane/main.ts
  var $ = (id) => document.getElementById(id);
  var info = { plan: "basic", signedIn: false };
  var busy = false;
  function show(el, on) {
    el.hidden = !on;
  }
  function renderPlan() {
    const limits = LIMITS[info.plan];
    const badge = $("plan-badge");
    badge.textContent = PLAN_NAMES[info.plan].replace("selectNsolve\u2122 ", "");
    badge.className = "badge " + info.plan;
    $("account-text").textContent = info.signedIn ? `Signed in \xB7 ${PLAN_NAMES[info.plan]}` : "Not signed in \xB7 Basic is free";
    show($("sign-in"), !info.signedIn);
    show($("sign-out"), info.signedIn);
    show($("range-row"), limits.multipleRanges);
    show($("reset"), limits.reset);
    $("reset").disabled = !hasResetPoint();
    show($("upgrade"), !limits.multipleRanges);
    show($("classroom"), limits.library);
    $("solver-hint").textContent = limits.unknowns > 1 ? `Select your math text (one or more ranges), then choose Solve. Up to ${limits.unknowns} unknowns.` : "Select your math text, then choose Solve. Basic solves one equation with one unknown.";
    if (limits.library) void loadLibraries();
  }
  async function refreshPlan(fresh = false) {
    info = await getPlan(fresh);
    renderPlan();
  }
  function showResult(lines, notices, ok) {
    const box = $("result");
    box.hidden = false;
    box.className = "result " + (ok ? "solved" : "bad");
    box.textContent = lines.join("\n");
    for (const n of notices) {
      const p = document.createElement("div");
      p.className = "notice";
      p.textContent = n;
      box.appendChild(p);
    }
  }
  async function onSolve() {
    if (busy) return;
    busy = true;
    const btn = $("solve");
    btn.disabled = true;
    btn.textContent = "Solving\u2026";
    try {
      const spec = LIMITS[info.plan].multipleRanges ? $("range-spec").value : void 0;
      const { summary } = await solveInExcel(info.plan, spec);
      showResult(summary.messages, summary.notices, summary.status === "solved" || summary.status === "evaluated");
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      showResult([
        "Something went wrong. Re-evaluate selected math text.",
        /protect/i.test(msg) ? "The workbook structure is protected, so the hidden calculation sheet could not be added." : msg
      ], [], false);
    } finally {
      busy = false;
      btn.disabled = false;
      btn.textContent = "Solve";
      $("reset").disabled = !hasResetPoint();
    }
  }
  async function onReset() {
    const n = await resetMathText();
    showResult([n ? `Put back the original math text in ${n} cells.` : "Nothing to reset."], [], true);
    $("reset").disabled = true;
  }
  async function insertChar(ch) {
    const mode = document.querySelector('input[name="mode"]:checked').value;
    try {
      await Excel.run(async (ctx) => {
        const cell = ctx.workbook.getActiveCell();
        cell.load("values");
        await ctx.sync();
        const cur = cell.values[0][0] === null ? "" : String(cell.values[0][0]);
        const next = mode === "start" ? ch + cur : mode === "replace" ? ch : cur + ch;
        cell.values = [[/^[=+\-@]/.test(next) ? "'" + next : next]];
        await ctx.sync();
      });
      $("chars-status").textContent = mode === "start" ? `\u2713 Inserted ${ch} at start` : mode === "replace" ? `\u2713 Replaced with ${ch}` : `\u2713 Inserted ${ch}`;
    } catch {
      $("chars-status").textContent = "Finish editing the cell (press Enter), then try again.";
    }
  }
  function fillGrid(id, chars) {
    const grid = $(id);
    for (const ch of chars) {
      const b = document.createElement("button");
      b.textContent = ch;
      b.title = ch;
      b.addEventListener("click", () => void insertChar(ch));
      grid.appendChild(b);
    }
  }
  var items = [];
  async function loadLibraries() {
    const sel = $("library");
    const status = $("library-status");
    try {
      const libs = await listLibraries();
      sel.innerHTML = "";
      for (const l of libs) {
        const o = document.createElement("option");
        o.value = l.id;
        o.textContent = l.name;
        o.dataset.role = l.role;
        sel.appendChild(o);
      }
      status.textContent = libs.length ? "" : "No libraries yet. Your instructor shares them from their sheet.";
      await loadItems();
    } catch (e) {
      status.textContent = e instanceof Error ? e.message : String(e);
    }
  }
  async function loadItems() {
    const sel = $("library");
    const opt = sel.selectedOptions[0];
    show($("publish"), !!opt && opt.dataset.role === "instructor");
    const list = $("items");
    list.innerHTML = "";
    if (!opt) return;
    items = await listItems(opt.value);
    for (const it of items) {
      const li = document.createElement("li");
      const name = document.createElement("span");
      name.textContent = it.title;
      const b = document.createElement("button");
      b.textContent = "Insert";
      b.addEventListener("click", () => void onInsert(it, b));
      li.append(name, b);
      list.appendChild(li);
    }
  }
  async function onInsert(it, b) {
    const { busy: busyCells, address } = await insertItem(it, b.dataset.confirm);
    if (busyCells > 0) {
      b.dataset.confirm = address;
      b.textContent = "Overwrite";
      $("library-status").textContent = `${busyCells} cells in ${address} aren't empty. Choose Overwrite to replace them.`;
      return;
    }
    delete b.dataset.confirm;
    b.textContent = "Insert";
    $("library-status").textContent = `\u2713 Inserted ${it.title}`;
  }
  async function onPublish() {
    const sel = $("library");
    const title = $("publish-title").value.trim();
    const status = $("library-status");
    if (!sel.value || !title) {
      status.textContent = "Pick a library and type a title.";
      return;
    }
    const lines = await selectionLines();
    if (!lines.length) {
      status.textContent = "Select the math text to share first.";
      return;
    }
    try {
      await publishItem(sel.value, title, lines);
      status.textContent = `\u2713 Shared ${title} (${lines.length} lines)`;
      await loadItems();
    } catch (e) {
      status.textContent = e instanceof Error ? e.message : String(e);
    }
  }
  Office.onReady(async (host) => {
    if (host.host !== Office.HostType.Excel) return;
    fillGrid("chars-menu", MENU_CHARACTERS);
    fillGrid("chars-super", SUPER_SCRIPT);
    fillGrid("chars-sub", SUB_SCRIPT);
    fillGrid("chars-ops", INEQUALITY_CHARACTERS);
    $("pricing").href = PRICING_URL;
    $("dashboard").href = DASHBOARD_URL;
    $("solve").addEventListener("click", () => void onSolve());
    $("reset").addEventListener("click", () => void onReset());
    $("sign-in").addEventListener("click", async () => {
      if (await signIn()) await refreshPlan(true);
    });
    $("sign-out").addEventListener("click", () => {
      signOut();
      void refreshPlan();
    });
    $("library").addEventListener("change", () => void loadItems());
    $("publish-btn").addEventListener("click", () => void onPublish());
    if (true) {
      show($("dev"), true);
      $("dev-plan").addEventListener("change", (ev) => {
        setDevPlan(ev.target.value);
        void refreshPlan(true);
      });
    }
    try {
      await removeLeftoverCalcSheets();
    } catch {
    }
    await refreshPlan();
  });
})();
//# sourceMappingURL=taskpane.js.map
