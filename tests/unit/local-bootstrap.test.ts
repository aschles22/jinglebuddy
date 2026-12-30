import { spawnSync } from "node:child_process";
import { describe, expect, it } from "vitest";
import { assertLocalDockerHost, assertLocalEnvironment, resolveDockerHost } from "../../scripts/local/guards.mjs";
import { approveFirstDeviceSql, seedSql } from "../../scripts/local/sql.mjs";

const hosted = "https://abcdefgh.supabase.co";
const local = "http://127.0.0.1:54321";

describe("local-only bootstrap boundary", () => {
  it("accepts loopback configuration", () => {
    expect(() => assertLocalEnvironment([{ NEXT_PUBLIC_SUPABASE_URL: local }, {}])).not.toThrow();
  });

  it.each([
    [{ NEXT_PUBLIC_SUPABASE_URL: hosted }],
    [{ SUPABASE_URL: hosted }],
    [{ NEXT_PUBLIC_SITE_URL: "https://jinglebuddy.example" }],
    [{ NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1.evil.example" }],
    [{ NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1@evil.example" }],
    [{ NODE_ENV: "production", NEXT_PUBLIC_SUPABASE_URL: local }],
    [{ CF_PAGES: "1", ALLOW_LOCAL_BOOTSTRAP: "true" }],
  ])("refuses %o", (env) => {
    expect(() => assertLocalEnvironment([env])).toThrow();
  });

  it("is not reassured by a local value when another source is hosted", () => {
    expect(() =>
      assertLocalEnvironment([{ NEXT_PUBLIC_SUPABASE_URL: local }, { NEXT_PUBLIC_SUPABASE_URL: hosted }]),
    ).toThrow();
  });

  it("resolves DOCKER_CONTEXT before DOCKER_HOST because context takes precedence", () => {
    const inspect = (context?: string) => context === "remote" ? "ssh://user@remote" : "unix:///var/run/docker.sock";
    const host = resolveDockerHost(
      { DOCKER_CONTEXT: "remote", DOCKER_HOST: "unix:///var/run/docker.sock" },
      inspect,
    );
    expect(host).toBe("ssh://user@remote");
    expect(() => assertLocalDockerHost(host)).toThrow();
  });

  it("uses DOCKER_HOST when no explicit context overrides it", () => {
    let inspected = false;
    const inspect = () => {
      inspected = true;
      return "unix:///var/run/docker.sock";
    };
    expect(resolveDockerHost({ DOCKER_HOST: "unix:///custom/docker.sock" }, inspect)).toBe("unix:///custom/docker.sock");
    expect(inspected).toBe(false);
  });

  it("inspects the selected context when neither environment override is set", () => {
    const inspect = (context?: string) => {
      expect(context).toBeUndefined();
      return "unix:///var/run/docker.sock";
    };
    expect(resolveDockerHost({}, inspect)).toBe("unix:///var/run/docker.sock");
  });

  it("refuses a remote Docker daemon", () => {
    expect(() => assertLocalDockerHost("ssh://user@server")).toThrow();
    expect(() => assertLocalDockerHost("tcp://10.0.0.5:2375")).toThrow();
    expect(() => assertLocalDockerHost("unix:///var/run/docker.sock")).not.toThrow();
    expect(() => assertLocalDockerHost("")).toThrow();
  });

  it.each(["setup", "seed", "reset", "trust-device"])("the %s command fails closed against hosted config", (command) => {
    const result = spawnSync(process.execPath, ["scripts/local/bootstrap.mjs", command], {
      encoding: "utf8",
      env: { ...process.env, NEXT_PUBLIC_SUPABASE_URL: hosted },
    });
    expect(result.status).toBe(1);
    expect(result.stderr).toContain("Local-only safety check failed");
  });

  it("only accepts a UUID as a pairing request ID", () => {
    expect(() => approveFirstDeviceSql("x'; DROP TABLE households; --")).toThrow();
    expect(() => approveFirstDeviceSql(undefined as unknown as string)).toThrow();
  });

  it("seeds without creating a device", () => {
    expect(seedSql).not.toContain("household_devices");
  });
});
