import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync } from "node:fs";
import { execFileSync, spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";

const scripts = ["cso-state.sh", "cso-status.sh", "switch-cso.sh", "new-cso-recommendation.sh"];
let testRepo = "";

beforeEach(() => {
  testRepo = mkdtempSync(join(tmpdir(), "jinglebuddy-cso-tasks-"));
  execFileSync("git", ["init", "--quiet", testRepo]);
  mkdirSync(join(testRepo, "scripts"));

  for (const script of scripts) {
    copyFileSync(join(process.cwd(), "scripts", script), join(testRepo, "scripts", script));
  }
});

afterEach(() => {
  if (testRepo) {
    rmSync(testRepo, { recursive: true, force: true });
  }
});

describe("local CSO review tasks", () => {
  it("consumes a manual Grok selection for one recommendation scaffold and returns to Copilot", () => {
    const scriptsDir = join(testRepo, "scripts");
    const statePath = join(testRepo, ".git", "cso-next-recommendation");

    execFileSync("bash", [join(scriptsDir, "switch-cso.sh"), "grok", "Copilot unavailable"], {
      cwd: testRepo,
    });

    const statePermissions = statSync(statePath).mode & 0o777;
    expect(statePermissions).toBe(0o600);
    expect(execFileSync("bash", [join(scriptsDir, "cso-status.sh")], { cwd: testRepo, encoding: "utf8" }))
      .toContain("Grok (one-task manual override)");

    const scaffoldResult = spawnSync("bash", [join(scriptsDir, "new-cso-recommendation.sh")], {
      cwd: testRepo,
      encoding: "utf8",
      input: "10\nlanding-splash\n",
    });

    expect(scaffoldResult.status).toBe(0);
    expect(scaffoldResult.stdout).toContain("No provider was contacted");
    const outputPath = scaffoldResult.stdout.match(/Created: (.+)/)?.[1];
    if (!outputPath) {
      throw new Error(`Recommendation scaffold path was not reported: ${scaffoldResult.stdout}`);
    }

    const scaffold = readFileSync(outputPath, "utf8");
    expect(scaffold).toContain("CSO remains designated to Microsoft Copilot");
    expect(scaffold).toContain("Grok (manual local override; not invoked or authenticated)");
    expect(scaffold).toContain("Status: DRAFT — no assessment received");
    expect(scaffold).toContain("CEO approval: NOT REQUESTED");
    expect(statSync(statePath, { throwIfNoEntry: false })).toBeUndefined();

    const status = execFileSync("bash", [join(scriptsDir, "cso-status.sh")], {
      cwd: testRepo,
      encoding: "utf8",
    });
    expect(status).toContain("Microsoft Copilot (default)");
    expect(status).toContain("Token usage and provider availability: not measured");
  });

  it("rejects unsupported providers and empty switch reasons", () => {
    const switchScript = join(testRepo, "scripts", "switch-cso.sh");

    const unsupportedProvider = spawnSync("bash", [switchScript, "other", "manual"], {
      cwd: testRepo,
      encoding: "utf8",
    });
    expect(unsupportedProvider.status).toBe(2);
    expect(unsupportedProvider.stderr).toContain("provider must be 'copilot' or 'grok'");

    const emptyReason = spawnSync("bash", [switchScript, "grok", "   "], {
      cwd: testRepo,
      encoding: "utf8",
    });
    expect(emptyReason.status).toBe(2);
    expect(emptyReason.stderr).toContain("non-empty switch reason");
  });

  it("uses process tasks so the switch reason is passed as an argument, not shell text", () => {
    const tasks = JSON.parse(readFileSync(join(process.cwd(), ".vscode", "tasks.json"), "utf8"));
    const grokTask = tasks.tasks.find((task: { label: string }) => task.label === "CSO: Switch to Grok");

    expect(grokTask.type).toBe("process");
    expect(grokTask.args).toEqual(["grok", "${input:switchReason}"]);
  });
});
