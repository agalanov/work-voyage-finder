
CREATE TABLE public.conversations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_a uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  user_b uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  project_id uuid REFERENCES public.projects(id) ON DELETE SET NULL,
  last_message_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT conversations_ordered CHECK (user_a < user_b),
  CONSTRAINT conversations_unique UNIQUE (user_a, user_b, project_id)
);
CREATE INDEX conversations_user_a_idx ON public.conversations(user_a, last_message_at DESC);
CREATE INDEX conversations_user_b_idx ON public.conversations(user_b, last_message_at DESC);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.conversations TO authenticated;
GRANT ALL ON public.conversations TO service_role;
ALTER TABLE public.conversations ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Participants view conversation" ON public.conversations
  FOR SELECT TO authenticated
  USING (auth.uid() = user_a OR auth.uid() = user_b OR public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Participants create conversation" ON public.conversations
  FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_a OR auth.uid() = user_b);

CREATE POLICY "Admins manage conversations" ON public.conversations
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE TABLE public.messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id uuid NOT NULL REFERENCES public.conversations(id) ON DELETE CASCADE,
  sender_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  body text NOT NULL CHECK (length(body) > 0 AND length(body) <= 4000),
  read_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX messages_conversation_idx ON public.messages(conversation_id, created_at);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.messages TO authenticated;
GRANT ALL ON public.messages TO service_role;
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Participants view messages" ON public.messages
  FOR SELECT TO authenticated
  USING (
    EXISTS (SELECT 1 FROM public.conversations c WHERE c.id = conversation_id
            AND (auth.uid() = c.user_a OR auth.uid() = c.user_b))
    OR public.has_role(auth.uid(), 'admin')
  );

CREATE POLICY "Participants send messages" ON public.messages
  FOR INSERT TO authenticated
  WITH CHECK (
    auth.uid() = sender_id
    AND EXISTS (SELECT 1 FROM public.conversations c WHERE c.id = conversation_id
                AND (auth.uid() = c.user_a OR auth.uid() = c.user_b))
  );

CREATE POLICY "Recipients mark read" ON public.messages
  FOR UPDATE TO authenticated
  USING (
    EXISTS (SELECT 1 FROM public.conversations c WHERE c.id = conversation_id
            AND (auth.uid() = c.user_a OR auth.uid() = c.user_b))
    AND sender_id <> auth.uid()
  )
  WITH CHECK (
    EXISTS (SELECT 1 FROM public.conversations c WHERE c.id = conversation_id
            AND (auth.uid() = c.user_a OR auth.uid() = c.user_b))
  );

CREATE POLICY "Admins manage messages" ON public.messages
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE OR REPLACE FUNCTION public.bump_conversation_last_message()
RETURNS TRIGGER LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  UPDATE public.conversations SET last_message_at = NEW.created_at WHERE id = NEW.conversation_id;
  RETURN NEW;
END;
$$;

CREATE TRIGGER messages_bump_conversation
AFTER INSERT ON public.messages
FOR EACH ROW EXECUTE FUNCTION public.bump_conversation_last_message();

CREATE OR REPLACE FUNCTION public.open_conversation(other_user uuid, p_project uuid DEFAULT NULL)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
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

GRANT EXECUTE ON FUNCTION public.open_conversation(uuid, uuid) TO authenticated;
