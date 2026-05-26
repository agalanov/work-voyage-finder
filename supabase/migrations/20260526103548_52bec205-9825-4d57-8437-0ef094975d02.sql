-- Status enum for applications
DO $$ BEGIN
  CREATE TYPE public.application_status AS ENUM ('new','viewed','accepted','rejected');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

ALTER TABLE public.applications
  ADD COLUMN IF NOT EXISTS status public.application_status NOT NULL DEFAULT 'new';

-- Project owner can update the status of applications on their projects
DROP POLICY IF EXISTS "applications_update_owner" ON public.applications;
CREATE POLICY "applications_update_owner"
ON public.applications
FOR UPDATE
USING (EXISTS (
  SELECT 1 FROM public.projects p
  WHERE p.id = applications.project_id AND p.owner_id = auth.uid()
))
WITH CHECK (EXISTS (
  SELECT 1 FROM public.projects p
  WHERE p.id = applications.project_id AND p.owner_id = auth.uid()
));