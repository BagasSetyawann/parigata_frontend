import { useCallback } from 'react';
import useAxiosPrivate from "@/hooks/use-axios-private";

export default function useEvaluasiApi() {
  const axiosPrivate = useAxiosPrivate();

  const getEvaluasiBulan = useCallback(async (bulan: string, tahun: string) => {
    const response = await axiosPrivate.get(`/evaluasi`, {
      params: { bulan, tahun },
    });
    return response.data;
  }, [axiosPrivate]);

  const saveEvaluasiBulan = useCallback(async (payload: {
    bulan: string;
    tahun: string;
    data: Array<{ mitraId: number; tim: string; nilai: number }>;
  }) => {
    const response = await axiosPrivate.post(`/evaluasi`, payload);
    return response.data;
  }, [axiosPrivate]);

  return { getEvaluasiBulan, saveEvaluasiBulan };
}