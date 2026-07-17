"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableHeader, TableRow, TableHead, TableBody, TableCell } from "@/components/ui/table";
import { ROLE_LABEL, type Profile, type Role, type UnitKerja } from "@/lib/types";
import { ubahRolePengguna, ubahUnitKerjaPengguna } from "./actions";

const ROLES: Role[] = ["pemohon", "staff_logistik", "pimpinan", "admin"];

export function PenggunaTable({ profiles, unitKerjaList }: { profiles: Profile[]; unitKerjaList: UnitKerja[] }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  function handleRoleChange(userId: string, role: Role) {
    startTransition(async () => {
      const result = await ubahRolePengguna(userId, role);
      if (result.error) toast.error(result.error);
      else {
        toast.success("Role diperbarui.");
        router.refresh();
      }
    });
  }

  function handleUnitChange(userId: string, unitKerjaId: string) {
    startTransition(async () => {
      const result = await ubahUnitKerjaPengguna(userId, unitKerjaId);
      if (result.error) toast.error(result.error);
      else {
        toast.success("Unit kerja diperbarui.");
        router.refresh();
      }
    });
  }

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Nama</TableHead>
          <TableHead>Role</TableHead>
          <TableHead>Unit Kerja</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {profiles.map((p) => (
          <TableRow key={p.id}>
            <TableCell className="font-medium">{p.full_name}</TableCell>
            <TableCell>
              <Select
                value={p.role}
                onValueChange={(v) => handleRoleChange(p.id, v as Role)}
                disabled={isPending}
              >
                <SelectTrigger className="w-44">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {ROLES.map((r) => (
                    <SelectItem key={r} value={r}>
                      {ROLE_LABEL[r]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </TableCell>
            <TableCell>
              <Select
                value={p.unit_kerja_id ?? undefined}
                onValueChange={(v) => handleUnitChange(p.id, v)}
                disabled={isPending}
              >
                <SelectTrigger className="w-52">
                  <SelectValue placeholder="Belum diatur" />
                </SelectTrigger>
                <SelectContent>
                  {unitKerjaList.map((u) => (
                    <SelectItem key={u.id} value={u.id}>
                      {u.nama}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
