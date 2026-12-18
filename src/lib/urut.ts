/**
 * Parse nomor urut (contoh: "141", "141-A", "141-B") menjadi angka dasar dan akhiran sisipan.
 */
function splitUrut(value: unknown): { num: number; suffix: string } {
  const raw = String(value ?? '').trim();
  const match = raw.match(/^(\d+)(?:[-\s]*(.+))?$/);
  if (!match) {
    return { num: Number.MAX_SAFE_INTEGER, suffix: '' };
  }
  const num = Number.parseInt(match[1], 10);
  const suffix = (match[2] ?? '').trim().toUpperCase();
  return {
    num: Number.isFinite(num) ? num : Number.MAX_SAFE_INTEGER,
    suffix,
  };
}

/**
 * Parse nomor urut ke integer dasar secara aman (tidak pernah NaN).
 */
export function parseUrut(value: unknown): number {
  return splitUrut(value).num;
}

/**
 * Comparator sorting nomor urut agar sisipan berurutan:
 * 141 -> 141-A -> 141-B -> 142
 */
export function compareUrut(a: unknown, b: unknown): number {
  const pa = splitUrut(a);
  const pb = splitUrut(b);
  if (pa.num !== pb.num) return pa.num - pb.num;
  if (pa.suffix === pb.suffix) return 0;
  if (!pa.suffix) return -1;
  if (!pb.suffix) return 1;
  return pa.suffix.localeCompare(pb.suffix, undefined, { numeric: true });
}

/**
 * Format angka urut dengan padding 3 digit di bagian angka depan (mis. 5 -> "005", "141-A" -> "141-A", "5-A" -> "005-A").
 */
export function formatUrutPad(value: unknown): string {
  const raw = String(value ?? '').trim();
  const match = raw.match(/^(\d+)(.*)$/);
  if (!match) return raw || '000';
  return match[1].padStart(3, '0') + match[2];
}
