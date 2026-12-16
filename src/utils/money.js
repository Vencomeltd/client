// "1,200" for whole pounds, "12,345.50" when there are pence.
export const amountText = (value) => {
  const n = Number(value) || 0;
  return n.toLocaleString("en-GB", { minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2 });
};
