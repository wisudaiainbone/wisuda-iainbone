'use server';

import { revalidatePath } from 'next/cache';
import { getAdminSession } from '@/actions/adminAuth';
import { redis, invalidateAllDashboardCache } from '@/lib/redis';
import type { PrestasiOrgData } from '@/lib/prestasiOrg';

export interface SavePrestasiOrgItem extends PrestasiOrgData {
  nim: string;
}

/**
 * Simpan daftar mahasiswa terpilih untuk sertifikat organisasi ke kolom `prestasi_org` (JSONB).
 * Mahasiswa Terdaftar pada periode tersebut yang tidak ada di `selectedItems` akan di-reset menjadi `null`.
 */
export async function savePrestasiOrganisasi(periode: string, selectedItems: SavePrestasiOrgItem[]) {
  try {
    const admin = await getAdminSession();
    if (!admin || admin.role === 'admin_unit') {
      return { success: false, error: 'Akses ditolak.' };
    }

    if (!periode) {
      return { success: false, error: 'Periode tidak ditemukan.' };
    }

    const { createSupabaseAdminClient } = await import('@/lib/supabase-server');
    const supabaseAdmin = await createSupabaseAdminClient();

    // 1. Reset prestasi_org untuk seluruh wisudawan Terdaftar di periode aktif
    const { error: resetError } = await supabaseAdmin
      .from('wisudawan')
      .update({ prestasi_org: null })
      .eq('periode', periode)
      .eq('status', 'Terdaftar');

    if (resetError) {
      return { success: false, error: 'Gagal mereset data lama: ' + resetError.message };
    }

    // 2. Simpan data terpilih dalam format JSON { ormawa, jabatan }
    const BATCH_SIZE = 50;
    for (let i = 0; i < selectedItems.length; i += BATCH_SIZE) {
      const batch = selectedItems.slice(i, i + BATCH_SIZE);
      const results = await Promise.all(
        batch.map((item) =>
          supabaseAdmin
            .from('wisudawan')
            .update({
              prestasi_org: {
                ormawa: item.ormawa,
                jabatan: item.jabatan,
              },
            })
            .eq('nim', item.nim)
            .eq('periode', periode)
        )
      );

      const failed = results.find((r) => r.error);
      if (failed?.error) {
        return { success: false, error: 'Gagal menyimpan sebagian data: ' + failed.error.message };
      }
    }

    // 3. Invalidasi cache Redis & Next.js
    try {
      if (selectedItems.length > 0) {
        const pipeline = redis.pipeline();
        for (const item of selectedItems) {
          pipeline.del(`wisudawan:${item.nim}`);
        }
        await pipeline.exec();
      }
      await invalidateAllDashboardCache();
    } catch (redisErr) {
      console.error('Redis error (non-fatal):', redisErr);
    }

    revalidatePath('/admin/prestasi');
    return { success: true, count: selectedItems.length };
  } catch (err: any) {
    console.error('savePrestasiOrganisasi error:', err);
    return { success: false, error: err.message || 'Terjadi kesalahan saat menyimpan.' };
  }
}
