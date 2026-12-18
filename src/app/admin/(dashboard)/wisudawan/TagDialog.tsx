"use client";

import { useState } from "react";
import { Tag, Loader2, X, Download } from "lucide-react";
import { getFakultasData } from "@/lib/fakultas";
import { parseUrut } from "@/lib/urut";
import { getSetting } from "@/actions/settings";
import TagDocument, { TagData } from "./TagDocument";
import { pdf } from "@react-pdf/renderer";
import { saveAs } from "file-saver";

type Props = {
  data: any[];
  disabled?: boolean;
};

export default function TagDialog({ data, disabled }: Props) {
  const [isOpen, setIsOpen] = useState(false);
  const [selectedFakultas, setSelectedFakultas] = useState("");
  const [isGenerating, setIsGenerating] = useState(false);

  // Ambil daftar fakultas yang unik dari data yang ada
  const fakultasList = Array.from(new Set(data.map((w) => w.fakultas).filter(Boolean))).sort();

  // Hitung jumlah wisudawan terdaftar di fakultas yang dipilih
  const wisudawanTerdaftar = data.filter(
    (w) => w.fakultas === selectedFakultas && w.terdaftar && w.terdaftar !== "false" && w.terdaftar !== "0"
  );
  
  const totalData = wisudawanTerdaftar.length;

  const handleGenerate = async () => {
    if (!selectedFakultas || totalData === 0) return;
    setIsGenerating(true);

    try {
      // Siapkan data
      // Urutkan berdasarkan sesi (Sesi Satu -> Sesi Dua), lalu nomor urut numerik
      const sesiOrder = (s: string | undefined | null) => (s === "Sesi Satu" ? 1 : s === "Sesi Dua" ? 2 : 99);
      const sortedData = [...wisudawanTerdaftar].sort((a, b) => {
        const sDiff = sesiOrder(a.sesi) - sesiOrder(b.sesi);
        if (sDiff !== 0) return sDiff;
        return parseUrut(a.urut) - parseUrut(b.urut);
      });

      // Ambil warna tema dari pengaturan (pakai getSetting langsung per key, sama seperti SlidePptxDialog)
      const getFakultasMeta = (nama: string): { key: string; fallback: string } => {
        const n = (nama || "").toLowerCase().trim();
        if (n.includes('syariah') || n === 'fshi') return { key: 'slide_frame_fak1_warna', fallback: '#475569' }; // Abu-abu
        if (n.includes('tarbiyah') || n === 'ft') return { key: 'slide_frame_fak2_warna', fallback: '#047857' }; // Hijau
        if (n.includes('ekonomi') || n.includes('bisnis') || n === 'febi') return { key: 'slide_frame_fak3_warna', fallback: '#b45309' }; // Emas/Kuning tua
        if (n.includes('ushuluddin') || n.includes('dakwah') || n === 'fud') return { key: 'slide_frame_fak4_warna', fallback: '#78350f' }; // Coklat
        if (n.includes('pasca') || n === 'ps') return { key: 'slide_frame_fak5_warna', fallback: '#8c2e2e' }; // Maroon
        return { key: '', fallback: '#8c2e2e' };
      };

      const { key: warnaKey, fallback: fallbackWarna } = getFakultasMeta(selectedFakultas);
      let warnaFakultas = fallbackWarna;
      if (warnaKey) {
        try {
          const savedWarna = await getSetting(warnaKey, '', true);
          if (savedWarna && savedWarna.trim()) {
            warnaFakultas = savedWarna.trim();
          }
        } catch (e) {
          console.error("Gagal mengambil pengaturan warna tema", e);
        }
      }

      const tagDataList: TagData[] = sortedData.map((w) => {
        const fakData = getFakultasData(w.fakultas);
        return {
          nim: w.nim,
          namaLengkap: w.nama_mahasiswa,
          prodiSingkat: w.prodi_singkat || w.prodi || "-",
          fakultasSingkat: fakData.singkatan,
          nomorUrut: parseUrut(w.urut) !== Number.MAX_SAFE_INTEGER ? parseUrut(w.urut) : 0,
          color: warnaFakultas,
        };
      });

      // Ambil string periode dari data pertama (semua harusnya sama)
      const periode = sortedData.length > 0 && sortedData[0].periode ? sortedData[0].periode : "Periode Aktif";

      // Fetch logo untuk PDF
      let base64Logo = "";
      try {
        const response = await fetch("/logo.png");
        const blob = await response.blob();
        base64Logo = await new Promise<string>((resolve) => {
          const reader = new FileReader();
          reader.onloadend = () => resolve(reader.result as string);
          reader.readAsDataURL(blob);
        });
      } catch (err) {
        console.error("Gagal memuat logo:", err);
      }

      // Kompilasi PDF
      const pdfBlob = await pdf(<TagDocument data={tagDataList} periode={periode} logoBase64={base64Logo} />).toBlob();
      
      // Unduh file
      const fileName = `Label-Nama-Dada_${selectedFakultas.replace(/\s+/g, "-")}.pdf`;
      saveAs(pdfBlob, fileName);
      
      setIsOpen(false);
    } catch (error) {
      console.error("Gagal men-generate PDF:", error);
      alert("Terjadi kesalahan saat memproses PDF.");
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <>
      <button
        onClick={() => setIsOpen(true)}
        disabled={disabled}
        title="Cetak Label Nama Dada"
        className={`flex items-center justify-center gap-1.5 px-3 sm:px-4 h-8 sm:h-10 rounded-lg sm:rounded-xl text-white text-xs sm:text-sm font-normal sm:font-semibold transition-colors whitespace-nowrap ${disabled ? 'bg-slate-400 cursor-not-allowed opacity-50' : 'bg-indigo-600 hover:bg-indigo-700'}`}
      >
        <Tag size={16} />
        Label
      </button>

      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl w-full max-w-md overflow-hidden flex flex-col animate-in zoom-in-95 duration-200">
            {/* Header */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-[var(--color-border)] bg-[var(--color-bg-secondary)]">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-indigo-500/10 text-indigo-500 flex items-center justify-center shrink-0">
                  <Tag size={20} />
                </div>
                <div>
                  <h3 className="font-bold text-[var(--color-text)]">Cetak Label Nama</h3>
                  <p className="text-xs text-[var(--color-text-muted)]">Pilih fakultas untuk digenerate</p>
                </div>
              </div>
              <button
                onClick={() => !isGenerating && setIsOpen(false)}
                className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-[var(--color-border)] text-[var(--color-text-muted)] hover:text-[var(--color-text)] transition-colors"
                disabled={isGenerating}
              >
                <X size={18} />
              </button>
            </div>

            {/* Body */}
            <div className="p-6 space-y-6">
              <div className="space-y-2">
                <label className="text-xs font-bold text-[var(--color-text-muted)] uppercase tracking-wider">
                  Fakultas
                </label>
                <select
                  value={selectedFakultas}
                  onChange={(e) => setSelectedFakultas(e.target.value)}
                  className="w-full h-11 px-4 bg-[var(--color-bg)] border border-[var(--color-border)] rounded-xl text-sm text-[var(--color-text)] focus:ring-2 focus:ring-indigo-500/50 outline-none transition-all appearance-none cursor-pointer"
                  disabled={isGenerating}
                >
                  <option value="">Pilih Fakultas...</option>
                  {fakultasList.map((fak) => (
                    <option key={fak} value={fak}>
                      {fak}
                    </option>
                  ))}
                </select>
              </div>

              {selectedFakultas && (
                <div className="flex flex-col items-center justify-center p-4 bg-indigo-50 dark:bg-indigo-900/10 border border-indigo-100 dark:border-indigo-800/30 rounded-xl">
                  <span className="text-3xl font-black text-indigo-600 dark:text-indigo-400 font-mono tracking-tight">
                    {totalData}
                  </span>
                  <span className="text-xs font-semibold text-indigo-800 dark:text-indigo-300 uppercase tracking-widest mt-1">
                    Wisudawan Terdaftar
                  </span>
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="px-6 py-4 bg-[var(--color-bg-secondary)] border-t border-[var(--color-border)] flex justify-end gap-3">
              <button
                onClick={() => setIsOpen(false)}
                disabled={isGenerating}
                className="px-5 py-2.5 rounded-xl text-sm font-semibold text-[var(--color-text-muted)] hover:bg-[var(--color-border)] hover:text-[var(--color-text)] transition-colors disabled:opacity-50"
              >
                Batal
              </button>
              <button
                onClick={handleGenerate}
                disabled={!selectedFakultas || totalData === 0 || isGenerating}
                className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold transition-all disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isGenerating ? (
                  <>
                    <Loader2 size={16} className="animate-spin" />
                    <span>Memproses...</span>
                  </>
                ) : (
                  <>
                    <Download size={16} />
                    <span>Generate PDF</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
