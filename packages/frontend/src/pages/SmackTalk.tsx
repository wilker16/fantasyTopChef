import { useEffect, useState, useRef, useCallback } from 'react';
import { useParams } from 'react-router-dom';
import { chatApi } from '../api/smackTalk';
import { Navbar } from '../components/layout/Navbar';
import { LoadingSpinner } from '../components/ui/LoadingSpinner';
import { useAuth } from '../auth/AuthContext';
import type { ChatMessage } from '../types';

const MAX_LENGTH = 500;
const POLL_INTERVAL_MS = 30_000;

export const SmackTalk: React.FC = () => {
  const { leagueId } = useParams<{ leagueId: string }>();
  const { user } = useAuth();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [text, setText] = useState('');
  const [isSending, setIsSending] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  const loadMessages = useCallback(async () => {
    if (!leagueId) return;
    const data = await chatApi.list(leagueId);
    setMessages(data.messages);
    setNextCursor(data.nextCursor);
  }, [leagueId]);

  useEffect(() => {
    loadMessages().finally(() => setIsLoading(false));
    const interval = setInterval(loadMessages, POLL_INTERVAL_MS);
    return () => clearInterval(interval);
  }, [loadMessages]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const loadMore = async () => {
    if (!leagueId || !nextCursor) return;
    const data = await chatApi.list(leagueId, nextCursor);
    setMessages((prev) => [...data.messages, ...prev]);
    setNextCursor(data.nextCursor);
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!leagueId || !text.trim()) return;
    setIsSending(true);
    try {
      const msg = await chatApi.post(leagueId, text.trim());
      setMessages((prev) => [...prev, msg]);
      setText('');
    } finally {
      setIsSending(false);
    }
  };

  if (isLoading) return <><Navbar /><LoadingSpinner /></>;

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      <Navbar />
      <main className="max-w-2xl mx-auto w-full px-4 py-6 flex-1 flex flex-col">
        <h1 className="text-2xl font-bold text-gray-900 mb-4">Smack Talk</h1>

        {/* Load more */}
        {nextCursor && (
          <button onClick={loadMore} className="btn-secondary text-sm mb-4 self-center">
            Load older messages
          </button>
        )}

        {/* Messages */}
        <div className="flex-1 space-y-3 mb-4">
          {messages.length === 0 && (
            <p className="text-gray-400 text-center py-8">No messages yet. Start the smack talk!</p>
          )}
          {messages.map((msg) => {
            const isMe = msg.userId === user?.userId;
            return (
              <div key={msg.messageId} className={`flex items-start gap-3 ${isMe ? 'flex-row-reverse' : ''}`}>
                {/* Avatar */}
                <div className="shrink-0">
                  {msg.userPictureUrl ? (
                    <img
                      src={msg.userPictureUrl}
                      alt={msg.displayName}
                      className="w-8 h-8 rounded-full"
                    />
                  ) : (
                    <div className="w-8 h-8 rounded-full bg-brand-500 flex items-center justify-center text-white text-xs font-bold">
                      {msg.displayName[0]}
                    </div>
                  )}
                </div>
                <div className={`max-w-[70%] ${isMe ? 'items-end' : 'items-start'} flex flex-col`}>
                  <span className={`text-xs text-gray-400 mb-1 ${isMe ? 'text-right' : ''}`}>
                    {isMe
                      ? 'You'
                      : msg.teamName
                        ? `${msg.teamName} (${msg.displayName})`
                        : msg.displayName}
                  </span>
                  <div
                    className={`rounded-2xl px-4 py-2 text-sm ${
                      isMe
                        ? 'bg-brand-500 text-white rounded-tr-sm'
                        : 'bg-white border border-gray-100 text-gray-800 rounded-tl-sm'
                    }`}
                  >
                    {msg.message}
                  </div>
                  <span className="text-xs text-gray-300 mt-1">
                    {new Date(msg.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                </div>
              </div>
            );
          })}
          <div ref={bottomRef} />
        </div>

        {/* Input */}
        <form onSubmit={handleSend} className="flex gap-2">
          <input
            type="text"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Say something spicy..."
            maxLength={MAX_LENGTH}
            className="flex-1 border border-gray-300 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
          />
          <button
            type="submit"
            disabled={isSending || !text.trim()}
            className="btn-primary px-4"
          >
            Send
          </button>
        </form>
        <p className="text-xs text-gray-400 mt-1 text-right">{text.length}/{MAX_LENGTH}</p>
      </main>
    </div>
  );
};
