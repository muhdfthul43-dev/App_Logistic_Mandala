"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { PackagePlus, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { buatPengajuanSusulan } from "../actions";

export function SusulanBanner({ pengajuanId, kekuranganCount }: { pengajuanId: string; kekuranganCount: number }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  function handleBuatSusulan() {
    startTransition(async () => {
      const result = await buatPengajuanSusulan(pengajuanId);
      if (result.error) {
        toast.error(result.error);
      } else if (result.pengajuanId) {
        toast.success("Pengajuan susulan dibuat.");
        router.push(`/pengajuan/${result.pengajuanId}`);
      }
    });
  }

  return (
    <Card className="flex flex-col gap-3 border-warn/30 bg-warn-soft p-4 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <p className="text-sm font-medium text-ink">
          Ada {kekuranganCount} barang yang belum terpenuhi penuh
        </p>
        <p className="text-sm text-ink-muted">
          Buat pengajuan susulan buat sisa kekurangannya — otomatis terisi & tertaut ke pengajuan ini.
        </p>
      </div>
      <Button onClick={handleBuatSusulan} disabled={isPending} className="shrink-0">
        {isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <PackagePlus className="h-4 w-4" />}
        Buat Pengajuan Susulan
      </Button>
    </Card>
  );
}
