"use client";

import { useState, useMemo, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Trophy, Plus, Minus, Save, Loader2, CheckCircle2 } from "lucide-react";
import { getFakultasData } from "@/lib/fakultas";
import { parsePrestasiOrg, type PrestasiOrgData } from "@/lib/prestasiOrg";
import { savePrestasiOrganisasi } from "@/actions/prestasiOrganisasi";
import { useToast } from "@/components/ui/Toast";

type WisudawanData = any;

const hasValue = (val: unknown) => {
  const s = String(val ?? "").trim();
  return s !== "" && s !== "-";
};

function buildInitialSelection(data: WisudawanData[]): Record<string, PrestasiOrgData> {
  const map: Record<string, PrestasiOrgData> = {};
  for (const w of data) {
    const parsed = parsePrestasiOrg(w.prestasi_org);
    if (parsed) {
      map[w.nim] = {
        ormawa: parsed.ormawa || String(w.ormawa ?? "").trim(),
        jabatan: parsed.jabatan || String(w.jabatan_dalam_ormawa ?? "").trim(),
      };
    }
  }
  return map;
}

export default function PrestasiOrganisasiView({
  data,
  periode,
  role,
}: {
  data: WisudawanData[];
  periode: string;
  role?: string;
}) {
  const router = useRouter();
  const { showToast } = useToast();
  const canEdit = role !== "admin_unit";

  const [selectedMap, setSelectedMap] = useState<Record<string, PrestasiOrgData>>(() =>
    buildInitialSelection(data)
  );
  const [savedSnapshot, setSavedSnapshot] = useState<string>(() =>
    JSON.stringify(buildInitialSelection(data))
  );
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    const initial = buildInitialSelection(data);
    setSelectedMap(initial);
    setSavedSnapshot(JSON.stringify(initial));
  }, [data]);

  const isDirty = useMemo(() => {
    const sortKeys = (obj: Record<string, PrestasiOrgData>) =>
      JSON.stringify(
        Object.keys(obj)
          .sort()
          .reduce<Record<string, PrestasiOrgData>>((acc, k) => {
            acc[k] = obj[k];
            return acc;
          }, {})
      );
    return sortKeys(selectedMap) !== sortKeys(JSON.parse(savedSnapshot || "{}"));
  }, [selectedMap, savedSnapshot]);

  const orgList = useMemo(() => {
    return data
      .filter((w) => hasValue(w.ormawa) || hasValue(w.jabatan_dalam_ormawa) || Boolean(selectedMap[w.nim]))
      .sort((a, b) => {
        const aSelected = Boolean(selectedMap[a.nim]);
        const bSelected = Boolean(selectedMap[b.nim]);
        if (aSelected !== bSelected) return aSelected ? -1 : 1;

        const ormawaA = (selectedMap[a.nim]?.ormawa ?? String(a.ormawa ?? "")).trim();
        const ormawaB = (selectedMap[b.nim]?.ormawa ?? String(b.ormawa ?? "")).trim();
        const ormawaDiff = ormawaA.localeCompare(ormawaB, "id", { sensitivity: "base" });
        if (ormawaDiff !== 0) return ormawaDiff;

        const jabA = (selectedMap[a.nim]?.jabatan ?? String(a.jabatan_dalam_ormawa ?? "")).trim();
        const jabB = (selectedMap[b.nim]?.jabatan ?? String(b.jabatan_dalam_ormawa ?? "")).trim();
        const jabDiff = jabA.localeCompare(jabB, "id", { sensitivity: "base" });
        if (jabDiff !== 0) return jabDiff;

        return String(a.nama_mahasiswa || "").localeCompare(String(b.nama_mahasiswa || ""), "id", {
          sensitivity: "base",
        });
      });
  }, [data, selectedMap]);

  const selectedCount = Object.keys(selectedMap).length;

  const handleAdd = (w: WisudawanData) => {
    if (!canEdit) return;
    setSelectedMap((prev) => ({
      ...prev,
      [w.nim]: {
        ormawa: hasValue(w.ormawa) ? String(w.ormawa).trim() : "",
        jabatan: hasValue(w.jabatan_dalam_ormawa) ? String(w.jabatan_dalam_ormawa).trim() : "",
      },
    }));
  };

  const handleRemove = (nim: string) => {
    if (!canEdit) return;
    setSelectedMap((prev) => {
      if (!prev[nim]) return prev;
      const next = { ...prev };
      delete next[nim];
      return next;
    });
  };

  const handleSave = async () => {
    if (!canEdit || isSaving) return;
    setIsSaving(true);
    try {
      const payload = Object.entries(selectedMap).map(([nim, val]) => ({
        nim,
        ormawa: val.ormawa,
        jabatan: val.jabatan,
      }));
      const res = await savePrestasiOrganisasi(periode, payload);
      if (res.success) {
        setSavedSnapshot(JSON.stringify(selectedMap));
        showToast(`✓ ${payload.length} data organisasi disimpan ke prestasi_org.`, "success");
        router.refresh();
      } else {
        showToast(res.error || "Gagal menyimpan data organisasi.", "error");
      }
    } catch {
      showToast("Terjadi kesalahan saat menyimpan.", "error");
    } finally {
      setIsSaving(false);
    }
  };

  if (orgList.length === 0) {
    return (
      <div className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl overflow-hidden p-8 flex flex-col items-center justify-center min-h-[300px]">
        <Trophy size={48} className="text-[var(--color-text-muted)] opacity-20 mb-4" />
        <p className="text-[var(--color-text-muted)] font-medium text-sm">
          Data pengalaman organisasi belum tersedia.
        </p>
      </div>
    );
  }

  return (
    <div className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl overflow-hidden">
      <div className="px-5 py-4 border-b border-[var(--color-border)] bg-[var(--color-bg-secondary)] flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 flex-wrap">
          <Trophy size={16} className="text-emerald-600 dark:text-emerald-400" />
          <h2 className="text-sm font-bold text-[var(--color-text)]">Daftar Pengalaman Organisasi</h2>
          <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400">
            {selectedCount} Dipilih
          </span>
          <span className="text-xs font-medium text-[var(--color-text-muted)]">
            dari {orgList.length} Mahasiswa
          </span>
        </div>

        {canEdit && (
          <button
            onClick={handleSave}
            disabled={isSaving || !isDirty}
            className={`flex items-center gap-1.5 px-4 h-9 rounded-lg text-xs font-bold transition-colors ${
              isDirty
                ? "bg-emerald-600 hover:bg-emerald-700 text-white"
                : "bg-[var(--color-bg)] text-[var(--color-text-muted)] border border-[var(--color-border)] cursor-not-allowed opacity-60"
            }`}
          >
            {isSaving ? (
              <Loader2 size={14} className="animate-spin" />
            ) : isDirty ? (
              <Save size={14} />
            ) : (
              <CheckCircle2 size={14} />
            )}
            {isSaving ? "Menyimpan..." : isDirty ? "Save" : "Tersimpan"}
          </button>
        )}
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead className="text-xs text-[var(--color-text-subtle)] bg-[var(--color-bg)] border-b border-[var(--color-border)]">
            <tr>
              <th className="px-4 py-3 font-semibold w-12 text-center">No</th>
              <th className="px-4 py-3 font-semibold whitespace-nowrap">NIM</th>
              <th className="px-4 py-3 font-semibold whitespace-nowrap">Nama Lengkap</th>
              <th className="px-4 py-3 font-semibold whitespace-nowrap">Fakultas / Prodi</th>
              <th className="px-4 py-3 font-semibold whitespace-nowrap">Ormawa</th>
              <th className="px-4 py-3 font-semibold whitespace-nowrap">Jabatan</th>
              {canEdit && <th className="px-4 py-3 font-semibold text-center w-24">Aksi</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--color-border)]">
            {orgList.map((w, idx) => {
              const fakData = getFakultasData(w.fakultas);
              const isSelected = Boolean(selectedMap[w.nim]);
              return (
                <tr
                  key={w.nim || idx}
                  className={`transition-colors ${
                    isSelected
                      ? "bg-emerald-50/90 dark:bg-emerald-950/30 hover:bg-emerald-100/70 dark:hover:bg-emerald-950/45"
                      : "hover:bg-[var(--color-bg-secondary)]/50"
                  }`}
                >
                  <td className="px-4 py-3 text-center font-mono text-[var(--color-text-muted)]">
                    <span className={isSelected ? "font-bold text-emerald-700 dark:text-emerald-400" : ""}>
                      {idx + 1}
                    </span>
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-[var(--color-text-muted)] whitespace-nowrap">
                    {w.nim}
                  </td>
                  <td className="px-4 py-3 font-semibold text-[var(--color-text)] whitespace-nowrap">
                    <div className="flex items-center gap-2">
                      <span>{w.nama_gelar || w.nama_mahasiswa}</span>
                      {isSelected && (
                        <span className="px-1.5 py-0.5 text-[10px] font-bold rounded bg-emerald-600 text-white">
                          Sertifikat
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    <div className="flex items-center gap-2">
                      <span className={`px-2 py-0.5 text-[10px] font-bold rounded border ${fakData.colorClass}`}>
                        {fakData.singkatan}
                      </span>
                      <span className="text-xs text-[var(--color-text-muted)]">{w.prodi || "-"}</span>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-[var(--color-text)] font-medium">
                    {hasValue(w.ormawa) ? w.ormawa : "-"}
                  </td>
                  <td className="px-4 py-3 text-[var(--color-text-muted)]">
                    {hasValue(w.jabatan_dalam_ormawa) ? w.jabatan_dalam_ormawa : "-"}
                  </td>
                  {canEdit && (
                    <td className="px-4 py-3 text-center">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleAdd(w)}
                          disabled={isSelected}
                          title="Tambah ke daftar sertifikat"
                          className={`p-1.5 rounded-lg border transition-colors ${
                            isSelected
                              ? "bg-emerald-600 text-white border-emerald-600 cursor-default"
                              : "bg-[var(--color-bg)] text-emerald-600 border-[var(--color-border)] hover:bg-emerald-50 dark:hover:bg-emerald-900/30"
                          }`}
                        >
                          <Plus size={14} />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRemove(w.nim)}
                          disabled={!isSelected}
                          title="Keluarkan dari daftar sertifikat"
                          className={`p-1.5 rounded-lg border transition-colors ${
                            !isSelected
                              ? "bg-[var(--color-bg)] text-[var(--color-text-muted)] border-[var(--color-border)] opacity-40 cursor-not-allowed"
                              : "bg-[var(--color-bg)] text-red-600 border-red-200 hover:bg-red-50 dark:border-red-800/40 dark:hover:bg-red-900/30"
                          }`}
                        >
                          <Minus size={14} />
                        </button>
                      </div>
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
