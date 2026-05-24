import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";

export const Route = createFileRoute("/signup")({
  head: () => ({ meta: [{ title: "Регистрация — freelancermap" }] }),
  component: SignupPage,
});

function SignupPage() {
  const nav = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [role, setRole] = useState<"freelancer" | "company">("freelancer");
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: window.location.origin,
        data: { display_name: name, role },
      },
    });
    setBusy(false);
    if (error) return toast.error(error.message);
    toast.success("Аккаунт создан!");
    nav({ to: "/" });
  };

  return (
    <div className="mx-auto max-w-md px-4 py-10">
      <h1 className="text-2xl font-semibold">Регистрация</h1>
      <p className="mt-1 text-sm text-muted-foreground">Создайте аккаунт фрилансера или компании.</p>
      <form onSubmit={submit} className="mt-6 space-y-3 rounded-lg border bg-card p-6">
        <div>
          <Label>Я регистрируюсь как</Label>
          <RadioGroup value={role} onValueChange={(v) => setRole(v as typeof role)} className="mt-2 grid grid-cols-2 gap-2">
            <label className="flex items-center gap-2 rounded-md border p-3 text-sm cursor-pointer has-[:checked]:border-brand has-[:checked]:bg-accent">
              <RadioGroupItem value="freelancer" /> Фрилансер
            </label>
            <label className="flex items-center gap-2 rounded-md border p-3 text-sm cursor-pointer has-[:checked]:border-brand has-[:checked]:bg-accent">
              <RadioGroupItem value="company" /> Компания
            </label>
          </RadioGroup>
        </div>
        <div>
          <Label htmlFor="name">Имя / Название</Label>
          <Input id="name" required value={name} onChange={(e) => setName(e.target.value)} />
        </div>
        <div>
          <Label htmlFor="email">Email</Label>
          <Input id="email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
        </div>
        <div>
          <Label htmlFor="password">Пароль</Label>
          <Input id="password" type="password" required minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" />
        </div>
        <Button type="submit" disabled={busy} className="w-full">
          {busy && <Loader2 className="h-4 w-4 mr-1 animate-spin" />} Создать аккаунт
        </Button>
        <p className="text-center text-sm text-muted-foreground">
          Уже есть аккаунт? <Link to="/login" className="text-brand hover:underline">Войти</Link>
        </p>
      </form>
    </div>
  );
}
