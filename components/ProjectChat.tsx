// components/ProjectChat.tsx
"use client";

import { useEffect, useState, useRef, useMemo, useCallback } from "react";
import { createClient } from "@/utils/supabase/client";
import { Send, Loader2, MessageSquare } from "lucide-react";
import { formatTimeNashville } from "@/utils/formatDate";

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
    <div className="flex flex-col h-80 bg-[#070a12] rounded-xl border border-white/10 overflow-hidden">
      <div className="px-4 py-3 border-b border-white/5 flex items-center gap-2">
        <MessageSquare className="h-4 w-4 text-blue-400" />
        <h4 className="text-sm font-semibold text-brand-cream">Chat del proyecto</h4>
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-2">
        {loading ? (
          <div className="flex justify-center py-8"><Loader2 className="h-5 w-5 text-blue-500 animate-spin" /></div>
        ) : messages.length === 0 ? (
          <p className="text-center text-xs text-gray-500 py-8">No hay mensajes aún. Inicia la conversación.</p>
        ) : (
          messages.map(msg => {
            const isMine = msg.sender_id === currentUserId;
            const senderName = msg.sender
              ? `${msg.sender.first_name} ${msg.sender.last_name || ''}`.trim()
              : 'Usuario';
            const senderColor = msg.sender?.color || '#3b82f6';
            return (
              <div key={msg.id} className={`flex gap-2 ${isMine ? 'justify-end' : 'justify-start'}`}>
                {!isMine && (
                  <div
                    className="h-7 w-7 rounded-full flex items-center justify-center text-white text-xs font-bold shrink-0"
                    style={{ backgroundColor: senderColor }}
                  >
                    {senderName[0]}
                  </div>
                )}
                <div
                  className={`max-w-[75%] rounded-2xl px-3 py-2 ${
                    isMine
                      ? 'bg-blue-600 text-white rounded-br-sm'
                      : 'bg-[#19212f] text-brand-cream rounded-bl-sm border border-white/5'
                  }`}
                >
                  {!isMine && (
                    <p className="text-[10px] font-semibold mb-1" style={{ color: senderColor }}>
                      {senderName}
                    </p>
                  )}
                  <p className="text-sm whitespace-pre-wrap break-words">{msg.content}</p>
                  <p className={`text-[10px] mt-1 text-right ${isMine ? 'text-blue-200' : 'text-gray-500'}`}>
                    {formatTimeNashville(msg.created_at)}
                  </p>
                </div>
              </div>
            );
          })
        )}
        <div ref={bottomRef} />
      </div>

      <div className="p-2 border-t border-white/5 flex gap-2">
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
          placeholder="Escribe un mensaje..."
          className="flex-1 resize-none bg-[#19212f] border border-white/10 rounded-lg px-3 py-2 text-sm text-brand-cream focus:outline-none focus:border-blue-500"
        />
        <button
          onClick={handleSend}
          disabled={!text.trim() || sending}
          className="p-2 bg-blue-600 hover:bg-blue-500 text-white rounded-lg disabled:opacity-50"
        >
          {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
        </button>
      </div>
    </div>
  );
}