import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bot, MessageCircle, Send, Sparkles, X, ArrowRight } from 'lucide-react';
import { chatbotApi } from '../api/adminApi';
import { FALLBACK_LAPTOP_IMAGE, formatCurrency, getErrorMessage } from '../utils/format';

export function ChatbotWidget() {
  const [open, setOpen] = useState(false);
  const [suggestions, setSuggestions] = useState([
    'Laptop văn phòng dưới 15 triệu',
    'Laptop gaming đồ họa',
    'So sánh cấu hình',
  ]);
  const [messages, setMessages] = useState([
    {
      role: 'assistant',
      content:
        'Xin chào! Tôi là trợ lý AI tư vấn laptop. Hãy cho tôi biết nhu cầu sử dụng (học tập, văn phòng, lập trình, đồ họa, gaming) và ngân sách dự kiến của bạn nhé!',
      products: [],
    },
  ]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const endRef = useRef(null);

  useEffect(() => {
    chatbotApi
      .getSuggestions()
      .then((res) => {
        if (Array.isArray(res?.suggestions) && res.suggestions.length > 0) {
          setSuggestions(res.suggestions);
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (open) {
      endRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, sending, open]);

  const sendMessage = async (text) => {
    const trimmed = String(text || '').trim();
    if (!trimmed || sending) return;

    const userMsg = { role: 'user', content: trimmed, products: [] };
    const nextMessages = [...messages, userMsg];
    setMessages(nextMessages);
    setInput('');
    setSending(true);

    try {
      const historyPayload = nextMessages.slice(-8).map((m) => ({
        role: m.role,
        content: m.content,
      }));

      const res = await chatbotApi.ask({
        message: trimmed,
        history: historyPayload,
      });

      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: res.reply || 'Tôi đã tìm thấy một số mẫu laptop phù hợp cho bạn.',
          products: res.recommended_products || [],
        },
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: `${getErrorMessage(err, 'Dịch vụ AI tạm thời gián đoạn.')} Bạn có thể thử lại hoặc sử dụng bộ lọc sản phẩm trên website nhé.`,
          products: [],
        },
      ]);
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="fixed bottom-5 right-5 z-40">
      {open && (
        <div className="mb-3 w-[calc(100vw-2.5rem)] sm:w-[390px] h-[540px] max-h-[80vh] bg-white rounded-2xl shadow-2xl border border-slate-200 flex flex-col overflow-hidden">
          {/* Header */}
          <div className="px-4 py-3 bg-gradient-to-r from-black to-zinc-800 text-white flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-white/20 flex items-center justify-center">
                <Bot className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-semibold">Trợ lý AI Tư vấn Laptop</h3>
                <div className="flex items-center gap-1.5 text-xs text-primary-100">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                  <span>Trực tuyến 24/7</span>
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="p-1.5 rounded-lg hover:bg-white/15 transition-colors"
              aria-label="Đóng khung chat"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-slate-50">
            {messages.map((msg, idx) => (
              <div
                key={idx}
                className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed whitespace-pre-line ${
                    msg.role === 'user'
                      ? 'bg-primary-600 text-white rounded-br-sm'
                      : 'bg-white text-slate-800 border border-slate-200 rounded-bl-sm shadow-sm'
                  }`}
                >
                  {msg.content}
                </div>

                {msg.products && msg.products.length > 0 && (
                  <div className="mt-2 w-full space-y-2">
                    {msg.products.map((p) => (
                      <Link
                        key={p.id}
                        to={`/products/${p.id}`}
                        onClick={() => setOpen(false)}
                        className="flex items-center gap-3 p-2.5 bg-white rounded-xl border border-slate-200 hover:border-primary-300 hover:shadow-sm transition-all"
                      >
                        <img
                          src={p.image_url || FALLBACK_LAPTOP_IMAGE}
                          alt={p.name}
                          onError={(e) => {
                            e.currentTarget.src = FALLBACK_LAPTOP_IMAGE;
                          }}
                          className="w-14 h-12 rounded-lg object-cover bg-slate-100 shrink-0"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-semibold text-slate-900 truncate">{p.name}</p>
                          <p className="text-[11px] text-slate-500 truncate">
                            {[p.cpu, p.ram, p.gpu].filter(Boolean).join(' • ')}
                          </p>
                          <p className="text-xs font-bold text-rose-600 mt-0.5">
                            {formatCurrency(p.price)}
                          </p>
                        </div>
                        <ArrowRight className="w-4 h-4 text-slate-400 shrink-0" />
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            ))}

            {sending && (
              <div className="flex items-start">
                <div className="bg-white border border-slate-200 rounded-2xl rounded-bl-sm px-4 py-2.5 text-xs text-slate-500 flex items-center gap-2 shadow-sm">
                  <Sparkles className="w-3.5 h-3.5 text-primary-500 animate-spin" />
                  <span>Đang phân tích cấu hình phù hợp...</span>
                </div>
              </div>
            )}
            <div ref={endRef} />
          </div>

          {/* Quick Prompts */}
          <div className="px-3 py-2 bg-white border-t border-slate-100 flex gap-1.5 overflow-x-auto">
            {suggestions.map((prompt, i) => (
              <button
                key={i}
                type="button"
                disabled={sending}
                onClick={() => sendMessage(prompt)}
                className="shrink-0 text-xs px-2.5 py-1.5 rounded-full bg-primary-50 text-primary-700 hover:bg-primary-100 border border-primary-100 transition-colors"
              >
                {prompt}
              </button>
            ))}
          </div>

          {/* Input */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage(input);
            }}
            className="p-3 bg-white border-t border-slate-200 flex items-center gap-2"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Nhập nhu cầu, ngân sách của bạn..."
              className="flex-1 text-sm px-3.5 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-primary-500"
            />
            <button
              type="submit"
              disabled={!input.trim() || sending}
              className="p-2.5 rounded-xl bg-primary-600 text-white hover:bg-primary-700 disabled:bg-slate-300 disabled:cursor-not-allowed transition-colors"
              aria-label="Gửi tin nhắn"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      )}

      {/* Launcher button */}
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="ml-auto flex items-center gap-2 px-4 py-3.5 rounded-full bg-gradient-to-r from-black to-zinc-800 text-white shadow-lg hover:shadow-xl hover:scale-105 transition-all"
        aria-label="Mở Chatbot AI tư vấn"
      >
        {open ? <X className="w-5 h-5" /> : <MessageCircle className="w-5 h-5" />}
        <span className="text-sm font-semibold hidden sm:inline">
          {open ? 'Đóng tư vấn' : 'Tư vấn AI'}
        </span>
      </button>
    </div>
  );
}

