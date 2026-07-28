import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { FormTransaksi } from "./form-transaksi";

export default async function FormPage({
  searchParams,
}: {
  searchParams: Promise<{ id?: string }>;
}) {
  const { id } = await searchParams;
  const supabase = await createClient();

  // Load master barang untuk autofill
  const { data: masterBarang } = await supabase
    .from("master_barang")
    .select("*")
    .eq("aktif", true)
    .order("kode_barang", { ascending: true });

  let initialData = null;

  if (id) {
    const { data: pengajuan, error } = await supabase
      .from("pengajuan")
      .select(`
        *,
        items:pengajuan_item(*)
      `)
      .eq("id", id)
      .single();

    if (error || !pengajuan) {
      redirect("/dashboard");
    }
    initialData = pengajuan;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-semibold tracking-tight">
          {id ? "Edit Transaksi" : "Transaksi Baru"}
        </h1>
        <p className="text-sm text-ink-muted">
          {id ? `Mengedit dokumen ${initialData?.nomor_pengajuan}` : "Buat dokumen pengajuan baru."}
        </p>
      </div>

      <FormTransaksi 
        initialData={initialData} 
        masterBarang={masterBarang || []} 
      />
    </div>
  );
}
