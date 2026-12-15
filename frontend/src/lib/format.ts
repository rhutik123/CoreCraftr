export function formatINR(amount: number | string | null | undefined): string {
  const num = typeof amount === 'string' ? parseFloat(amount) : Number(amount ?? 0);
  if (Number.isNaN(num)) return '₹0';
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(num);
}

export function formatDate(iso: string | null | undefined): string {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function compatStatusMeta(status: string | undefined) {
  switch (status) {
    case 'compatible':
      return {
        label: 'Verified Compatible',
        colorClass: 'status-compatible',
        dotClass: 'bg-emerald-500',
      };
    case 'warning':
      return {
        label: 'Attention Needed',
        colorClass: 'status-warning',
        dotClass: 'bg-amber-500',
      };
    case 'incompatible':
      return {
        label: 'Conflict Detected',
        colorClass: 'status-incompatible',
        dotClass: 'bg-rose-500',
      };
    default:
      return {
        label: 'Needs More Info',
        colorClass: 'status-unknown',
        dotClass: 'bg-[var(--blue)]',
      };
  }
}
