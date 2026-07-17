import { Check, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { TAHAP_LABEL, TAHAP_URUTAN, type StatusPengajuan, type Tahap } from "@/lib/types";

const STAGE_COLOR: Record<Tahap, { border: string; bg: string; text: string }> = {
  "MAT-001": { border: "border-mat1", bg: "bg-mat1", text: "text-mat1" },
  "MAT-002": { border: "border-mat2", bg: "bg-mat2", text: "text-mat2" },
  "MAT-003": { border: "border-mat3", bg: "bg-mat3", text: "text-mat3" },
  "MAT-004": { border: "border-mat4", bg: "bg-mat4", text: "text-mat4" },
};

/**
 * Timeline horizontal 4 langkah (MAT-001 s.d MAT-004). Tahap yang sudah
 * dilewati ditandai centang, tahap sekarang menyala sesuai warnanya
 * sendiri, tahap yang belum sampai tetap abu-abu. Kalau status ditolak,
 * tahap tempat ia ditolak ditandai silang merah.
 */
export function StageTracker({
  tahapSaatIni,
  status,
  className,
}: {
  tahapSaatIni: Tahap;
  status: StatusPengajuan;
  className?: string;
}) {
  const currentIndex = TAHAP_URUTAN.indexOf(tahapSaatIni);
  const isSelesai = status === "disetujui";
  const isDitolak = status === "ditolak";

  return (
    <div className={cn("flex items-start", className)}>
      {TAHAP_URUTAN.map((tahap, index) => {
        const color = STAGE_COLOR[tahap];
        const isPast = index < currentIndex || (index === currentIndex && isSelesai);
        const isCurrent = index === currentIndex && !isSelesai;
        const isRejectedHere = isCurrent && isDitolak;
        const isLast = index === TAHAP_URUTAN.length - 1;

        return (
          <div key={tahap} className={cn("flex items-center", !isLast && "flex-1")}>
            <div className="flex flex-col items-center gap-2">
              <div
                className={cn(
                  "flex h-9 w-9 items-center justify-center rounded-full border-2 text-sm font-semibold transition-colors",
                  isRejectedHere && "border-bad bg-bad-soft text-bad",
                  !isRejectedHere && isPast && cn(color.bg, "border-transparent text-white"),
                  !isRejectedHere && isCurrent && cn("bg-surface", color.border, color.text),
                  !isRejectedHere && !isPast && !isCurrent && "border-border bg-surface-muted text-ink-muted"
                )}
              >
                {isRejectedHere ? (
                  <X className="h-4 w-4" />
                ) : isPast ? (
                  <Check className="h-4 w-4" />
                ) : (
                  index + 1
                )}
              </div>
              <div className="text-center">
                <p className={cn("text-xs font-semibold", isRejectedHere ? "text-bad" : isPast || isCurrent ? "text-ink" : "text-ink-muted")}>
                  {tahap}
                </p>
                <p className="text-[11px] text-ink-muted">{TAHAP_LABEL[tahap]}</p>
              </div>
            </div>
            {!isLast && (
              <div
                className={cn(
                  "mx-2 mt-[-1.25rem] h-0.5 flex-1 rounded-full",
                  isPast ? "bg-good" : "bg-border"
                )}
              />
            )}
          </div>
        );
      })}
    </div>
  );
}

/** Versi mini buat dipakai di dalam baris tabel — cuma titik-titik kecil. */
export function StageTrackerMini({
  tahapSaatIni,
  status,
}: {
  tahapSaatIni: Tahap;
  status: StatusPengajuan;
}) {
  const currentIndex = TAHAP_URUTAN.indexOf(tahapSaatIni);
  const isSelesai = status === "disetujui";

  return (
    <div className="flex items-center gap-1" title={`${tahapSaatIni} — ${TAHAP_LABEL[tahapSaatIni]}`}>
      {TAHAP_URUTAN.map((tahap, index) => {
        const isPast = index < currentIndex || (index === currentIndex && isSelesai);
        const isCurrent = index === currentIndex && !isSelesai;
        return (
          <span
            key={tahap}
            className={cn(
              "h-1.5 w-5 rounded-full",
              status === "ditolak" && isCurrent
                ? "bg-bad"
                : isPast
                  ? "bg-good"
                  : isCurrent
                    ? "bg-accent"
                    : "bg-border"
            )}
          />
        );
      })}
    </div>
  );
}
