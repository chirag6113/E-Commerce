const whole = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 });
const fractional = new Intl.NumberFormat("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** 12900 → "₹129", 12950 → "₹129.50", 12345600 → "₹1,23,456". */
export function formatINR(paise: number): string {
  const rupees = paise / 100;
  return `₹${paise % 100 === 0 ? whole.format(rupees) : fractional.format(rupees)}`;
}

export function rupeesToPaise(rupees: number): number {
  return Math.round(rupees * 100);
}
