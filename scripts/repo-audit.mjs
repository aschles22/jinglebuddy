#!/usr/bin/env node
/**
 * Read-only inventory of Git-tracked files.
 * Usage: node scripts/repo-audit.mjs [--out .audit]
 * Never moves, rewrites, or deletes project files.
 */
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFile, mkdir, writeFile, stat } from "node:fs/promises";
import path from "node:path";

const args = process.argv.slice(2);
const outIndex = args.indexOf("--out");
const outputDir = path.resolve(outIndex >= 0 ? (args[outIndex + 1] || ".audit") : ".audit");
const root = process.cwd();

function git(...gitArgs) {
  return execFileSync("git", gitArgs, { cwd: root, encoding: "buffer" });
}
function hash(buffer) {
  return createHash("sha256").update(buffer).digest("hex");
}
function isText(buffer) {
  return !buffer.subarray(0, Math.min(buffer.length, 8192)).includes(0);
}

const tracked = git("ls-files", "-z").toString("utf8").split("\0").filter(Boolean);
const files = [];
for (const relativePath of tracked) {
  const absolutePath = path.join(root, relativePath);
  try {
    const info = await stat(absolutePath);
    if (!info.isFile()) continue;
    const data = await readFile(absolutePath);
    const text = isText(data);
    files.push({
      path: relativePath.split(path.sep).join("/"),
      bytes: data.length,
      extension: path.extname(relativePath).toLowerCase() || "(none)",
      sha256: hash(data),
      lines: text ? data.toString("utf8").split(/\r\n|\r|\n/).length : null
    });
  } catch (error) {
    files.push({ path: relativePath, missing: true, error: error.message });
  }
}

const groups = new Map();
for (const file of files) {
  if (!file.sha256) continue;
  const group = groups.get(file.sha256) || [];
  group.push(file.path);
  groups.set(file.sha256, group);
}
const duplicates = Array.from(groups.entries())
  .filter((entry) => entry[1].length > 1)
  .map((entry) => ({ sha256: entry[0], files: entry[1] }));

const topLevel = {};
for (const file of files) {
  const name = file.path.split("/")[0];
  topLevel[name] = topLevel[name] || { files: 0, bytes: 0 };
  topLevel[name].files += 1;
  topLevel[name].bytes += file.bytes || 0;
}

const packageData = await readFile(path.join(root, "package.json"), "utf8")
  .then((raw) => JSON.parse(raw)).catch(() => null);
const report = {
  generatedAt: new Date().toISOString(),
  branch: git("branch", "--show-current").toString("utf8").trim(),
  commit: git("rev-parse", "HEAD").toString("utf8").trim(),
  trackedFileCount: files.length,
  totalBytes: files.reduce((sum, file) => sum + (file.bytes || 0), 0),
  topLevel,
  exactDuplicateGroups: duplicates,
  files: files.sort((a, b) => a.path.localeCompare(b.path)),
  package: packageData ? {
    name: packageData.name,
    scripts: packageData.scripts || {},
    dependencies: packageData.dependencies || {},
    devDependencies: packageData.devDependencies || {}
  } : null
};

const md = [
  "# JingleBuddy repository audit",
  "",
  "- Generated: " + report.generatedAt,
  "- Branch: " + report.branch,
  "- Commit: " + report.commit,
  "- Tracked files: " + report.trackedFileCount,
  "- Total tracked bytes: " + report.totalBytes.toLocaleString("en-US"),
  "",
  "> Read-only inventory. Duplicate matches are review leads, not deletion instructions.",
  "",
  "## Top-level inventory",
  "",
  "| Path | Files | Bytes |",
  "| --- | ---: | ---: |",
  ...Object.entries(topLevel).sort((a, b) => a[0].localeCompare(b[0]))
    .map((entry) => "| " + entry[0] + " | " + entry[1].files + " | " + entry[1].bytes.toLocaleString("en-US") + " |"),
  "",
  "## Exact duplicates",
  "",
  ...(duplicates.length ? duplicates.flatMap((group) => [
    "- SHA-256 " + group.sha256,
    ...group.files.map((name) => "  - " + name)
  ]) : ["No exact duplicates found."]),
  "",
  "## File inventory",
  "",
  "| File | Bytes | Lines |",
  "| --- | ---: | ---: |",
  ...report.files.map((file) => "| " + file.path + " | " + (file.bytes ?? "missing") + " | " + (file.lines ?? "—") + " |"),
  "",
  "## Notes",
  "",
  "- Only Git-tracked files are inventoried.",
  "- Duplicate hashes mean byte-for-byte identical content.",
  "- Review imports, dynamic paths, tests, and runtime asset usage before removing anything.",
  "- The script does not modify, move, rename, or delete project files."
].join("\n");

await mkdir(outputDir, { recursive: true });
await writeFile(path.join(outputDir, "repo-audit.json"), JSON.stringify(report, null, 2) + "\n");
await writeFile(path.join(outputDir, "repo-audit.md"), md + "\n");
console.log("Audited " + files.length + " tracked files.");
console.log("Reports written to " + outputDir);
console.log("No tracked project files were modified.");
