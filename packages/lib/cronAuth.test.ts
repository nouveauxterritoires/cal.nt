import { afterEach, describe, expect, it, vi } from "vitest";

import { isCronRequestAuthorized } from "./cronAuth";

describe("isCronRequestAuthorized", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("accepts the configured API key and bearer secret", () => {
    vi.stubEnv("CRON_API_KEY", "key");
    vi.stubEnv("CRON_SECRET", "secret");
    expect(isCronRequestAuthorized("key")).toBe(true);
    expect(isCronRequestAuthorized("Bearer secret")).toBe(true);
  });

  it("rejects a wrong or missing credential", () => {
    vi.stubEnv("CRON_API_KEY", "key");
    vi.stubEnv("CRON_SECRET", "secret");
    for (const credential of ["nope", "secret", "Bearer key", "", null, undefined]) {
      expect(isCronRequestAuthorized(credential)).toBe(false);
    }
  });

  it("fails closed when the secrets are unset or empty", () => {
    for (const value of [undefined, ""]) {
      vi.stubEnv("CRON_API_KEY", value);
      vi.stubEnv("CRON_SECRET", value);
      for (const credential of ["", "undefined", "Bearer undefined", "Bearer ", "Bearer"]) {
        expect(isCronRequestAuthorized(credential)).toBe(false);
      }
    }
  });
});
