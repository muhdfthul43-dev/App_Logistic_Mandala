"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Ban, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { batalkanPengajuan } from "../actions";

export function CancelButton({ pengajuanId }: { pengajuanId: string }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  function handleCancel() {
    if (!confirm("Batalkan pengajuan ini? Tindakan ini tidak bisa diurungkan.")) return;
    startTransition(async () => {
      const result = await batalkanPengajuan(pengajuanId);
      if (result.error) {
        toast.error(result.error);
      } else {
        toast.success("Pengajuan dibatalkan.");
        router.refresh();
      }
    });
  }

  return (
    <Button variant="outline" className="w-full text-bad hover:bg-bad-soft" onClick={handleCancel} disabled={isPending}>
      {isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Ban className="h-4 w-4" />}
      Batalkan Pengajuan
    </Button>
  );
}
