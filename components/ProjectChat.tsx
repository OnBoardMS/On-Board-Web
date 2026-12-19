// components/ProjectChat.tsx
"use client";

import { useEffect, useState, useRef, useMemo, useCallback } from "react";
import { createClient } from "@/utils/supabase/client";
import { Send, Loader2, MessageSquare } from "lucide-react";
import { formatTimeNashville } from "@/utils/formatDate";
import { usePanelT } from "@/hooks/usePanelT";

type Message = {
  id: string;
  project_id: string;
  sender_id: string;
  content: string;
  created_at: string;
  sender?: { first_name: string; last_name: string; avatar_url: string | null; color: string | null } | null;
};

export function ProjectChat({ projectId, currentUserId }: { projectId: string; currentUserId: string }) {
  const supabase = useMemo(() => createClient(), []);
  const { t } = usePanelT();
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(true);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const fetchMessages = useCallback(async () => {
    const { data } = await supabase
      .from('project_messages')
      .select('*, sender:profiles!project_messages_sender_id_fkey(first_name, last_name, avatar_url, color)')
      .eq('project_id', projectId)
      .order('created_at', { ascending: true });
    if (data) setMessages(data as Message[]);
    setLoading(false);
  }, [projectId, supabase]);

  useEffect(() => {
    fetchMessages();

    const channel = supabase
      .channel(`project-chat-${projectId}-${Math.random().toString(36).substring(7)}`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'project_messages', filter: `project_id=eq.${projectId}` },
        async (payload) => {
          const newMsg = payload.new as Message;
          const { data: sender } = await supabase
            .from('profiles')
            .select('first_name, last_name, avatar_url, color')
            .eq('id', newMsg.sender_id)
            .single();
          setMessages(prev => {
            if (prev.some(m => m.id === newMsg.id)) return prev;
            return [...prev, { ...newMsg, sender: sender || null }];
          });
        }
      )
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [projectId, supabase, fetchMessages]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSend = async () => {
    if (!text.trim() || sending) return;
    setSending(true);
    const content = text.trim();
    setText('');
    const { error } = await supabase.from('project_messages').insert({
      project_id: projectId,
      sender_id: currentUserId,
      content,
    });
    if (error) setText(content);
    setSending(false);
    inputRef.current?.focus();
  };

  return (
    <div className="flex flex-col h-96 bg-panel-bg/60 rounded-2xl ring-1 ring-panel-line2 overflow-hidden">
      <div className="px-5 py-3.5 border-b border-panel-line flex items-center gap-2.5 bg-panel-raised/50">
        <MessageSquare className="h-4 w-4 text-blue-400" />
        <h4 className="font-display text-[15px] font-semibold text-brand-cream">{t.chat.title}</h4>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        {loading ? (
          <div className="flex justify-center py-8"><Loader2 className="h-5 w-5 text-blue-400 animate-spin" /></div>
        ) : messages.length === 0 ? (
          <p className="text-center text-sm text-panel-dim py-10">{t.chat.empty}</p>
        ) : (
          messages.map(msg => {
            const isMine = msg.sender_id === currentUserId;
            const senderName = msg.sender
              ? `${msg.sender.first_name} ${msg.sender.last_name || ''}`.trim()
              : t.chat.user;
            const senderColor = msg.sender?.color || '#3b82f6';
            return (
              <div key={msg.id} className={`flex gap-2 ${isMine ? 'justify-end' : 'justify-start'}`}>
                {!isMine && (
                  <div
                    className="h-7 w-7 rounded-full flex items-center justify-center text-white text-xs font-display font-bold shrink-0 mt-auto"
                    style={{ backgroundColor: senderColor }}
                  >
                    {senderName[0]}
                  </div>
                )}
                <div
                  className={`max-w-[75%] rounded-2xl px-3 py-2 ${
                    isMine
                      ? 'bg-blue-500 text-white rounded-br-md shadow-cta'
                      : 'bg-panel-raised text-brand-cream rounded-bl-md ring-1 ring-panel-line'
                  }`}
                >
                  {!isMine && (
                    <p className="text-[10px] font-semibold mb-1" style={{ color: senderColor }}>
                      {senderName}
                    </p>
                  )}
                  <p className="text-sm whitespace-pre-wrap break-words">{msg.content}</p>
                  <p className={`text-[10.5px] mt-1 text-right tabular-nums ${isMine ? 'text-white/70' : 'text-panel-dim'}`}>
                    {formatTimeNashville(msg.created_at)}
                  </p>
                </div>
              </div>
            );
          })
        )}
        <div ref={bottomRef} />
      </div>

      <div className="p-3 border-t border-panel-line flex gap-2 bg-panel-raised/40">
        <textarea
          ref={inputRef}
          value={text}
          onChange={e => setText(e.target.value)}
          onKeyDown={e => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              handleSend();
            }
          }}
          rows={1}
          placeholder={t.chat.placeholder}
          className="panel-input flex-1 resize-none py-2.5"
        />
        <button
          onClick={handleSend}
          disabled={!text.trim() || sending}
          aria-label={t.chat.send} className="panel-btn-primary px-3.5"
        >
          {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
        </button>
      </div>
    </div>
  );
}