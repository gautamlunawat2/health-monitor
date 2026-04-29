import { useState, useRef, useEffect } from 'react';
import { Bot, X, Send, Loader2, ChevronDown, Sparkles } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { MLAnalysis, Vitals } from '../types';

interface Message {
  role: 'user' | 'assistant';
  content: string;
}

interface AIChatProps {
  patientId: number;
  currentVitals?: Vitals;
  ml?: MLAnalysis;
}

const STARTERS = [
  'What do my current vitals mean?',
  'Is my heart rate normal?',
  'Should I be concerned about anything?',
  'Explain the AI risk score',
];

export default function AIChat({ patientId, currentVitals, ml }: AIChatProps) {
  const { token, user } = useApp();
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [streaming, setStreaming] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
      if (!streaming) inputRef.current?.focus();
    }
  }, [messages, open, streaming]);

  async function send(text: string) {
    const userMsg = text.trim();
    if (!userMsg || streaming) return;

    const next: Message[] = [...messages, { role: 'user', content: userMsg }];
    setMessages(next);
    setInput('');
    setStreaming(true);

    // Append a placeholder for the assistant reply
    setMessages(m => [...m, { role: 'assistant', content: '' }]);

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          messages: next,
          patientId,
          userRole: user?.role,
          ml: ml ?? null,
        }),
      });

      if (!res.ok || !res.body) throw new Error('Stream failed');

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        const lines = buffer.split('\n');
        buffer = lines.pop() ?? '';

        for (const line of lines) {
          if (!line.startsWith('data: ')) continue;
          const raw = line.slice(6);
          if (raw === '[DONE]') break;
          try {
            const parsed = JSON.parse(raw);
            if (parsed.text) {
              setMessages(m => {
                const copy = [...m];
                copy[copy.length - 1] = {
                  role: 'assistant',
                  content: copy[copy.length - 1].content + parsed.text,
                };
                return copy;
              });
            }
          } catch { /* ignore malformed */ }
        }
      }
    } catch (err) {
      setMessages(m => {
        const copy = [...m];
        copy[copy.length - 1] = {
          role: 'assistant',
          content: 'Sorry, I encountered an error. Please try again.',
        };
        return copy;
      });
    } finally {
      setStreaming(false);
    }
  }

  return (
    <>
      {/* Floating toggle button */}
      <button
        onClick={() => setOpen(o => !o)}
        className={`fixed bottom-6 right-6 z-50 w-14 h-14 rounded-full shadow-lg flex items-center justify-center transition-all ${
          open ? 'bg-slate-700 text-slate-300' : 'bg-violet-600 text-white hover:bg-violet-500'
        }`}
        title="AI Health Assistant"
      >
        {open ? <ChevronDown className="w-5 h-5" /> : <Sparkles className="w-6 h-6" />}
      </button>

      {/* Chat panel */}
      {open && (
        <div className="fixed bottom-24 right-6 z-50 w-96 max-w-[calc(100vw-3rem)] flex flex-col bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl overflow-hidden"
             style={{ height: '520px' }}>

          {/* Header */}
          <div className="flex items-center gap-2 px-4 py-3 bg-slate-800 border-b border-slate-700 shrink-0">
            <div className="w-7 h-7 rounded-full bg-violet-600 flex items-center justify-center">
              <Bot className="w-4 h-4 text-white" />
            </div>
            <div>
              <p className="text-sm font-semibold text-white">AI Health Assistant</p>
              <p className="text-xs text-slate-400">Powered by Claude · Live vitals context</p>
            </div>
            <button onClick={() => setOpen(false)} className="ml-auto text-slate-500 hover:text-slate-300 transition-colors">
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto p-4 space-y-3 scrollbar-thin">
            {messages.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center gap-4">
                <div className="w-12 h-12 rounded-full bg-violet-600/20 flex items-center justify-center">
                  <Bot className="w-6 h-6 text-violet-400" />
                </div>
                <div className="text-center">
                  <p className="text-sm font-medium text-slate-300">Ask me about the patient's vitals</p>
                  <p className="text-xs text-slate-500 mt-1">I have live access to vitals, ML analysis, and alerts</p>
                </div>
                <div className="flex flex-col gap-2 w-full mt-2">
                  {STARTERS.map(s => (
                    <button
                      key={s}
                      onClick={() => send(s)}
                      className="text-xs text-left px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-slate-300 hover:border-violet-500/50 hover:text-violet-300 transition-colors"
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((m, i) => (
                <div key={i} className={`flex gap-2 ${m.role === 'user' ? 'flex-row-reverse' : 'flex-row'}`}>
                  {m.role === 'assistant' && (
                    <div className="w-6 h-6 rounded-full bg-violet-600 flex items-center justify-center shrink-0 mt-0.5">
                      <Bot className="w-3.5 h-3.5 text-white" />
                    </div>
                  )}
                  <div className={`max-w-[80%] px-3 py-2 rounded-2xl text-sm leading-relaxed whitespace-pre-wrap break-words ${
                    m.role === 'user'
                      ? 'bg-violet-600 text-white rounded-tr-sm'
                      : 'bg-slate-800 text-slate-200 rounded-tl-sm'
                  }`}>
                    {m.content || (m.role === 'assistant' && streaming && i === messages.length - 1 ? (
                      <span className="flex items-center gap-1.5 text-slate-400">
                        <Loader2 className="w-3 h-3 animate-spin" />
                        Thinking…
                      </span>
                    ) : '')}
                  </div>
                </div>
              ))
            )}
            <div ref={bottomRef} />
          </div>

          {/* Input */}
          <div className="p-3 border-t border-slate-700 bg-slate-800 shrink-0">
            <form
              onSubmit={e => { e.preventDefault(); send(input); }}
              className="flex gap-2"
            >
              <input
                ref={inputRef}
                value={input}
                onChange={e => setInput(e.target.value)}
                disabled={streaming}
                placeholder="Ask about vitals, risks, patterns…"
                className="flex-1 bg-slate-700 text-slate-200 placeholder-slate-500 text-sm px-3 py-2 rounded-xl border border-slate-600 focus:outline-none focus:border-violet-500 disabled:opacity-50"
              />
              <button
                type="submit"
                disabled={!input.trim() || streaming}
                className="w-9 h-9 rounded-xl bg-violet-600 text-white flex items-center justify-center hover:bg-violet-500 disabled:opacity-40 disabled:cursor-not-allowed transition-colors shrink-0"
              >
                {streaming ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
              </button>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
