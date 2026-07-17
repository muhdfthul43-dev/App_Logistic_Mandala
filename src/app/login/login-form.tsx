"use client";

import { useActionState, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { login, register, type AuthResult } from "./actions";

const initialState: AuthResult = { error: null };

export function LoginForm({ redirectTo }: { redirectTo: string }) {
  const [tab, setTab] = useState<"masuk" | "daftar">("masuk");
  const router = useRouter();

  const [loginState, loginAction, loginPending] = useActionState(async (_prev: AuthResult, formData: FormData) => {
    const result = await login(formData);
    if (!result.error) {
      router.replace(redirectTo);
      router.refresh();
    }
    return result;
  }, initialState);

  const [registerState, registerAction, registerPending] = useActionState(
    async (_prev: AuthResult, formData: FormData) => {
      const result = await register(formData);
      if (!result.error) {
        router.replace(redirectTo);
        router.refresh();
      }
      return result;
    },
    initialState
  );

  return (
    <div>
      <div className="mb-6 flex rounded-lg bg-surface-muted p-1">
        <button
          type="button"
          onClick={() => setTab("masuk")}
          className={`flex-1 rounded-md py-2 text-sm font-medium transition-colors ${
            tab === "masuk" ? "bg-surface text-ink shadow-sm" : "text-ink-muted"
          }`}
        >
          Masuk
        </button>
        <button
          type="button"
          onClick={() => setTab("daftar")}
          className={`flex-1 rounded-md py-2 text-sm font-medium transition-colors ${
            tab === "daftar" ? "bg-surface text-ink shadow-sm" : "text-ink-muted"
          }`}
        >
          Daftar
        </button>
      </div>

      {tab === "masuk" ? (
        <form action={loginAction} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="email">Email</Label>
            <Input id="email" name="email" type="email" placeholder="nama@sttmandala.ac.id" required />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="password">Kata Sandi</Label>
            <Input id="password" name="password" type="password" required />
          </div>
          {loginState.error && <p className="text-sm text-bad">{loginState.error}</p>}
          <Button type="submit" className="w-full" disabled={loginPending}>
            {loginPending && <Loader2 className="h-4 w-4 animate-spin" />}
            Masuk
          </Button>
        </form>
      ) : (
        <form action={registerAction} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="full_name">Nama Lengkap</Label>
            <Input id="full_name" name="full_name" placeholder="Nama sesuai identitas" required />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="reg_email">Email</Label>
            <Input id="reg_email" name="email" type="email" placeholder="nama@sttmandala.ac.id" required />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="reg_password">Kata Sandi</Label>
            <Input id="reg_password" name="password" type="password" minLength={6} required />
          </div>
          {registerState.error && <p className="text-sm text-bad">{registerState.error}</p>}
          <Button type="submit" className="w-full" disabled={registerPending}>
            {registerPending && <Loader2 className="h-4 w-4 animate-spin" />}
            Daftar Akun
          </Button>
          <p className="text-center text-xs text-ink-muted">
            Akun baru otomatis berperan sebagai Pemohon. Hubungi Admin untuk perubahan peran.
          </p>
        </form>
      )}
    </div>
  );
}
