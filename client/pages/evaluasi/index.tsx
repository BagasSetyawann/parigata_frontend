import React, { useState, useEffect, useMemo, useCallback } from "react";
import Table from "@/components/table";
import useEvaluasiApi from "@/lib/evaluasiApi";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Search, Save, Loader2 } from "lucide-react";
import { months } from "../../constants";
import { Alert } from "@mui/material";

// Daftar tim (5 tim)
const TIM_LIST = [
  "IPDS",
  "Sosial",
  "Produksi",
  "Distribusi",
  "Harga",
  "Nerwilis",
];

interface MitraData {
  mitraId: number;
  namaLengkap: string;
  posisi: string | null;
  nilaiPerTim: Record<string, number>; // misal { IPDS: 85, Sosial: 90, ... }
  rataRata: number;
}

export default function EvaluasiMitra() {
  const { getEvaluasiBulan, saveEvaluasiBulan } = useEvaluasiApi();

  const [mitraData, setMitraData] = useState<MitraData[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [notification, setNotification] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);
  const [searchTerm, setSearchTerm] = useState("");

  const currentYear = new Date().getFullYear();
  const [selectedYear, setSelectedYear] = useState(currentYear.toString());
  const [selectedMonth, setSelectedMonth] = useState("Januari");

  // Load data
  useEffect(() => {
    let isMounted = true;
    setIsLoading(true);
    setNotification(null);

    const loadData = async () => {
      try {
        const data = await getEvaluasiBulan(selectedMonth, selectedYear);
        console.log("Data dari API:", data);
        if (isMounted) {
          setMitraData(data);
        }
      } catch (err) {
        console.error("Gagal memuat data evaluasi:", err);
        if (isMounted) {
          setNotification({
            type: "error",
            message: "Gagal memuat data dari server.",
          });
        }
      } finally {
        if (isMounted) setIsLoading(false);
      }
    };

    loadData();
    return () => {
      isMounted = false;
    };
  }, [selectedMonth, selectedYear, getEvaluasiBulan]);

  // Handle perubahan nilai suatu tim untuk mitra tertentu
  const handleScoreChange = useCallback(
    (mitraId: number, tim: string, value: string) => {
      setMitraData((prev) =>
        prev.map((mitra) => {
          if (mitra.mitraId === mitraId) {
            const newNilai = value === "" ? 0 : Number(value);
            const newNilaiPerTim = { ...mitra.nilaiPerTim, [tim]: newNilai };

            // Hitung ulang rata-rata (nilai > 0)
            const nilaiAktif = Object.values(newNilaiPerTim).filter(
              (v) => v > 0,
            );
            const newRataRata =
              nilaiAktif.length > 0
                ? Math.round(
                    nilaiAktif.reduce((a, b) => a + b, 0) / nilaiAktif.length,
                  )
                : 0;

            return {
              ...mitra,
              nilaiPerTim: newNilaiPerTim,
              rataRata: newRataRata,
            };
          }
          return mitra;
        }),
      );
    },
    [],
  );

  // Pencarian client-side
  const filteredData = useMemo(() => {
    if (!searchTerm) return mitraData;
    return mitraData.filter((mitra) =>
      mitra.namaLengkap?.toLowerCase().includes(searchTerm.toLowerCase()),
    );
  }, [mitraData, searchTerm]);

  // Fungsi simpan
  const handleSaveEvaluasi = async () => {
    setIsSaving(true);
    setNotification(null);

    try {
      // Konversi data ke format yang diharapkan backend: array { mitraId, tim, nilai }
      const payloadData: { mitraId: number; tim: string; nilai: number }[] = [];
      for (const mitra of mitraData) {
        for (const tim of TIM_LIST) {
          // Tambahkan tanda tanya (?) agar aman jika nilaiPerTim kosong
          const nilai = mitra.nilaiPerTim?.[tim];

          // Hanya kirim ke backend jika nilainya ada (termasuk 0)
          if (nilai !== undefined && nilai !== null) {
            payloadData.push({
              mitraId: mitra.mitraId,
              tim,
              nilai,
            });
          }
        }
      }
      await saveEvaluasiBulan({
        bulan: selectedMonth,
        tahun: selectedYear,
        data: payloadData,
      });

      setNotification({
        type: "success",
        message: `Evaluasi bulan ${selectedMonth} berhasil disimpan!`,
      });
      setTimeout(() => setNotification(null), 3000);
    } catch (err) {
      console.error("Gagal menyimpan:", err);
      setNotification({
        type: "error",
        message: "Gagal menyimpan evaluasi. Silakan coba lagi.",
      });
    } finally {
      setIsSaving(false);
    }
  };

  // Definisi kolom tabel
  const columns = useMemo(() => {
    const timColumns = TIM_LIST.map((tim) => ({
      Header: tim,
      accessor: `nilaiPerTim.${tim}`,
      Cell: ({ row, value }: any) => (
        <div className="flex justify-center">
          <Input
            type="number"
            min="0"
            max="100"
            value={value !== undefined && value !== null ? value : ""}
            onChange={(e) =>
              handleScoreChange(row.original.mitraId, tim, e.target.value)
            }
            placeholder="0"
            className="w-20 h-9 text-center text-sm p-1 font-mono focus:ring-blue-500 bg-gray-50 border-gray-200"
          />
        </div>
      ),
    }));

    return [
      {
        Header: "No.",
        id: "no",
        Cell: ({ row }: any) => (
          <div className="text-center font-medium text-gray-500">
            {row.index + 1}
          </div>
        ),
        width: 50,
      },
      {
        Header: "Nama Lengkap",
        accessor: "namaLengkap",
        Cell: ({ value }: any) => (
          <div className="font-medium text-gray-900">{value}</div>
        ),
      },
      {
        Header: "Posisi",
        accessor: "posisi",
        Cell: ({ value }: any) => (
          <div className="text-gray-600">{value || "-"}</div>
        ),
      },
      ...timColumns,
      {
        Header: "Rata-rata",
        accessor: "rataRata",
        Cell: ({ value }: any) => (
          <div className="text-center font-bold text-blue-600">{value}</div>
        ),
      },
      {
        Header: "Status",
        id: "status",
        Cell: ({ row }: any) => {
          const rata = row.original.rataRata;
          let badgeColor = "bg-gray-100 text-gray-500 border-gray-200";
          let label = "Belum Dinilai";

          if (rata > 0) {
            if (rata >= 90) {
              badgeColor = "bg-green-100 text-green-700 border-green-200";
              label = "Sangat Baik";
            } else if (rata >= 75) {
              badgeColor = "bg-blue-100 text-blue-700 border-blue-200";
              label = "Baik";
            } else {
              badgeColor = "bg-red-100 text-red-700 border-red-200";
              label = "Perlu Perbaikan";
            }
          }

          return (
            <div className="text-center">
              <span
                className={`px-3 py-1 rounded-full text-xs font-bold border shadow-sm ${badgeColor}`}
              >
                {label}
              </span>
            </div>
          );
        },
      },
    ];
  }, [handleScoreChange]);

  return (
    <div className="space-y-6 p-4 md:p-6 bg-gray-50 min-h-screen">
      {notification && (
        <div className="fixed bottom-6 right-6 z-50 animate-in fade-in slide-in-from-bottom-5">
          <Alert
            severity={notification.type}
            variant="filled"
            onClose={() => setNotification(null)}
          >
            {notification.message}
          </Alert>
        </div>
      )}

      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-5 md:p-6">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-6 gap-4 border-b border-gray-100 pb-5">
          <div>
            <h2 className="text-xl font-bold text-gray-800">
              Evaluasi Mitra Bulanan
            </h2>
            <p className="text-sm text-gray-500 mt-1">
              Isi nilai kinerja mitra (0-100) untuk setiap tim.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 w-full md:w-auto">
            <select
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="border border-gray-300 rounded-lg px-3 py-2 text-sm bg-white focus:ring-2 focus:ring-blue-500 outline-none flex-1 md:flex-none"
            >
              {months.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>

            <select
              value={selectedYear}
              onChange={(e) => setSelectedYear(e.target.value)}
              className="border border-gray-300 rounded-lg px-3 py-2 text-sm bg-white focus:ring-2 focus:ring-blue-500 outline-none flex-1 md:flex-none"
            >
              {[currentYear - 1, currentYear, currentYear + 1].map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>

            <Button
              onClick={handleSaveEvaluasi}
              disabled={isSaving || isLoading}
              className="bg-blue-600 hover:bg-blue-700 w-full md:w-auto flex justify-center gap-2 transition-all shadow-sm"
            >
              {isSaving ? (
                <>
                  <Loader2 size={16} className="animate-spin" /> Menyimpan...
                </>
              ) : (
                <>
                  <Save size={16} /> Simpan Data
                </>
              )}
            </Button>
          </div>
        </div>

        <div className="flex justify-between items-center mb-5">
          <div className="relative w-full md:w-80">
            <Search
              className="absolute left-3 top-2.5 text-gray-400"
              size={18}
            />
            <Input
              type="text"
              placeholder="Cari nama mitra..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-10 bg-gray-50 border-gray-200 focus:bg-white transition-colors"
            />
          </div>
        </div>

        <div className="border border-gray-200 rounded-lg overflow-hidden bg-white">
          <Table columns={columns} data={filteredData} isLoading={isLoading} />
        </div>
      </div>
    </div>
  );
}
