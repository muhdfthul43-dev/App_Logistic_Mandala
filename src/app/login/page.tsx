import Image from "next/image";
import { LoginForm } from "./login-form";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const { next } = await searchParams;
  const redirectTo = next && next.startsWith("/") ? next : "/dashboard";

  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="relative hidden flex-col justify-between overflow-hidden bg-sidebar p-10 text-sidebar-foreground lg:flex">
        <div className="flex items-center gap-3">
          <Image src="/logo-sttm.png" alt="Logo STT Mandala" width={40} height={40} />
          <div>
            <p className="font-display text-base font-semibold">Sistem Logistik</p>
            <p className="text-xs text-sidebar-muted">Sekolah Tinggi Teknologi Mandala</p>
          </div>
        </div>

        <div className="max-w-md">
          <h2 className="font-display text-3xl font-semibold leading-tight">
            Pengajuan barang, rapi dari MAT-001 sampai MAT-004.
          </h2>
          <p className="mt-4 text-sm leading-relaxed text-sidebar-muted">
            Ajukan kebutuhan unit kerja, pantau status verifikasi & persetujuan
            secara real-time, dan lihat rekap laporan per kategori maupun per
            unit kerja — semuanya dalam satu sistem.
          </p>
        </div>

        <p className="text-xs text-sidebar-muted">
          © {new Date().getFullYear()} STT Mandala — Modul Logistik
        </p>

        <div
          aria-hidden
          className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-accent/20 blur-3xl"
        />
      </div>

      <div className="flex items-center justify-center p-6 lg:p-10">
        <div className="w-full max-w-sm">
          <div className="mb-8 flex flex-col items-center gap-3 lg:hidden">
            <Image src="/logo-sttm.png" alt="Logo STT Mandala" width={56} height={56} />
            <div className="text-center">
              <p className="font-display text-lg font-semibold text-ink">Sistem Logistik</p>
              <p className="text-xs text-ink-muted">Sekolah Tinggi Teknologi Mandala</p>
            </div>
          </div>
          <h1 className="mb-1 font-display text-2xl font-semibold text-ink">Selamat datang</h1>
          <p className="mb-6 text-sm text-ink-muted">Masuk untuk mengelola pengajuan barang.</p>
          <LoginForm redirectTo={redirectTo} />
        </div>
      </div>
    </div>
  );
}
