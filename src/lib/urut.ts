/**
 * Parse nomor urut (kolom `urut` bertipe text di DB) ke integer secara aman
 * agar comparator `.sort()` tidak pernah menghasilkan `NaN`.
 */
export function parseUrut(value: unknown): number {
  const n = Number.parseInt(String(value ?? '').trim(), 10);
  return Number.isFinite(n) ? n : Number.MAX_SAFE_INTEGER;
}
