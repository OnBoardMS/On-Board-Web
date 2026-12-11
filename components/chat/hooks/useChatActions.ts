// components/chat/hooks/useChatActions.ts
import { createClient } from '@/utils/supabase/client';

const supabase = createClient();

export async function markAsRead(conversationId: string, userId: string) {
  await supabase
    .from('conversation_participants')
    .update({ last_read_at: new Date().toISOString() })
    .eq('conversation_id', conversationId)
    .eq('user_id', userId);
}

export async function clearChat(conversationId: string, userId: string) {
  await supabase
    .from('conversation_participants')
    .update({
      is_cleared: false, // 👈 Se mantiene en la bandeja
      cleared_at: new Date().toISOString(),
      last_read_at: new Date().toISOString(),
    })
    .eq('conversation_id', conversationId)
    .eq('user_id', userId);
}

export async function deleteChat(conversationId: string, userId: string) {
  await supabase
    .from('conversation_participants')
    .update({
      is_cleared: true, // 👈 Desaparece de la bandeja
      cleared_at: new Date().toISOString(),
      last_read_at: new Date().toISOString(),
    })
    .eq('conversation_id', conversationId)
    .eq('user_id', userId);
}

export async function blockUser(conversationId: string, userId: string, blocked: boolean) {
  await supabase
    .from('conversation_participants')
    .update({ is_blocked: blocked })
    .eq('conversation_id', conversationId)
    .eq('user_id', userId);
}

export async function sendMessage(conversationId: string, senderId: string, content: string) {
  const { error } = await supabase
    .from('messages')
    .insert({
      conversation_id: conversationId,
      sender_id: senderId,
      content: content.trim(),
    });
  if (error) throw error;
}

export async function startDirectChat(currentUserId: string, otherUserId: string) {
  try {
    const { data, error } = await supabase.rpc('create_direct_conversation', {
      user_a: currentUserId,
      user_b: otherUserId,
    });

    if (error) throw error;
    return data as string;
  } catch (error: any) {
    console.error("❌ Error exacto al crear chat:", error);
    alert(`Error al crear el chat: ${error.message || JSON.stringify(error)}`);
    throw error;
  }
}