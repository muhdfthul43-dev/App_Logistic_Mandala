import "server-only";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { Profile, Role } from "@/lib/types";

export class UnauthorizedError extends Error {}

/**
 * Ambil user + profile (nama, role, unit kerja) yang sedang login.
 * Lempar UnauthorizedError kalau belum login, atau kalau `allowedRoles`
 * diisi dan role user tidak termasuk di dalamnya. Ini lapisan pertahanan
 * kedua di balik proxy.ts — proxy hanya mengecek ada/tidaknya sesi, ini
 * yang mengecek betulan siapa usernya & apa yang boleh dia lakukan.
 */
export async function requireUser(allowedRoles?: Role[]): Promise<Profile> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    throw new UnauthorizedError("Sesi tidak ditemukan. Silakan masuk kembali.");
  }

  const { data: profile, error } = await supabase
    .from("profiles")
    .select("*, unit_kerja:unit_kerja_id(*)")
    .eq("id", user.id)
    .single();

  if (error || !profile) {
    throw new UnauthorizedError("Profil pengguna tidak ditemukan.");
  }

  if (allowedRoles && !allowedRoles.includes(profile.role)) {
    throw new UnauthorizedError("Anda tidak memiliki akses untuk melakukan aksi ini.");
  }

  return profile as Profile;
}

/**
 * Versi untuk dipakai di Server Component halaman (bukan Server Action) —
 * kalau belum login/tidak berhak, langsung redirect alih-alih melempar
 * error yang perlu ditangkap manual.
 */
export async function requireUserOrRedirect(allowedRoles?: Role[]): Promise<Profile> {
  try {
    return await requireUser(allowedRoles);
  } catch {
    redirect("/login");
  }
}
