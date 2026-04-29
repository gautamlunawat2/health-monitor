import { useEffect, useRef, useState } from 'react';
import { MessageCircle, Send } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { Contact, Message } from '../types';

interface ChatPanelProps {
  patientId: number;
  contacts: Contact[];
}

const ROLE_COLORS: Record<string, string> = {
  patient: 'bg-sky-500',
  doctor:  'bg-emerald-500',
  family:  'bg-violet-500',
};

function formatTime(ts: string) {
  const d = new Date(ts);
  return `${d.getHours().toString().padStart(2,'0')}:${d.getMinutes().toString().padStart(2,'0')}`;
}

export default function ChatPanel({ patientId, contacts }: ChatPanelProps) {
  const { user, socket, token, messages, addMessage } = useApp();
  const [selectedContact, setSelectedContact] = useState<Contact | null>(contacts[0] || null);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  // Load message history
  useEffect(() => {
    if (!patientId || !token) return;
    fetch(`/api/messages/${patientId}`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then(r => r.json())
      .then((data: Message[]) => {
        // Seed context messages — already handled by addMessage dedup, but let's just set them
        data.forEach(m => addMessage(m));
      });
  }, [patientId, token]);

  const allMessages = messages[patientId] || [];
  const thread = selectedContact
    ? allMessages.filter(m =>
        (m.sender_id === user!.id && m.receiver_id === selectedContact.id) ||
        (m.receiver_id === user!.id && m.sender_id === selectedContact.id)
      )
    : allMessages;

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [thread.length]);

  async function sendMessage() {
    if (!input.trim() || !selectedContact || !socket) return;
    setLoading(true);
    socket.emit('send_message', {
      receiver_id: selectedContact.id,
      patient_id: patientId,
      content: input.trim(),
    });
    setInput('');
    setLoading(false);
  }

  function handleKey(e: React.KeyboardEvent) {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendMessage(); }
  }

  return (
    <div className="bg-slate-800 rounded-xl border border-slate-700 flex flex-col h-full min-h-0">
      {/* Header */}
      <div className="flex items-center gap-2 px-4 py-3 border-b border-slate-700">
        <MessageCircle className="w-4 h-4 text-sky-400" />
        <span className="font-semibold text-white text-sm">Messages</span>
      </div>

      {/* Contact tabs */}
      {contacts.length > 1 && (
        <div className="flex gap-1 px-3 pt-2 overflow-x-auto">
          {contacts.map(c => (
            <button
              key={c.id}
              onClick={() => setSelectedContact(c)}
              className={`shrink-0 text-xs px-3 py-1 rounded-full font-medium transition-all ${
                selectedContact?.id === c.id
                  ? 'bg-sky-500 text-white'
                  : 'bg-slate-700 text-slate-400 hover:bg-slate-600'
              }`}
            >
              {c.name}
            </button>
          ))}
        </div>
      )}

      {/* Messages */}
      <div className="flex-1 overflow-y-auto scrollbar-thin p-4 space-y-3">
        {thread.length === 0 && (
          <div className="flex items-center justify-center h-full text-slate-500 text-sm">
            No messages yet. Start the conversation.
          </div>
        )}
        {thread.map(msg => {
          const isMe = msg.sender_id === user!.id;
          const color = ROLE_COLORS[msg.sender_role] || 'bg-slate-600';
          return (
            <div key={msg.id} className={`flex ${isMe ? 'justify-end' : 'justify-start'}`}>
              <div className={`max-w-[75%] ${isMe ? 'items-end' : 'items-start'} flex flex-col gap-1`}>
                <div className="flex items-center gap-1.5">
                  {!isMe && (
                    <span className={`text-xs font-bold px-1.5 py-0.5 rounded ${color} text-white`}>
                      {msg.sender_role[0].toUpperCase()}
                    </span>
                  )}
                  <span className="text-xs text-slate-500">{isMe ? 'You' : msg.sender_name}</span>
                  <span className="text-xs text-slate-600">{formatTime(msg.created_at)}</span>
                </div>
                <div className={`px-3 py-2 rounded-2xl text-sm leading-snug ${
                  isMe
                    ? 'bg-sky-500 text-white rounded-br-sm'
                    : 'bg-slate-700 text-slate-200 rounded-bl-sm'
                }`}>
                  {msg.content}
                </div>
              </div>
            </div>
          );
        })}
        <div ref={bottomRef} />
      </div>

      {/* Input */}
      <div className="p-3 border-t border-slate-700">
        {!selectedContact ? (
          <p className="text-center text-xs text-slate-500">Select a contact to message</p>
        ) : (
          <div className="flex gap-2">
            <input
              value={input}
              onChange={e => setInput(e.target.value)}
              onKeyDown={handleKey}
              placeholder={`Message ${selectedContact.name}...`}
              className="flex-1 px-3 py-2 bg-slate-900 border border-slate-600 rounded-lg text-sm text-white placeholder-slate-500 focus:outline-none focus:border-sky-500 transition"
            />
            <button
              onClick={sendMessage}
              disabled={!input.trim() || loading}
              className="p-2 bg-sky-500 hover:bg-sky-400 disabled:bg-slate-700 text-white rounded-lg transition-colors"
            >
              <Send className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
