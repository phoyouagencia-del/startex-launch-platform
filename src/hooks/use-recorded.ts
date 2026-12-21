import { useQuery } from "@tanstack/react-query";
import { fetchRecordedLesson, fetchRecordedLibrary, recordedKey } from "@/lib/recorded";

export function useRecordedLibrary() {
  return useQuery({
    queryKey: recordedKey,
    queryFn: fetchRecordedLibrary,
    staleTime: 30_000,
  });
}

export function useRecordedLesson(id: string) {
  return useQuery({
    queryKey: ["recorded-lesson", id],
    queryFn: () => fetchRecordedLesson(id),
    enabled: !!id,
  });
}
