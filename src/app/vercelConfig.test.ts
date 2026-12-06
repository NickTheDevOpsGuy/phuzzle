import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("vercel.json", () => {
  const cfg = JSON.parse(readFileSync("vercel.json", "utf8")) as {
    rewrites: Array<{ source: string; destination: string }>;
  };

  it("does not rewrite /assets/* to the SPA shell (stale hashed images must 404)", () => {
    const re = new RegExp(`^${cfg.rewrites[0].source}$`);
    expect(re.test("/assets/puzzle-abc123.jpg")).toBe(false);
    expect(re.test("/play")).toBe(true);
  });
});
