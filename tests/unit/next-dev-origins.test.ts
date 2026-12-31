import { describe, expect, it } from "vitest";
import nextConfig from "../../next.config";

describe("Next.js development origins", () => {
  it("allows only the two supported loopback hostnames for HMR and dev assets", () => {
    expect(nextConfig.allowedDevOrigins).toEqual(["localhost", "127.0.0.1"]);
  });
});
