export interface PrestasiOrgData {
  ormawa: string;
  jabatan: string;
}

/**
 * Parse kolom `prestasi_org` (JSONB/JSON string/plain string) menjadi `{ ormawa, jabatan } | null`.
 */
export function parsePrestasiOrg(value: unknown): PrestasiOrgData | null {
  if (!value) return null;

  if (typeof value === 'object' && !Array.isArray(value)) {
    const obj = value as Record<string, unknown>;
    const ormawa = String(obj.ormawa ?? '').trim();
    const jabatan = String(obj.jabatan ?? '').trim();
    if (!ormawa && !jabatan) return null;
    return { ormawa, jabatan };
  }

  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (!trimmed || trimmed === '-' || trimmed === 'null') return null;

    if (trimmed.startsWith('{')) {
      try {
        const parsed = JSON.parse(trimmed) as Record<string, unknown>;
        const ormawa = String(parsed.ormawa ?? '').trim();
        const jabatan = String(parsed.jabatan ?? '').trim();
        if (!ormawa && !jabatan) return null;
        return { ormawa, jabatan };
      } catch {
        // Fallback jika bukan JSON valid
      }
    }

    return { ormawa: trimmed, jabatan: '' };
  }

  return null;
}
