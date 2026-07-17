"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireUser } from "@/lib/permissions";
import type { Role } from "@/lib/types";

export type ActionResult = { error: string | null };

export async function ubahRolePengguna(userId: string, role: Role): Promise<ActionResult> {
  const admin = await requireUser(["admin"]);
  const supabase = await createClient();

  if (userId === admin.id && role !== "admin") {
    return { error: "Anda tidak bisa mencabut role admin dari akun sendiri." };
  }

  const { error } = await supabase.from("profiles").update({ role }).eq("id", userId);
  if (error) return { error: error.message };

  revalidatePath("/pengguna");
  return { error: null };
}

export async function ubahUnitKerjaPengguna(userId: string, unitKerjaId: string): Promise<ActionResult> {
  await requireUser(["admin"]);
  const supabase = await createClient();

  const { error } = await supabase.from("profiles").update({ unit_kerja_id: unitKerjaId }).eq("id", userId);
  if (error) return { error: error.message };

  revalidatePath("/pengguna");
  return { error: null };
}
