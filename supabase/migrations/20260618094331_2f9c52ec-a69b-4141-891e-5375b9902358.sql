
CREATE OR REPLACE FUNCTION public.open_conversation(other_user uuid, p_project uuid DEFAULT NULL)
RETURNS uuid LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
DECLARE
  me uuid := auth.uid();
  a uuid;
  b uuid;
  cid uuid;
BEGIN
  IF me IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  IF other_user = me THEN RAISE EXCEPTION 'Cannot message yourself'; END IF;
  IF me < other_user THEN a := me; b := other_user; ELSE a := other_user; b := me; END IF;

  SELECT id INTO cid FROM public.conversations
   WHERE user_a = a AND user_b = b AND (p_project IS NULL OR project_id = p_project)
   ORDER BY (project_id IS NOT DISTINCT FROM p_project) DESC, last_message_at DESC LIMIT 1;

  IF cid IS NULL THEN
    INSERT INTO public.conversations(user_a, user_b, project_id) VALUES (a, b, p_project) RETURNING id INTO cid;
  END IF;

  RETURN cid;
END;
$$;
