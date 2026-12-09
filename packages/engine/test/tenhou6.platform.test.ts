import { describe, expect, it } from "vitest";
import { platformOf } from "../src/ingest/tenhou6.ts";

describe("platformOf", () => {
  it("tells Tenhou and Mahjong Soul refs from others", () => {
    expect(platformOf("2026110704gm-0001-0000-7d66651a")).toBe("tenhou");
    expect(platformOf("261127-a2ac0472-c5c5-40fe-bc2d-17c6562e7b57")).toBe("majsoul");
    expect(platformOf("my game")).toBe("other");
    expect(platformOf(undefined)).toBe("other");
  });
});
