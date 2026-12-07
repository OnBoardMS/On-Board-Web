"use client";

import { useEffect, useState, useRef } from "react";
import Sidebar from "@/components/Sidebar";
import PanelNavbar from "@/components/PanelNavbar";
import { createClient } from "@/utils/supabase/client";
import { Send, Search, MessageSquare, ArrowLeft, Check, CheckCheck } from "lucide-react";
import useSWR from "swr";

export default function ChatPage() {
  const supabase = createClient();
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  const [newMessage, setNewMessage] = useState("");
  
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const chatContainerRef = useRef<HTMLDivElement>(null);

  const fetchUsers = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return [];
    setCurrentUser(user);
    const { data } = await supabase.from("profiles").select("*").neq("id", user.id);
    return data || [];
  };
  const { data: users = [] } = useSWR("chat_users", fetchUsers, { refreshInterval: 5000 });

  const fetchMessages = async () => {
    const { data } = await supabase
      .from("messages")
      .select(`*, sender:profiles!sender_id(first_name, last_name, avatar_url)`)
      .order("created_at", { ascending: false })
      .limit(100);
    return data ? data.reverse() : [];
  };
  const { data: allMessages = [], mutate: mutateMessages } = useSWR("chat_messages", fetchMessages, { refreshInterval: 2000 });

  useEffect(() => {
    const handleNewMessage = () => {
      mutateMessages();
    };
    window.addEventListener('new_message_received', handleNewMessage);
    return () => window.removeEventListener('new_message_received', handleNewMessage);
  }, [mutateMessages]);

  const selectedUser = users.find((u: any) => u.id === selectedUserId) || null;

  const isOnline = (lastSeen: string | null) => {
    if (!lastSeen) return false;
    const diff = new Date().getTime() - new Date(lastSeen).getTime();
    return diff < 15000; 
  };

  const conversationMessages = allMessages.filter((msg: any) => {
    if (!currentUser || !selectedUser) return false;
    return (msg.sender_id === currentUser.id && msg.receiver_id === selectedUser.id) || 
           (msg.sender_id === selectedUser.id && msg.receiver_id === currentUser.id);
  });

  useEffect(() => {
    if (selectedUser && currentUser && conversationMessages.length > 0) {
      const unreadIds = conversationMessages.filter((m: any) => m.sender_id === selectedUser.id && !m.is_read).map((m: any) => m.id);
      if (unreadIds.length > 0) {
        supabase.from("messages").update({ is_read: true }).in("id", unreadIds).then(() => {
          mutateMessages();
        });
      }
    }
    setTimeout(() => messagesEndRef.current?.scrollIntoView({ behavior: "auto" }), 150);
  }, [selectedUserId, conversationMessages, currentUser, supabase, mutateMessages]);

  useEffect(() => {
    if (chatContainerRef.current && chatContainerRef.current.scrollHeight - chatContainerRef.current.scrollTop - chatContainerRef.current.clientHeight < 200) {
      messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [conversationMessages.length]);

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMessage.trim() || !selectedUser || !currentUser) return;
    
    const content = newMessage;
    setNewMessage(""); 
    const isReceiverOnline = isOnline(selectedUser.last_seen);

    const tempId = `temp-${Date.now()}`;
    mutateMessages([...allMessages, {
      id: tempId, sender_id: currentUser.id, receiver_id: selectedUser.id, content,
      created_at: new Date().toISOString(), is_read: false, is_delivered: isReceiverOnline,
      sender: { first_name: "Yo", last_name: "", avatar_url: null }
    }], false);

    await supabase.from("messages").insert({
      sender_id: currentUser.id, 
      receiver_id: selectedUser.id, 
      content,
      is_read: false, 
      is_delivered: isReceiverOnline 
    });
    
    mutateMessages();
    setTimeout(() => messagesEndRef.current?.scrollIntoView({ behavior: "smooth" }), 100);
  };

  const getLastMessagePreview = (userId: string) => {
    const chatMsgs = allMessages.filter((m: any) => 
      (m.sender_id === currentUser?.id && m.receiver_id === userId) ||
      (m.sender_id === userId && m.receiver_id === currentUser?.id)
    );
    if (chatMsgs.length === 0) return null;
    return chatMsgs[chatMsgs.length - 1];
  };

  const getUnreadCount = (userId: string) => {
    return allMessages.filter((m: any) => m.sender_id === userId && m.receiver_id === currentUser?.id && !m.is_read).length;
  };

  return (
    <div className="flex h-screen bg-[#070a12] overflow-hidden">
      <div className="hidden md:block"><Sidebar /></div>
      <main className="flex-1 flex flex-col h-full overflow-hidden">
        <PanelNavbar title="Chat Interno" />
        
        <div className="flex flex-1 overflow-hidden bg-[#070a12]">
          <div className={`w-full md:w-80 bg-[#19212f] border-r border-white/5 flex flex-col ${selectedUser ? 'hidden md:flex' : 'flex'}`}>
            <div className="p-4 border-b border-white/5">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-500" />
                <input type="text" placeholder="Buscar..." className="w-full bg-[#070a12] border border-white/5 rounded-xl pl-10 pr-4 py-2.5 text-sm text-brand-cream focus:outline-none" />
              </div>
            </div>
            <div className="flex-1 overflow-y-auto">
              {users.map((u: any) => {
                const unread = getUnreadCount(u.id);
                const userOnline = isOnline(u.last_seen);
                const lastMsg = getLastMessagePreview(u.id);
                
                let previewText = userOnline ? "En línea" : "Desconectado";
                let isMyLastMsg = false;
                let msgStatus = null;

                if (lastMsg) {
                  isMyLastMsg = lastMsg.sender_id === currentUser?.id;
                  previewText = `${isMyLastMsg ? "Tú: " : ""}${lastMsg.content}`;
                  if (isMyLastMsg) {
                    msgStatus = lastMsg.is_read ? <CheckCheck className="h-3 w-3 text-[#a4c9ff] inline ml-1" /> 
                              : lastMsg.is_delivered ? <CheckCheck className="h-3 w-3 text-gray-500 inline ml-1" /> 
                              : <Check className="h-3 w-3 text-gray-500 inline ml-1" />;
                  }
                }

                return (
                  <button key={u.id} onClick={() => setSelectedUserId(u.id)} className={`w-full flex items-center justify-between p-4 hover:bg-white/5 transition-colors text-left ${selectedUser?.id === u.id ? 'bg-white/5 border-l-2 border-blue-500' : ''}`}>
                    <div className="flex items-center gap-3 relative">
                      <div className="relative">
                        {u.avatar_url ? <img src={u.avatar_url} className="h-10 w-10 rounded-full object-cover" /> : <div className="h-10 w-10 rounded-full bg-blue-500/10 flex items-center justify-center text-blue-400 font-bold shrink-0">{u.first_name?.[0]}</div>}
                        {userOnline && <div className="absolute bottom-0 right-0 h-3 w-3 bg-green-500 border-2 border-[#19212f] rounded-full" />}
                      </div>
                      <div className="overflow-hidden">
                        <p className="text-brand-cream font-medium text-sm">{u.first_name} {u.last_name}</p>
                        <p className="text-xs text-gray-500 truncate max-w-[150px] flex items-center">
                          {previewText} {msgStatus}
                        </p>
                      </div>
                    </div>
                    {unread > 0 && <div className="h-5 min-w-[20px] px-1.5 rounded-full bg-blue-600 flex items-center justify-center text-[0.65rem] font-bold text-white shrink-0">{unread}</div>}
                  </button>
                );
              })}
            </div>
          </div>

          <div className={`flex-1 flex flex-col bg-[#070a12] relative ${!selectedUser ? 'hidden md:flex' : 'flex'}`}>
            {selectedUser ? (
              <>
                <div className="h-16 flex items-center gap-3 px-6 border-b border-white/5 bg-[#070a12]/80 backdrop-blur-md">
                  <button onClick={() => setSelectedUserId(null)} className="md:hidden text-gray-400 mr-2"><ArrowLeft className="h-5 w-5" /></button>
                  <div className="relative">
                    {selectedUser.avatar_url ? <img src={selectedUser.avatar_url} className="h-10 w-10 rounded-full object-cover" /> : <div className="h-10 w-10 rounded-full bg-blue-500/10 flex items-center justify-center text-blue-400 font-bold">{selectedUser.first_name?.[0]}</div>}
                    {isOnline(selectedUser.last_seen) && <div className="absolute bottom-0 right-0 h-2.5 w-2.5 bg-green-500 border-2 border-[#070a12] rounded-full" />}
                  </div>
                  <div>
                    <h2 className="text-brand-cream font-medium">{selectedUser.first_name} {selectedUser.last_name}</h2>
                    <p className="text-xs text-gray-500">{isOnline(selectedUser.last_seen) ? "En línea" : "Desconectado"}</p>
                  </div>
                </div>

                <div ref={chatContainerRef} className="flex-1 overflow-y-auto p-6 space-y-4">
                  {conversationMessages.map((msg: any) => {
                    const isMine = msg.sender_id === currentUser?.id;
                    return (
                      <div key={msg.id} className={`flex ${isMine ? 'justify-end' : 'justify-start'}`}>
                        <div className={`max-w-[70%] rounded-2xl px-4 py-3 text-sm ${isMine ? 'bg-blue-600 text-white' : 'bg-[#19212f] text-brand-cream border border-white/5'} ${isMine ? 'rounded-br-none' : 'rounded-bl-none'}`}>
                          <p>{msg.content}</p>
                          <div className={`flex items-center justify-end gap-1 mt-1 ${isMine ? 'text-blue-200' : 'text-gray-500'}`}>
                            <span className="text-[0.65rem]">{new Date(msg.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                            {isMine && (msg.is_read ? <CheckCheck className="h-3.5 w-3.5 text-[#a4c9ff]" /> : msg.is_delivered ? <CheckCheck className="h-3.5 w-3.5 text-gray-400" /> : <Check className="h-3.5 w-3.5 text-gray-400" />)}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                  <div ref={messagesEndRef} />
                </div>

                <form onSubmit={handleSendMessage} className="p-4 border-t border-white/5 bg-[#070a12]">
                  <div className="flex items-center gap-3 bg-[#19212f] border border-white/5 rounded-full px-4 py-2">
                    <input type="text" value={newMessage} onChange={(e) => setNewMessage(e.target.value)} placeholder="Escribe un mensaje..." className="flex-1 bg-transparent border-none text-sm text-brand-cream focus:outline-none" />
                    <button type="submit" className="p-2 bg-blue-600 hover:bg-blue-500 rounded-full text-white transition-colors"><Send className="h-4 w-4" /></button>
                  </div>
                </form>
              </>
            ) : (
              <div className="flex-1 flex flex-col items-center justify-center text-gray-500">
                <MessageSquare className="h-16 w-16 mb-4 opacity-10" />
                <p>Selecciona un compañero para chatear</p>
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}