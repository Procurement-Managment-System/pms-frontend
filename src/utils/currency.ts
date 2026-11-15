const ugxNumber = new Intl.NumberFormat('en-UG', { maximumFractionDigits: 0 });

export function formatUGX(value: number) {
  return `UGX ${ugxNumber.format(value)}`;
}
