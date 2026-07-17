import { Badge } from "@/components/ui/badge";
import { STATUS_LABEL, TAHAP_LABEL, type StatusPengajuan, type Tahap } from "@/lib/types";

const VARIANT: Record<StatusPengajuan, "warn" | "good" | "bad"> = {
  berjalan: "warn",
  disetujui: "good",
  ditolak: "bad",
};

export function StatusBadge({ status }: { status: StatusPengajuan }) {
  return <Badge variant={VARIANT[status]}>{STATUS_LABEL[status]}</Badge>;
}

const TAHAP_VARIANT: Record<Tahap, "mat1" | "mat2" | "mat3" | "mat4"> = {
  "MAT-001": "mat1",
  "MAT-002": "mat2",
  "MAT-003": "mat3",
  "MAT-004": "mat4",
};

export function TahapBadge({ tahap }: { tahap: Tahap }) {
  return (
    <Badge variant={TAHAP_VARIANT[tahap]}>
      {tahap} · {TAHAP_LABEL[tahap]}
    </Badge>
  );
}
