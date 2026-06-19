import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useRef, useState } from "react";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Loader2, MessageSquare, Send, User as UserIcon } from "lucide-react";
import { toast } from "sonner";
import { requireAuth } from "@/lib/route-guards";

const searchSchema = z.object({
  c: z.string().uuid().optional(),
  with: z.string().uuid().optional(),
  project: z.string().uuid().optional(),
});

export const Route = createFileRoute("/dashboard/messages")({
  beforeLoad: async () => {
    await requireAuth();
  },
  head: () => ({ meta: [{ title: "Сообщения — freelancermap" }] }),
  validateSearch: searchSchema,
  component: MessagesPage,
});

type Conversation = {
  id: string;
  user_a: string;
  user_b: string;
  project_id: string | null;
  last_message_at: string;
};
type Message = {
  id: string;
  conversation_id: string;
  sender_id: string;
  body: string;
  read_at: string | null;
  created_at: string;
};
type ProfileMini = { id: string; display_name: string; avatar_url: string | null; company_name: string | null };

function MessagesPage() {
  const { user, loading } = useAuth();
  const search = Route.useSearch();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [activeId, setActiveId] = useState<string | null>(search.c ?? null);
  const [draft, setDraft] = useState("");
  const scrollerRef = useRef<HTMLDivElement>(null);

  // Auto-open conversation when "with" provided
  useEffect(() => {
    if (!user || !search.with) return;
    (async () => {
      const { data, error } = await supabase.rpc("open_conversation", {
        other_user: search.with!,
        p_project: search.project ?? null,
      });
      if (error) return toast.error(error.message);
      const cid = data as unknown as string;
      setActiveId(cid);
      navigate({ to: "/dashboard/messages", search: { c: cid }, replace: true });
      qc.invalidateQueries({ queryKey: ["conversations"] });
    })();
  }, [user, search.with, search.project, navigate, qc]);

  const { data: conversations, isLoading: convLoading } = useQuery({
    queryKey: ["conversations", user?.id],
    enabled: !!user,
    refetchInterval: 10000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("conversations")
        .select("*")
        .or(`user_a.eq.${user!.id},user_b.eq.${user!.id}`)
        .order("last_message_at", { ascending: false });
      if (error) throw error;
      return data as Conversation[];
    },
  });

  const otherIds = useMemo(() => {
    if (!conversations || !user) return [] as string[];
    return Array.from(new Set(conversations.map(c => (c.user_a === user.id ? c.user_b : c.user_a))));
  }, [conversations, user]);

  const { data: profilesMap } = useQuery({
    queryKey: ["conv-profiles", otherIds.join(",")],
    enabled: otherIds.length > 0,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("profiles")
        .select("id, display_name, avatar_url, company_name")
        .in("id", otherIds);
      if (error) throw error;
      const map: Record<string, ProfileMini> = {};
      (data as ProfileMini[]).forEach(p => { map[p.id] = p; });
      return map;
    },
  });

  const activeConv = conversations?.find(c => c.id === activeId) ?? null;
  const otherId = activeConv && user ? (activeConv.user_a === user.id ? activeConv.user_b : activeConv.user_a) : null;

  const { data: messages, isLoading: msgLoading } = useQuery({
    queryKey: ["messages", activeId],
    enabled: !!activeId,
    refetchInterval: 4000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("messages")
        .select("*")
        .eq("conversation_id", activeId!)
        .order("created_at", { ascending: true });
      if (error) throw error;
      return data as Message[];
    },
  });

  // Auto-scroll on new messages
  useEffect(() => {
    if (scrollerRef.current) scrollerRef.current.scrollTop = scrollerRef.current.scrollHeight;
  }, [messages?.length, activeId]);

  // Mark incoming as read
  useEffect(() => {
    if (!user || !activeId || !messages?.length) return;
    const unread = messages.filter(m => m.sender_id !== user.id && !m.read_at).map(m => m.id);
    if (unread.length === 0) return;
    supabase.from("messages").update({ read_at: new Date().toISOString() }).in("id", unread).then(() => {
      qc.invalidateQueries({ queryKey: ["unread-count"] });
    });
  }, [messages, activeId, user, qc]);

  const send = async () => {
    const body = draft.trim();
    if (!body || !activeId || !user) return;
    setDraft("");
    const { error } = await supabase.from("messages").insert({
      conversation_id: activeId,
      sender_id: user.id,
      body,
    });
    if (error) { toast.error(error.message); setDraft(body); return; }
    qc.invalidateQueries({ queryKey: ["messages", activeId] });
    qc.invalidateQueries({ queryKey: ["conversations"] });
  };

  if (loading) return <div className="flex justify-center py-20"><Loader2 className="h-6 w-6 animate-spin" /></div>;
  if (!user) {
    return (
      <div className="mx-auto max-w-md px-4 py-16 text-center">
        <h1 className="text-xl font-semibold">Сообщения</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          <Link to="/login" className="text-brand hover:underline">Войдите</Link>, чтобы переписываться.
        </p>
      </div>
    );
  }

  const nameFor = (id: string) => {
    const p = profilesMap?.[id];
    return p?.company_name || p?.display_name || `Пользователь ${id.slice(0, 6)}`;
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-6">
      <div className="flex items-center gap-2 mb-4">
        <MessageSquare className="h-5 w-5 text-brand" />
        <h1 className="text-2xl font-semibold tracking-tight">Сообщения</h1>
      </div>

      <div className="grid gap-4 md:grid-cols-[320px_1fr] border rounded-lg bg-card overflow-hidden" style={{ minHeight: 560 }}>
        {/* Sidebar */}
        <div className="border-r bg-surface/40 max-h-[70vh] overflow-y-auto">
          {convLoading ? (
            <div className="flex justify-center py-12"><Loader2 className="h-5 w-5 animate-spin" /></div>
          ) : conversations && conversations.length > 0 ? (
            <ul className="divide-y">
              {conversations.map(c => {
                const oid = c.user_a === user.id ? c.user_b : c.user_a;
                const p = profilesMap?.[oid];
                const active = c.id === activeId;
                return (
                  <li key={c.id}>
                    <button
                      onClick={() => { setActiveId(c.id); navigate({ to: "/dashboard/messages", search: { c: c.id }, replace: true }); }}
                      className={`w-full text-left px-3 py-3 flex items-center gap-3 hover:bg-accent/40 transition ${active ? "bg-accent/60" : ""}`}
                    >
                      <div className="h-9 w-9 rounded-full bg-muted overflow-hidden flex items-center justify-center text-muted-foreground shrink-0">
                        {p?.avatar_url ? <img src={p.avatar_url} alt="" className="h-full w-full object-cover" /> : <UserIcon className="h-4 w-4" />}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="text-sm font-medium truncate">{nameFor(oid)}</div>
                        <div className="text-xs text-muted-foreground truncate">
                          {new Date(c.last_message_at).toLocaleString()}
                        </div>
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : (
            <div className="px-4 py-10 text-center text-sm text-muted-foreground">
              Нет переписок. Откройте профиль фрилансера или компании и нажмите «Написать».
            </div>
          )}
        </div>

        {/* Chat panel */}
        <div className="flex flex-col" style={{ maxHeight: "70vh" }}>
          {!activeId ? (
            <div className="flex-1 grid place-items-center text-sm text-muted-foreground">
              Выберите чат слева
            </div>
          ) : (
            <>
              <div className="px-4 py-3 border-b flex items-center gap-3 bg-surface/40">
                {otherId && (
                  <>
                    <div className="h-8 w-8 rounded-full bg-muted overflow-hidden flex items-center justify-center text-muted-foreground shrink-0">
                      {profilesMap?.[otherId]?.avatar_url ? (
                        <img src={profilesMap[otherId].avatar_url!} alt="" className="h-full w-full object-cover" />
                      ) : <UserIcon className="h-4 w-4" />}
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-medium truncate">{nameFor(otherId)}</div>
                      {activeConv?.project_id && (
                        <Link to="/projects/$id" params={{ id: activeConv.project_id }} className="text-xs text-brand hover:underline">
                          К проекту
                        </Link>
                      )}
                    </div>
                  </>
                )}
              </div>

              <div ref={scrollerRef} className="flex-1 overflow-y-auto px-4 py-4 space-y-2">
                {msgLoading ? (
                  <div className="flex justify-center py-12"><Loader2 className="h-5 w-5 animate-spin" /></div>
                ) : messages && messages.length > 0 ? (
                  messages.map(m => {
                    const mine = m.sender_id === user.id;
                    return (
                      <div key={m.id} className={`flex ${mine ? "justify-end" : "justify-start"}`}>
                        <div className={`max-w-[75%] rounded-2xl px-3 py-2 text-sm whitespace-pre-wrap break-words ${
                          mine ? "bg-brand text-brand-foreground" : "bg-muted text-foreground"
                        }`}>
                          {m.body}
                          <div className={`mt-1 text-[10px] opacity-70 ${mine ? "text-right" : ""}`}>
                            {new Date(m.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                          </div>
                        </div>
                      </div>
                    );
                  })
                ) : (
                  <div className="text-center text-sm text-muted-foreground py-10">Нет сообщений — напишите первым.</div>
                )}
              </div>

              <div className="border-t p-3 bg-surface/40">
                <div className="flex items-end gap-2">
                  <Textarea
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); } }}
                    placeholder="Написать сообщение..."
                    rows={1}
                    maxLength={4000}
                    className="resize-none min-h-[40px]"
                  />
                  <Button onClick={send} disabled={!draft.trim()}>
                    <Send className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
