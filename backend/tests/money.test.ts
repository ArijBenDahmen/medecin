import { describe, expect, it } from "vitest";
import {
  addMillimes,
  dinarsToMillimes,
  formatDt,
  millimesToDinars,
  subtractMillimes,
} from "../src/shared/money.js";

describe("montants en millimes", () => {
  it("convertit 60 dinars en 60000 millimes", () => {
    expect(dinarsToMillimes(60)).toBe(60000);
  });

  it("conserve 3 décimales pour 12,345 DT", () => {
    expect(dinarsToMillimes(12.345)).toBe(12345);
    expect(millimesToDinars(12345)).toBe(12.345);
  });

  it("refuse un montant non entier", () => {
    expect(() => addMillimes(10.5)).toThrow(/millimes/);
  });

  it("calcule un solde simple sans flottants", () => {
    const billed = 85500;
    const paid = 60000;
    expect(subtractMillimes(billed, paid)).toBe(25500);
  });

  it("affiche un montant en DT à 3 décimales", () => {
    const label = formatDt(60000);
    expect(label.endsWith(" DT")).toBe(true);
    expect(label).toMatch(/60[,.]000 DT/);
  });
});
