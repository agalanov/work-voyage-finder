import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { requireFreelancer } from "@/lib/route-guards";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { ArrowLeft, Loader2, Plus, Wallet, Banknote, Clock, CheckCircle2, XCircle } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/dashboard/finance")({
  beforeLoad: async ({ context }) => {
    await requireFreelancer(context.queryClient);
  },
  head: () => ({ meta: [{ title: "Финансы — freelancermap" }] }),
  component: FinancePage,
});

type Payout = {
  id: string;
  user_id: string;
  amount: number;
  currency: string;
  method: string;
  status: "pending" | "processing" | "completed" | "failed" | "cancelled";
  comment: string | null;
  admin_note: string | null;
  processed_at: string | null;
  created_at: string;
};

const STATUS_LABEL: Record<Payout["status"], string> = {
  pending: "Ожидает",
  processing: "В обработке",
  completed: "Выплачено",
  failed: "Ошибка",
  cancelled: "Отменён",
};

const STATUS_VARIANT: Record<Payout["status"], "secondary" | "default" | "outline" | "destructive"> = {
  pending: "secondary",
  processing: "default",
  completed: "outline",
  failed: "destructive",
  cancelled: "secondary",
};

const METHOD_LABEL: Record<string, string> = {
  bank_transfer: "Банковский перевод",
  payoneer: "Payoneer",
  crypto: "Криптовалюта",
  card: "Банковская карта",
  paypal: "PayPal",
};

function FinancePage() {
  const { user, loading } = useAuth();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [amount, setAmount] = useState("");
  const [method, setMethod] = useState("bank_transfer");
  const [comment, setComment] = useState("");
  const [saving, setSaving] = useState(false);

  // Расчёт баланса: сумма по контрактам со статусом completed
  const { data: balance } = useQuery({
    queryKey: ["finance-balance", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("contracts")
        .select("hourly_rate")
        .eq("freelancer_id", user!.id)
        .eq("status", "completed");
      if (error) throw error;
      // Упрощённый расчёт: сумма всех почасовых ставок по завершённым контрактам
      const total = (data ?? []).reduce((s, c) => s + (c.hourly_rate ?? 0), 0);
      return total;
    },
  });

  // История выплат
  const { data: payouts, isLoading } = useQuery({
    queryKey: ["my-payouts", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("payouts")
        .select("*")
        .eq("user_id", user!.id)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data as Payout[];
    },
  });

  // Сумма уже выплаченных средств
  const paidOut = (payouts ?? [])
    .filter((p) => p.status === "completed")
    .reduce((s, p) => s + p.amount, 0);

  // Сумма в обработке
  const pendingAmount = (payouts ?? [])
    .filter((p) => p.status === "pending" || p.status === "processing")
    .reduce((s, p) => s + p.amount, 0);

  const availableBalance = (balance ?? 0) - paidOut - pendingAmount;

  const submitPayout = async () => {
    if (!user) return;
    const num = Number(amount);
    if (!num || num <= 0) return toast.error("Укажите сумму больше 0");
    if (num > availableBalance) return toast.error("Недостаточно средств");
    setSaving(true);
    const { error } = await supabase.from("payouts").insert({
      user_id: user.id,
      amount: num,
      currency: "EUR",
      method,
      comment: comment.trim() || null,
    });
    setSaving(false);
    if (error) return toast.error(error.message);
    toast.success("Запрос на выплату отправлен");
    setOpen(false);
    setAmount("");
    setMethod("bank_transfer");
    setComment("");
    qc.invalidateQueries({ queryKey: ["my-payouts"] });
  };

  if (loading) return <div className="flex justify-center py-20"><Loader2 className="h-6 w-6 animate-spin" /></div>;
  if (!user) {
    return (
      <div className="mx-auto max-w-md px-4 py-16 text-center">
        <h1 className="text-xl font-semibold">Финансы</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          <Link to="/login" className="text-brand hover:underline">Войдите</Link>, чтобы управлять финансами.
        </p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-6">
      <Link to="/dashboard" className="inline-flex items-center text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-4 w-4 mr-1" /> Назад в кабинет
      </Link>
      <h1 className="mt-2 text-2xl font-semibold tracking-tight">Финансы</h1>
      <p className="mt-1 text-sm text-muted-foreground">Баланс, история выплат и запрос вывода средств.</p>

      {/* Баланс */}
      <div className="mt-6 grid gap-4 sm:grid-cols-3">
        <div className="rounded-lg border bg-card p-5">
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Wallet className="h-4 w-4" /> Заработано всего
          </div>
          <div className="mt-2 text-3xl font-semibold">{balance ?? 0} €</div>
        </div>
        <div className="rounded-lg border bg-card p-5">
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Banknote className="h-4 w-4" /> Доступно
          </div>
          <div className="mt-2 text-3xl font-semibold text-emerald-600">{availableBalance.toFixed(2)} €</div>
        </div>
        <div className="rounded-lg border bg-card p-5">
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Clock className="h-4 w-4" /> В обработке
          </div>
          <div className="mt-2 text-3xl font-semibold text-amber-600">{pendingAmount.toFixed(2)} €</div>
        </div>
      </div>

      {/* Кнопка запроса выплаты */}
      <div className="mt-6">
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button disabled={availableBalance <= 0}>
              <Plus className="h-4 w-4 mr-1" /> Запросить выплату
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>Запрос выплаты</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div>
                <Label htmlFor="amount">Сумма (EUR)</Label>
                <Input
                  id="amount"
                  type="number"
                  min={1}
                  max={availableBalance}
                  step="0.01"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder={`Доступно: ${availableBalance.toFixed(2)} €`}
                />
                <p className="mt-1 text-xs text-muted-foreground">
                  Доступно: {availableBalance.toFixed(2)} €
                </p>
              </div>
              <div>
                <Label htmlFor="method">Способ вывода</Label>
                <Select value={method} onValueChange={setMethod}>
                  <SelectTrigger id="method">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="bank_transfer">Банковский перевод</SelectItem>
                    <SelectItem value="payoneer">Payoneer</SelectItem>
                    <SelectItem value="crypto">Криптовалюта</SelectItem>
                    <SelectItem value="card">Банковская карта</SelectItem>
                    <SelectItem value="paypal">PayPal</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label htmlFor="comment">Комментарий (опционально)</Label>
                <Textarea
                  id="comment"
                  rows={3}
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder="Реквизиты или примечание"
                />
              </div>
            </div>
            <DialogFooter>
              <Button variant="ghost" onClick={() => setOpen(false)}>Отмена</Button>
              <Button onClick={submitPayout} disabled={saving}>
                {saving && <Loader2 className="h-4 w-4 mr-1 animate-spin" />}
                Отправить запрос
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      {/* История выплат */}
      <section className="mt-10">
        <h2 className="text-sm font-medium text-muted-foreground">История выплат</h2>
        <div className="mt-3 space-y-3">
          {isLoading ? (
            <div className="flex justify-center py-12"><Loader2 className="h-6 w-6 animate-spin" /></div>
          ) : payouts && payouts.length > 0 ? (
            payouts.map((p) => (
              <div key={p.id} className="rounded-lg border bg-card p-4 flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-medium">{p.amount.toFixed(2)} {p.currency}</span>
                    <Badge variant={STATUS_VARIANT[p.status]} className="font-normal">
                      {STATUS_LABEL[p.status]}
                    </Badge>
                  </div>
                  <div className="mt-1 text-xs text-muted-foreground">
                    {METHOD_LABEL[p.method] ?? p.method} · {new Date(p.created_at).toLocaleString("ru-RU")}
                  </div>
                  {p.comment && (
                    <p className="mt-1 text-xs text-muted-foreground">Комментарий: {p.comment}</p>
                  )}
                  {p.admin_note && (
                    <p className="mt-1 text-xs text-amber-600">Ответ админа: {p.admin_note}</p>
                  )}
                  {p.processed_at && (
                    <p className="mt-1 text-xs text-muted-foreground">
      Обработано: {new Date(p.processed_at).toLocaleString("ru-RU")}
                    </p>
                  )}
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  {p.status === "completed" && <CheckCircle2 className="h-5 w-5 text-emerald-500" />}
                  {p.status === "failed" && <XCircle className="h-5 w-5 text-destructive" />}
                </div>
              </div>
            ))
          ) : (
            <div className="rounded-lg border bg-card p-10 text-center text-sm text-muted-foreground">
              История выплат пуста. Зарабатывайте на проектах и запрашивайте вывод.
            </div>
          )}
        </div>
      </section>
    </div>
  );
}