import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/login")({
  head: () => ({ meta: [{ title: "Вход — freelancermap" }] }),
  component: LoginPage,
});

function LoginPage() {
  const nav = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    setBusy(false);
    if (error) return toast.error(error.message);
    toast.success("С возвращением!");
    nav({ to: "/" });
  };

  return (
    <div className="mx-auto max-w-md px-4 py-10">
      <h1 className="text-2xl font-semibold">Вход</h1>
      <p className="mt-1 text-sm text-muted-foreground">Войдите, чтобы откликаться на проекты и сохранять избранное.</p>
      <form onSubmit={submit} className="mt-6 space-y-3 rounded-lg border bg-card p-6">
        <div>
          <Label htmlFor="email">Email</Label>
          <Input id="email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
        </div>
        <div>
          <Label htmlFor="password">Пароль</Label>
          <Input id="password" type="password" required value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" />
        </div>
        <Button type="submit" disabled={busy} className="w-full">
          {busy && <Loader2 className="h-4 w-4 mr-1 animate-spin" />} Войти
        </Button>
        <p className="text-center text-sm text-muted-foreground">
          Нет аккаунта? <Link to="/signup" className="text-brand hover:underline">Создать</Link>
        </p>
      </form>
    </div>
  );
}
