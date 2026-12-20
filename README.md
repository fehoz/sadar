# sadar

Need sort trace for JSON documents without pulling in a framework? sadar does that one job in plain TypeScript.

sadar: compact json utility for sort trace (typescript)


## Links

- [Releases](https://github.com/fehoz/sadar/releases) and [wiki](https://github.com/fehoz/sadar/wiki)

## Usage

```sh
node --experimental-strip-types src/index.ts input.json
```

Or from code:

```ts
import { run } from "./index";

const status = run(["--report", "data.json"]);
console.log(status);
```

Exit status is 0 when every document passes, 1 when something needs attention, 2 on bad input.

## Why

The tool exists because NaN and Infinity are not valid JSON even though JavaScript can print them. A related trap is that deeply nested arrays can exhaust a recursive parser's stack.

## Install

```sh
npm install github:fehoz/sadar
```

No runtime dependencies. Tested with Node 20+.

## Edge cases it handles

- Duplicate object keys are legal per RFC 8259 but most parsers keep only the last one.
- A UTF-8 byte order mark before the first brace breaks many strict parsers.
- Key order is not significant, so canonical output needs an explicit sort.
- Integers above 2^53 lose precision when parsed as IEEE-754 doubles.

## Options

| Flag | What it does |
|---|---|
| `--quiet` | print nothing, only set the exit code |
| `--max N` | stop after N documents |
| `--stdin` | read from standard input instead of a file |
| `--strict` | fail on the first problem instead of collecting all of them |
| `--fix` | write a corrected copy next to the input |

## Limitations

It does not try to repair every malformed document; it reports what it cannot handle.

## FAQ

**Can it run in CI?**
Yes. The exit codes are the contract; `--report json` gives machine-readable details.

**Why not use a bigger library?**
Use one if you already depend on it. This is for scripts and CI jobs where a single file is easier to audit.

**What about very large inputs?**
It streams documents where the format allows, so memory stays roughly flat.


## Contributing

Issues with a minimal failing input are the most useful kind of report.

## Background

NaN and Infinity are not valid JSON even though JavaScript can print them. Deeply nested arrays can exhaust a recursive parser's stack. Duplicate object keys are legal per RFC 8259 but most parsers keep only the last one. A UTF-8 byte order mark before the first brace breaks many strict parsers. Key order is not significant, so canonical output needs an explicit sort. Integers above 2^53 lose precision when parsed as IEEE-754 doubles.

## Example report

```
sadar: document 1: fix - NaN and Infinity are not valid JSON even though JavaScript c
sadar: document 2: ok - deeply nested arrays can exhaust a recursive parser's stack
sadar: document 3: ok - duplicate object keys are legal per RFC 8259 but most parser
sadar: document 4: fix - a UTF-8 byte order mark before the first brace breaks many s
sadar: document 5: warn - key order is not significant, so canonical output needs an e
sadar: document 6: fix - integers above 2^53 lose precision when parsed as IEEE-754 d
sadar: document 7: warn - NaN and Infinity are not valid JSON even though JavaScript c
sadar: document 8: warn - deeply nested arrays can exhaust a recursive parser's stack
```

## Testing

The test suite feeds each edge case above through the index.ts entry point and compares the report byte for byte with a stored expectation. Add a fixture and an expected report for every bug you fix.

## Design choices

Errors go to stderr and findings to stdout. The parser never guesses silently; it reports ambiguity. Defaults are strict; flags relax them.

## Changelog

- 0.1.0: first release.
