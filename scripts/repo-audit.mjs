#!/usr/bin/env node
/**
 * Read-only repository inventory for JingleBuddy.
 * Usage: node scripts/repo-audit.mjs [--out .audit]
 * Reads tracked files only. Never moves, rewrites, or deletes repository files.
 */
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFile, mkdir, writeFile, stat } from "node:fs/promises";
import path from "node:path";

const args = process.argv.slice(2);
const outIndex = args.indexOf("--out");
const outputDir = path.resolve(outIndex >= 0 ? (args[outIndex + 1] || ".audit") : ".audit");
const root = process.cwd();
function git() {
  return execFileSync("git", Array.from(arguments), { cwd: root, encoding: "buffer" });
}
function sha256(buffer) {
  return createHash("sha256").update(buffer).digest("hex");
}
function isText(buffer) {
  return !buffer.subarray(0, Math.min(buffer.length, 8192)).includes(0);
}
function escapeRegExp(value) {
  return value.replace(/[|\\{}()[\\]^$+*?.]/g, "\\$&");
}

const tracked = git("ls-files", "-z").toString("utf8").split("\\0").filter(Boolean);
const records = [];
for (const relativePath of tracked) {
  const absolutePath = path.join(root, relativePath);
  try {
    const fileStat = await stat(absolutePath);
    if (!fileStat.isFile()) continue;
    const content = await readFile(absolutePath);
    const text = isText(content);
    records.push({
      path: relativePath.split(path.sep).join("/"),
      bytes: content.length,
      extension: path.extname(relativePath).toLowerCase() || "(none)",
      sha256: sha256(content),
      text,
      lines: text ? content.toString("utf8").split(/\\r\\n|\\r|\\n/).length : null,
    });
  } catch (error) {
    records.push({ path: relativePath, missing: true, error: error.message });
  }
}

const byHash = new Map();
for (const file of records.filter((item) => item.sha256)) {
  const group = byHash.get(file.sha256) || [];
  group.push(file.path);
  byHash.set(file.sha256, group);
}
const duplicates = Array.from(byHash.entries())
  .filter((entry) => entry[1].length > 1)
  .map((entry) => ({ sha256: entry[0], files: entry[1] }));

const topLevel = {};
for (const file of records) {
  const first = file.path.split("/")[0];
  topLevel[first] = topLevel[first] || { files: 0, bytes: 0 };
  topLevel[first].files += 1;
  topLevel[first].bytes += file.bytes || 0;
}
const packageJson = await readFile(path.join(root, "package.json"), "utf8")
  .then((raw) => JSON.parse(raw)).catch(() => null);

const report = {
  generatedAt: new Date().toISOString(),
  repository: path.basename(root),
  branch: git("branch", "--show-current").toString("utf8").trim(),
  commit: git("rev-parse", "HEAD").toString("utf8").trim(),
  trackedFileCount: records.length,
  totalBytes: records.reduce((sum, file) => sum + (file.bytes || 0), 0),
  topLevel,
  files: records,
  exactDuplicateGroups: duplicates,
  package: packageJson ? {
    name: packageJson.name,
    scripts: packageJson.scripts || {},
    dependencies: packageJson.dependencies || {},
    devDependencies: packageJson.devDependencies || {},
  } : null,
};

const md = [
  "# JingleBuddy repository audit",
  "",
  "- Generated: " + report.generatedAt,
  "- Branch: \`" + report.branch + "\`",
  "- Commit: \`" + report.commit + "\`",
  "- Tracked files inspected: " + report.trackedFileCount,
  "- Total tracked bytes: " + report.totalBytes.toLocaleString("en-US"),
  "",
  "> Read-only inventory. It does not classify files for deletion or modify tracked content.",
  "",
  "## Top-level inventory",
  "",
  "| Path | Tracked files | Bytes |",
  "| --- | ---: | ---: |",
  ...Object.entries(topLevel).sort((a, b) => a[0].localeCompare(b[0]))
    .map((entry) => "| \`" + entry[0] + "\` | " + entry[1].files + " | " + entry[1].bytes.toLocaleString("en-US") + " |"),
  "",
  "## Exact duplicate files",
  "",
  ...(duplicates.length ? duplicates.flatMap((group) => [
    "- SHA-256 \`" + group.sha256 + "\`",
    ...group.files.map((file) => "  - \`" + file + "\`"),
  ]) : ["No exact duplicate files detected."]),
  "",
  "## File list",
  "",
  "| File | Bytes | Lines |",
  "| --- | ---: | ---: |",
  ...records.slice().sort((a, b) => a.path.localeCompare(b.path))
    .map((file) => "| \`" + file.path + "\` | " + (file.bytes == null ? "missing" : file.bytes) + " | " + (file.lines == null ? "—" : file.lines) + " |"),
  "",
  "## How to interpret",
  "",
  "- Duplicate hashes identify byte-for-byte matches, not automatic deletion candidates.",
  "- Review imports, dynamic paths, tests, and runtime asset usage before moving or removing anything.",
  "- Git history remains intact when files are removed in a normal commit.",
  "- This tool intentionally does not delete, move, rename, or rewrite files.",
  "",
].join("\\n");

await mkdir(outputDir, { recursive: true });
await writeFile(path.join(outputDir, "repo-audit.json"), JSON.stringify(report, null, 2) + "\\n");
await writeFile(path.join(outputDir, "repo-audit.md"), md + "\\n");
console.log("Audited " + records.length + " tracked files.");
console.log("Reports written to " + outputDir);
console.log("No tracked repository files were modified.");
