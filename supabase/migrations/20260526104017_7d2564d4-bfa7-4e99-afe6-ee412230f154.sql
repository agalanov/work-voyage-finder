DELETE FROM public.applications a
USING public.applications b
WHERE a.project_id = b.project_id
  AND a.applicant_id = b.applicant_id
  AND a.created_at > b.created_at;

CREATE UNIQUE INDEX IF NOT EXISTS applications_project_applicant_uniq
  ON public.applications (project_id, applicant_id);