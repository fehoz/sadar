// sadar: sort trace
// Checks JSON documents (one per line): valid, sorted keys, safe integers.
import { readFileSync, realpathSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

export const VERSION = "0.3.6";

export type Status = "ok" | "fix" | "warn";
export interface Finding { document: number; status: Status; text: string; fixed: string }

function sortKeys(v: unknown): unknown {
  if (Array.isArray(v)) return v.map(sortKeys);
  if (v && typeof v === "object") {
    const o = v as Record<string, unknown>;
    return Object.fromEntries(Object.keys(o).sort().map((k) => [k, sortKeys(o[k])]));
  }
  return v;
}

/** Check one document. Warn on invalid JSON or integers beyond 2^53; fix unsorted keys or a BOM. */
export function checkDoc(line: string): { status: Status; fixed: string } {
  const bom = line.startsWith("﻿");
  const body = bom ? line.slice(1) : line;
  let v: unknown;
  try { v = JSON.parse(body); } catch { return { status: "warn", fixed: line }; }
  const noStrings = body.replace(/"(?:[^"\\]|\\.)*"/g, '""');
  if ((noStrings.match(/-?\d+/g) ?? []).some((n) => !Number.isSafeInteger(Number(n)) && !/[.eE]/.test(noStrings))) {
    return { status: "warn", fixed: line };
  }
  const fixed = JSON.stringify(sortKeys(v));
  const compact = JSON.stringify(v);
  return { status: !bom && fixed === compact ? "ok" : "fix", fixed };
}

export function analyze(text: string, max = Infinity): Finding[] {
  const out: Finding[] = [];
  for (const raw of text.split(/\r?\n/)) {
    if (!raw.trim()) continue;
    if (out.length >= max) break;
    const r = checkDoc(raw.trim() === raw ? raw : raw.replace(/^[ \t]+|[ \t]+$/g, ""));
    out.push({ document: out.length + 1, status: r.status, text: raw.replace(/^﻿/, "").trim(), fixed: r.fixed });
  }
  return out;
}

export function run(argv: string[]): number {
  let quiet = false, stdin = false, strict = false, fix = false, json = false, max = Infinity;
  const paths: string[] = [];
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--quiet") quiet = true;
    else if (a === "--stdin" || a === "-") stdin = true;
    else if (a === "--strict") strict = true;
    else if (a === "--fix") fix = true;
    else if (a === "--report") { if (argv[i + 1] === "json") { json = true; i++; } }
    else if (a === "--max") {
      max = Number(argv[++i]);
      if (!Number.isInteger(max) || max < 1) { console.error("sadar: --max needs a positive integer"); return 2; }
    } else if (a.startsWith("--")) { console.error("sadar: unknown flag " + a); return 2; }
    else paths.push(a);
  }
  if (!stdin && paths.length !== 1) { console.error("usage: sadar [--quiet] [--max N] [--stdin] [--strict] [--fix] FILE"); return 2; }
  let text: string;
  try { text = readFileSync(stdin ? 0 : paths[0], "utf8"); }
  catch (e) { console.error("sadar: cannot read input: " + (e as Error).message); return 2; }
  const all = analyze(text, max);
  const bad = all.findIndex((f) => f.status !== "ok");
  if (!quiet) for (const f of strict ? (bad < 0 ? [] : [all[bad]]) : all) {
    if (json) console.log(JSON.stringify({ document: f.document, status: f.status, text: f.text }));
    else console.log(`sadar: document ${f.document}: ${f.status} - ${f.text.slice(0, 70)}`);
  }
  if (fix && !stdin) writeFileSync(paths[0] + ".fixed", all.map((f) => f.fixed + "\n").join(""));
  return bad < 0 ? 0 : 1;
}

export function selfTest(): void {
  const eq = (a: unknown, b: unknown) => { if (a !== b) throw new Error(`expected ${String(b)}, got ${String(a)}`); };
  eq(checkDoc('{"a":1,"b":[1,2]}').status, "ok");
  eq(checkDoc('{"b":1,"a":{"d":1,"c":2}}').fixed, '{"a":{"c":2,"d":1},"b":1}');
  eq(checkDoc('{"b":1,"a":2}').status, "fix");
  eq(checkDoc("﻿" + '{"a":1}').status, "fix");
  eq(checkDoc('{"a":NaN}').status, "warn");
  eq(checkDoc('{"a":12345678901234567890}').status, "warn");
  eq(checkDoc('{"a":"12345678901234567890"}').status, "ok");
  eq(checkDoc("{").status, "warn");
  eq(analyze('{"a":1}\n\n[2]\n', 1).length, 1);
  eq(run([]), 2);
}

if (process.argv[1] && import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href) {
  if (process.argv.includes("--self-test")) { selfTest(); console.log("self-test ok"); process.exit(0); }
  process.exit(run(process.argv.slice(2)));
}
