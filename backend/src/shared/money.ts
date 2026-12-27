const MILLIMES_PER_DINAR = 1000;

export function assertMillimes(amount: number): number {
  if (!Number.isInteger(amount)) {
    throw new Error("Un montant doit être un entier en millimes.");
  }
  return amount;
}

export function dinarsToMillimes(dinars: number): number {
  if (!Number.isFinite(dinars)) {
    throw new Error("Montant en dinars invalide.");
  }
  return assertMillimes(Math.round(dinars * MILLIMES_PER_DINAR));
}

export function millimesToDinars(millimes: number): number {
  return assertMillimes(millimes) / MILLIMES_PER_DINAR;
}

export function formatDt(millimes: number): string {
  const value = millimesToDinars(millimes);
  return `${value.toLocaleString("fr-TN", {
    minimumFractionDigits: 3,
    maximumFractionDigits: 3,
  })} DT`;
}

export function addMillimes(...amounts: number[]): number {
  return amounts.reduce((sum, amount) => sum + assertMillimes(amount), 0);
}

export function subtractMillimes(left: number, right: number): number {
  return assertMillimes(left) - assertMillimes(right);
}
