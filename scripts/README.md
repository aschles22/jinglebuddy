# Repository audit tool

Run from the repository root:

```bash
node scripts/repo-audit.mjs
```

Reports are written to `.audit/repo-audit.md` and
`.audit/repo-audit.json`. Choose another output directory with
`node scripts/repo-audit.mjs --out .audit`.

The tool inventories Git-tracked files, sizes, line counts, exact duplicate
hashes, and package scripts/dependencies. Duplicate hashes are review leads,
not deletion instructions.

It does not move, rename, rewrite, or delete tracked files.
