export const metricNumber = (num: number) => 
   (num >= 1e9 ? (num / 1e9).toFixed(1) + "B"
  : num >= 1e6 ? (num / 1e6).toFixed(1) + "M"
  : num >= 1e3 ? (num / 1e3).toFixed(1) + "K" 
  : num.toFixed(0));

export const removeDigits = (value: bigint | undefined, digits: number) => {
  const result = Number(value) / 10 ** digits;
  return parseFloat(result.toFixed(2));
};

export const truncateWithDots = (toTruncate: string) => {
  if (toTruncate.length <= 10) return toTruncate;
  return `${toTruncate.slice(0, 5)}...${toTruncate.slice(-5)}`;
};

export const currencyString = (amount: number) => 
  amount.toLocaleString('en-US', {minimumFractionDigits: 2,maximumFractionDigits: 2});

export const formatDate = (isoDate: string) => {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return "N/A";
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
};
