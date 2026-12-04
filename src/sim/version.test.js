import { describe, expect, it } from "vitest";
import { SIM_VERSION } from "./version.js";

describe("SIM_VERSION", () => {
  it("is a valid x.y.z version string", () => {
    expect(typeof SIM_VERSION).toBe("string");
    expect(SIM_VERSION).toMatch(/^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/);
  });
});
