"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { CheckCircle2, XCircle, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { tindakanPengajuan } from "../actions";
import { TAHAP_LABEL, type Tahap } from "@/lib/types";

export function ApprovalActions({ pengajuanId, tahap }: { pengajuanId: string; tahap: Tahap }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [mode, setMode] = useState<"idle" | "tolak">("idle");
  const [catatan, setCatatan] = useState("");

  function handleSetuju() {
    startTransition(async () => {
      const result = await tindakanPengajuan(pengajuanId, "setuju", catatan);
      if (result.error) {
        toast.error(result.error);
      } else {
        toast.success("Pengajuan disetujui pada tahap ini.");
        router.refresh();
      }
    });
  }

  function handleTolak() {
    if (catatan.trim().length < 3) {
      toast.error("Alasan penolakan wajib diisi (minimal 3 karakter).");
      return;
    }
    startTransition(async () => {
      const result = await tindakanPengajuan(pengajuanId, "tolak", catatan);
      if (result.error) {
        toast.error(result.error);
      } else {
        toast.success("Pengajuan ditolak.");
        router.refresh();
      }
    });
  }

  return (
    <Card className="border-accent/30">
      <CardHeader>
        <CardTitle>Tindakan · {tahap}</CardTitle>
        <p className="text-sm text-ink-muted">{TAHAP_LABEL[tahap]} — giliran Anda untuk bertindak.</p>
      </CardHeader>
      <CardContent className="space-y-3 pt-0">
        {mode === "tolak" && (
          <div className="space-y-1.5">
            <Label htmlFor="catatan-tolak" className="text-xs">
              Alasan / catatan
            </Label>
            <Textarea
              id="catatan-tolak"
              value={catatan}
              onChange={(e) => setCatatan(e.target.value)}
              placeholder="Jelaskan alasan penolakan..."
              rows={3}
              autoFocus
            />
          </div>
        )}

        {mode === "idle" ? (
          <div className="flex gap-2">
            <Button className="flex-1" onClick={handleSetuju} disabled={isPending}>
              {isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
              Setujui
            </Button>
            <Button variant="danger" className="flex-1" onClick={() => setMode("tolak")} disabled={isPending}>
              <XCircle className="h-4 w-4" />
              Tolak
            </Button>
          </div>
        ) : (
          <div className="flex gap-2">
            <Button variant="outline" className="flex-1" onClick={() => setMode("idle")} disabled={isPending}>
              Batal
            </Button>
            <Button variant="danger" className="flex-1" onClick={handleTolak} disabled={isPending}>
              {isPending && <Loader2 className="h-4 w-4 animate-spin" />}
              Kirim Penolakan
            </Button>
          </div>
        )}

        <p className="text-xs text-ink-muted">
          Catatan bersifat opsional untuk persetujuan, tapi wajib diisi untuk penolakan.
        </p>
      </CardContent>
    </Card>
  );
}
