import { describe, it, expect } from "vitest";
import {
  checkAddress,
  checkCnicNumber,
  checkName,
  extractCnicNumbers,
  normalizeCnic,
  runVerificationChecks,
} from "../src/services/verification/documentMatching.js";

// Realistic, slightly noisy Tesseract output from a CNIC front.
const CNIC_OCR = `PAKISTAN National Identity Card
ISLAMIC REPUBLIC OF PAKISTAN
Name
Muhammad Ali Khan
Father Name
Abdul Rehman Khan
Gender Country of Stay
M Pakistan
Identity Number Date of Birth
35202-l234567-1 14.08.1990`;

const BILL_OCR = `ISLAMABAD ELECTRIC SUPPLY COMPANY
NAME & ADDRESS
MUHAMMAD ALI KHAN
SHOP NO 12 STREET 5
G-10 MARKAZ ISLAMABAD
REFERENCE NO 14 11234 1234567 U
UNITS CONSUMED 245`;

describe("CNIC number", () => {
  it("normalises dashed and plain numbers", () => {
    expect(normalizeCnic("35202-1234567-1")).toBe("3520212345671");
    expect(normalizeCnic("3520212345671")).toBe("3520212345671");
    expect(normalizeCnic("35202-123456-1")).toBeNull();
  });

  it("extracts numbers despite OCR confusing 1 with l", () => {
    expect(extractCnicNumbers(CNIC_OCR)).toContain("3520212345671");
  });

  it("does not pick a CNIC out of a longer digit run", () => {
    expect(extractCnicNumbers("ref 99935202123456719")).toEqual([]);
  });

  it("matches, mismatches and reports unreadable", () => {
    expect(checkCnicNumber("3520212345671", CNIC_OCR).status).toBe("MATCH");
    expect(checkCnicNumber("3520212345672", CNIC_OCR).status).toBe("MISMATCH");
    expect(checkCnicNumber("3520212345671", "blurry text only").status).toBe("UNREADABLE");
  });
});

describe("name", () => {
  it("matches the name, case-insensitively", () => {
    expect(checkName("muhammad ali khan", CNIC_OCR).status).toBe("MATCH");
  });

  it("tolerates one OCR character error per word", () => {
    expect(checkName("Muhammad Ali Khan", CNIC_OCR.replace("Muhammad", "Muhamrnad")).status).toBe("MATCH");
  });

  it("rejects a different name", () => {
    const r = checkName("Bilal Ahmed Qureshi", CNIC_OCR);
    expect(r.status).toBe("MISMATCH");
    expect(r.score).toBeLessThan(1);
  });

  it("rejects when only part of the name matches", () => {
    expect(checkName("Muhammad Usman Khan", CNIC_OCR).status).toBe("MISMATCH");
  });
});

describe("address", () => {
  it("matches the shop address against the bill", () => {
    expect(checkAddress("Shop No 12, Street 5, G-10 Markaz, Islamabad", BILL_OCR).status).toBe("MATCH");
  });

  it("requires numbers to match exactly", () => {
    expect(checkAddress("Shop No 18, Street 9, G-10 Markaz, Islamabad", BILL_OCR).status).toBe("MISMATCH");
  });

  it("rejects a different area", () => {
    expect(checkAddress("Shop 4, F-8 Markaz, Islamabad", BILL_OCR).status).toBe("MISMATCH");
  });

  it("rejects an address too short to compare", () => {
    expect(checkAddress("Shop", BILL_OCR).status).toBe("MISMATCH");
  });
});

describe("runVerificationChecks", () => {
  const input = {
    cnicName: "Muhammad Ali Khan",
    cnicNumber: "3520212345671",
    shopAddress: "Shop No 12, Street 5, G-10 Markaz Islamabad",
    cnicDoc: { ocrText: CNIC_OCR, ocrConfidence: 80 },
    billDoc: { ocrText: BILL_OCR, ocrConfidence: 75 },
  };

  it("all match → allMatch true", () => {
    expect(runVerificationChecks(input).allMatch).toBe(true);
  });

  it("low OCR confidence counts as unreadable, never as a match", () => {
    const r = runVerificationChecks({ ...input, cnicDoc: { ...input.cnicDoc, ocrConfidence: 20 } });
    expect(r.allMatch).toBe(false);
    expect(r.checks.cnicNumber.status).toBe("UNREADABLE");
    expect(r.checks.name.status).toBe("UNREADABLE");
  });
});
