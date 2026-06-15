
CREATE TYPE public.contract_status AS ENUM ('active', 'completed', 'cancelled');

CREATE TABLE public.contracts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  application_id uuid NOT NULL UNIQUE REFERENCES public.applications(id) ON DELETE CASCADE,
  company_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  freelancer_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  status public.contract_status NOT NULL DEFAULT 'active',
  hourly_rate integer,
  started_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE ON public.contracts TO authenticated;
GRANT ALL ON public.contracts TO service_role;

ALTER TABLE public.contracts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Parties can view their contracts"
  ON public.contracts FOR SELECT
  USING (auth.uid() = company_id OR auth.uid() = freelancer_id);

CREATE POLICY "Company can create contract for own project"
  ON public.contracts FOR INSERT
  WITH CHECK (
    auth.uid() = company_id
    AND EXISTS (SELECT 1 FROM public.projects p WHERE p.id = project_id AND p.owner_id = auth.uid())
  );

CREATE POLICY "Parties can update contract status"
  ON public.contracts FOR UPDATE
  USING (auth.uid() = company_id OR auth.uid() = freelancer_id)
  WITH CHECK (auth.uid() = company_id OR auth.uid() = freelancer_id);

CREATE TRIGGER contracts_touch_updated_at
  BEFORE UPDATE ON public.contracts
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

CREATE INDEX idx_contracts_company ON public.contracts(company_id, status);
CREATE INDEX idx_contracts_freelancer ON public.contracts(freelancer_id, status);

-- Auto-create contract when application is accepted
CREATE OR REPLACE FUNCTION public.create_contract_on_accept()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_owner uuid;
BEGIN
  IF NEW.status = 'accepted' AND (OLD.status IS DISTINCT FROM 'accepted') THEN
    SELECT owner_id INTO v_owner FROM public.projects WHERE id = NEW.project_id;
    IF v_owner IS NULL THEN RETURN NEW; END IF;
    INSERT INTO public.contracts (project_id, application_id, company_id, freelancer_id, hourly_rate)
    VALUES (NEW.project_id, NEW.id, v_owner, NEW.applicant_id, NEW.hourly_rate)
    ON CONFLICT (application_id) DO NOTHING;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER applications_accept_creates_contract
  AFTER UPDATE OF status ON public.applications
  FOR EACH ROW EXECUTE FUNCTION public.create_contract_on_accept();

-- Reviews
CREATE TABLE public.reviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  contract_id uuid NOT NULL REFERENCES public.contracts(id) ON DELETE CASCADE,
  author_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  subject_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  rating int NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (contract_id, author_id)
);

GRANT SELECT ON public.reviews TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.reviews TO authenticated;
GRANT ALL ON public.reviews TO service_role;

ALTER TABLE public.reviews ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Reviews are publicly readable"
  ON public.reviews FOR SELECT USING (true);

CREATE POLICY "Contract parties can leave a review"
  ON public.reviews FOR INSERT
  WITH CHECK (
    auth.uid() = author_id
    AND EXISTS (
      SELECT 1 FROM public.contracts c
      WHERE c.id = contract_id
        AND c.status = 'completed'
        AND (
          (c.company_id = auth.uid() AND c.freelancer_id = subject_id)
          OR (c.freelancer_id = auth.uid() AND c.company_id = subject_id)
        )
    )
  );

CREATE POLICY "Authors can update their review"
  ON public.reviews FOR UPDATE
  USING (auth.uid() = author_id)
  WITH CHECK (auth.uid() = author_id);

CREATE POLICY "Authors can delete their review"
  ON public.reviews FOR DELETE
  USING (auth.uid() = author_id);

CREATE TRIGGER reviews_touch_updated_at
  BEFORE UPDATE ON public.reviews
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

CREATE INDEX idx_reviews_subject ON public.reviews(subject_id);
CREATE INDEX idx_reviews_contract ON public.reviews(contract_id);
