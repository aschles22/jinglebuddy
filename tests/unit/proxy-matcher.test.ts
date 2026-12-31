import { describe, expect, it } from "vitest";
import { config } from "../../proxy";

describe("session refresh proxy matcher", () => {
  it("refreshes adult sessions on parent workspace and parent API routes", () => {
    expect(config.matcher).toEqual(expect.arrayContaining([
      "/sign-in",
      "/parent",
      "/parent/:path*",
      "/api/parent/:path*",
      "/api/devices/:path*",
      "/auth/:path*",
      "/api/auth/:path*",
    ]));
  });
});
