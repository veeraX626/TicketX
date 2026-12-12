export function formatCurrency(amount: number): string {
  return `$${amount.toFixed(2)}`;
}

export function formatDateTime(isoString: string): string {
  const date = new Date(isoString);
  return date.toLocaleString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function isEventPast(isoString: string): boolean {
  return new Date(isoString).getTime() <= Date.now();
}
