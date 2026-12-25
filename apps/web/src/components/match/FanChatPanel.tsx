'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { MessageSquare, Send, Loader2, ShieldAlert } from 'lucide-react';
import { ChatMessageDTO } from '@krikbuzz/shared';
import { useAuth } from '@/context/AuthContext';
import { ApiError, apiFetch } from '@/lib/api';

interface FanChatPanelProps {
  matchId: string;
  messages: ChatMessageDTO[];
  wsStatus?: 'connecting' | 'connected' | 'reconnecting' | 'disconnected';
  onMessageSent?: (msg: ChatMessageDTO) => void;
}

export function FanChatPanel({ matchId, messages, wsStatus = 'connected', onMessageSent }: FanChatPanelProps) {
  const { user } = useAuth();
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const trimmed = text.trim();
    if (!trimmed) return;
    if (trimmed.length > 300) {
      setError('Message cannot exceed 300 characters.');
      return;
    }

    setSending(true);
    try {
      const res = await apiFetch<{ message: ChatMessageDTO }>(`/api/matches/${matchId}/chat`, {
        method: 'POST',
        body: JSON.stringify({ text: trimmed }),
      });
      setText('');
      onMessageSent?.(res.message);
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : 'Failed to send message';
      setError(msg);
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="rounded-xl border border-slate-800 bg-[#0d1523] flex flex-col h-[380px]">
      <div className="flex items-center justify-between border-b border-slate-800 px-4 py-3">
        <div className="flex items-center gap-2">
          <MessageSquare className="h-4 w-4 text-emerald-400" />
          <h3 className="text-sm font-semibold text-white">Live Fan Chat</h3>
          <span
            className={`h-2 w-2 rounded-full ${
              wsStatus === 'connected' ? 'bg-emerald-400' : 'bg-amber-400 animate-pulse'
            }`}
            title={`WebSocket: ${wsStatus}`}
          />
        </div>
        <span className="text-[11px] text-slate-400">AI Moderated • 5 msg/10s</span>
      </div>

      <div className="flex-1 overflow-y-auto px-4 py-3 space-y-2.5">
        {messages.length === 0 ? (
          <div className="h-full flex items-center justify-center text-xs text-slate-500">
            No messages yet. Start the matchday banter!
          </div>
        ) : (
          messages.map((m) => (
            <div key={m.id} className="text-xs space-y-0.5">
              <div className="flex items-baseline gap-2">
                <span className="font-semibold text-emerald-400">{m.userName}</span>
                {m.userRole === 'ADMIN' && (
                  <span className="rounded bg-emerald-950 px-1 py-0.2 text-[9px] uppercase text-emerald-300 border border-emerald-700/50">
                    Admin
                  </span>
                )}
                <span className="text-[10px] text-slate-500">
                  {new Date(m.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </span>
              </div>
              <p className="text-slate-200 break-words leading-relaxed">{m.text}</p>
            </div>
          ))
        )}
        <div ref={bottomRef} />
      </div>

      <div className="border-t border-slate-800 p-3 space-y-2">
        {error && (
          <div role="alert" className="flex items-center gap-1.5 rounded bg-rose-950/70 border border-rose-500/40 px-2.5 py-1.5 text-[11px] text-rose-200">
            <ShieldAlert className="h-3.5 w-3.5 shrink-0 text-rose-400" />
            <span>{error}</span>
          </div>
        )}

        {user ? (
          <form onSubmit={handleSubmit} className="flex items-center gap-2">
            <input
              type="text"
              value={text}
              onChange={(e) => setText(e.target.value)}
              maxLength={300}
              placeholder="Cheer for your team..."
              aria-label="Chat message"
              className="flex-1 rounded-md border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-none"
            />
            <button
              type="submit"
              disabled={sending || !text.trim()}
              aria-label="Send chat message"
              className="rounded-md bg-emerald-600 p-2 text-white hover:bg-emerald-500 disabled:opacity-50 transition-colors"
            >
              {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
            </button>
          </form>
        ) : (
          <div className="text-center text-xs text-slate-400 py-1">
            <Link href="/login" className="text-emerald-400 font-medium hover:underline">
              Sign in
            </Link>{' '}
            to join the live fan chat.
          </div>
        )}
      </div>
    </div>
  );
}
