'use client';
import { Message } from './hooks/useMessages';
import { formatTimeNashville } from '@/utils/formatDate';

// Enlaces dentro del mensaje (http://, https:// o www.): se muestran como link que abre en otra pestaña.
// Los signos de puntuación pegados al final (punto, coma, paréntesis…) no se toman como parte del enlace.
const URL_RE = /((?:https?:\/\/|www\.)[^\s<]+)/gi;
const TRAILING = /[.,;:!?)\]}"'»]+$/;

function Linkified({ text, isMine }: { text: string; isMine: boolean }) {
  const parts = text.split(URL_RE);
  return (
    <>
      {parts.map((part, i) => {
        if (i % 2 === 0) return part;
        const trail = part.match(TRAILING)?.[0] ?? "";
        const url = trail ? part.slice(0, -trail.length) : part;
        const href = /^https?:\/\//i.test(url) ? url : `https://${url}`;
        return (
          <span key={i}>
            <a
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              className={`underline underline-offset-2 break-all ${isMine ? "text-white decoration-white/60 hover:decoration-white" : "text-blue-300 decoration-blue-300/50 hover:decoration-blue-300"}`}
            >
              {url}
            </a>
            {trail}
          </span>
        );
      })}
    </>
  );
}

export function MessageBubble({ 
  message, 
  isMine 
}: { 
  message: Message; 
  isMine: boolean;
}) {
  const time = formatTimeNashville(message.created_at);

  return (
    <div className={`flex w-full mb-2 ${isMine ? 'justify-end' : 'justify-start'}`}>
      <div
        className={`max-w-[75%] md:max-w-[60%] rounded-2xl px-4 py-2.5 ${
          isMine
            ? 'bg-blue-500 text-white rounded-br-md shadow-cta'
            : 'bg-panel-raised text-brand-cream ring-1 ring-panel-line rounded-bl-md'
        }`}
      >
        <p className="text-[14.5px] leading-relaxed whitespace-pre-wrap break-words"><Linkified text={message.content} isMine={isMine} /></p>
        <span className={`block text-[10.5px] mt-1 text-right tabular-nums ${isMine ? 'text-white/70' : 'text-panel-dim'}`}>
          {time}
        </span>
      </div>
    </div>
  );
}