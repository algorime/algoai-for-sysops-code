import { describe, expect, it } from "vite-plus/test";

import { algoaiServerText } from "./algoaiServerText.ts";

describe("algoaiServerText", () => {
  it("names AlgoAI in the server's known sentences, also inside a longer text", () => {
    expect(algoaiServerText("Error: T3 Code could not save the generated audio.")).toBe(
      "Error: AlgoAI for SysOps/DevOps could not save the generated audio.",
    );
    expect(
      algoaiServerText(
        "The provider is rate-limiting usage checks for this account. T3 Code retries on the next refresh.",
      ),
    ).toContain("AlgoAI for SysOps/DevOps retries on the next refresh.");
  });

  it("leaves any other mention of T3 Code alone", () => {
    expect(algoaiServerText("Restart T3 Code on this machine.")).toBe(
      "Restart T3 Code on this machine.",
    );
  });
});
