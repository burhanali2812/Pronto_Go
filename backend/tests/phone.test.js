import { describe, it, expect } from "vitest";
import { normalizePhone } from "../src/utils/phone.js";

describe("normalizePhone", () => {
  it.each([
    ["03001234567", "+923001234567"],
    ["0300-1234567", "+923001234567"],
    ["3001234567", "+923001234567"],
    ["923001234567", "+923001234567"],
    ["+92 300 1234567", "+923001234567"],
  ])("%s → %s", (input, expected) => {
    expect(normalizePhone(input)).toBe(expected);
  });

  it.each(["", "12345", "04001234567", "0300123456", "+1 555 123 4567", null])("rejects %s", (input) => {
    expect(normalizePhone(input)).toBeNull();
  });
});
