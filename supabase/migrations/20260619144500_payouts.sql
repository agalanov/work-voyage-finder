-- Таблица выплат фрилансерам
CREATE TABLE IF NOT EXISTS public.payouts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  amount NUMERIC(12,2) NOT NULL CHECK (amount > 0),
  currency TEXT NOT NULL DEFAULT 'EUR',
  method TEXT NOT NULL DEFAULT 'bank_transfer',
  -- method: 'bank_transfer', 'payoneer', 'crypto', 'card', 'paypal'
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'processing', 'completed', 'failed', 'cancelled')),
  comment TEXT,
  admin_note TEXT,
  processed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Индекс для быстрого поиска выплат пользователя
CREATE INDEX IF NOT EXISTS idx_payouts_user_id ON public.payouts(user_id);
CREATE INDEX IF NOT EXISTS idx_payouts_status ON public.payouts(status);

-- Row Level Security
ALTER TABLE public.payouts ENABLE ROW LEVEL SECURITY;

-- Фрилансер видит только свои выплаты
CREATE POLICY "Freelancer can view own payouts"
  ON public.payouts FOR SELECT
  USING (auth.uid() = user_id);

-- Фрилансер может создавать запросы на выплату
CREATE POLICY "Freelancer can insert own payouts"
  ON public.payouts FOR INSERT
  WITH CHECK (auth.uid() = user_id);

-- Админ видит все выплаты
CREATE POLICY "Admin can view all payouts"
  ON public.payouts FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.user_roles
      WHERE user_id = auth.uid() AND role = 'admin'
    )
  );

-- Админ может обновлять статус выплат
CREATE POLICY "Admin can update payouts"
  ON public.payouts FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM public.user_roles
      WHERE user_id = auth.uid() AND role = 'admin'
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.user_roles
      WHERE user_id = auth.uid() AND role = 'admin'
    )
  );