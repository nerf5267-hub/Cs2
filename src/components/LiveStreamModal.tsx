import React, { useState, useEffect, useRef } from 'react';
import { X, Eye, Heart, Gift, Send, Sparkles, CameraOff } from 'lucide-react';

interface LiveProps {
  username: string;
  avatarUrl: string | null;
  onClose: () => void;
  onGainFollowers: (count: number) => void;
}

const STREAM_BOTS = ['@danil_77', '@alina.vibe', '@maks_editz', '@kris_meow', '@artem_pro', '@lera_moon', '@nikita_drift', '@vanya_top'];
const STREAM_MSGS = [
  'Всем привет в чате!',
  'Ооо прямой эфир пошёл 🔥',
  'Передай привет пж!',
  'Топ стрим, сижу с начала',
  'Когда новый видос в реки?',
  'Имба качество 😎',
  'Залетел с рекомендаций!',
  'Ахахахах лучший 😂',
];
const GIFTS = [
  { name: 'Роза 🌹', coins: 10 },
  { name: 'Сердце 💖', coins: 50 },
  { name: 'Спорткар 🏎️', coins: 500 },
  { name: 'Галактика 🌌', coins: 1000 },
];

export const LiveStreamModal: React.FC<LiveProps> = ({ username, avatarUrl, onClose, onGainFollowers }) => {
  const [viewers, setViewers] = useState(48);
  const [streamLikes, setStreamLikes] = useState(120);
  const [coins, setCoins] = useState(0);
  const [messages, setMessages] = useState<{ id: string; user: string; text: string; isGift?: boolean }[]>([
    { id: '1', user: 'Система КС', text: 'Вы в прямом эфире! Зрители из рекомендаций уже подключаются.' },
  ]);
  const [giftBanner, setGiftBanner] = useState<{ user: string; gift: string } | null>(null);
  const [chatInput, setChatInput] = useState('');
  const [camError, setCamError] = useState(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let stream: MediaStream | null = null;
    navigator.mediaDevices
      ?.getUserMedia({ video: { facingMode: 'user' }, audio: false })
      .then((s) => {
        stream = s;
        if (videoRef.current) {
          videoRef.current.srcObject = s;
          videoRef.current.play().catch(() => {});
        }
      })
      .catch(() => setCamError(true));

    return () => {
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  useEffect(() => {
    const timer = setInterval(() => {
      setViewers((v) => v + Math.floor(3 + Math.random() * 24));
      setStreamLikes((l) => l + Math.floor(5 + Math.random() * 40));

      const bot = STREAM_BOTS[Math.floor(Math.random() * STREAM_BOTS.length)];
      if (Math.random() < 0.25) {
        const g = GIFTS[Math.floor(Math.random() * GIFTS.length)];
        setCoins((c) => c + g.coins);
        setGiftBanner({ user: bot, gift: g.name });
        setMessages((prev) => [
          ...prev.slice(-30),
          { id: Date.now().toString() + Math.random(), user: bot, text: `отправил подарок ${g.name}`, isGift: true },
        ]);
        setTimeout(() => setGiftBanner(null), 2600);
      } else {
        const text = STREAM_MSGS[Math.floor(Math.random() * STREAM_MSGS.length)];
        setMessages((prev) => [...prev.slice(-30), { id: Date.now().toString() + Math.random(), user: bot, text }]);
      }

      if (Math.random() < 0.3) {
        onGainFollowers(Math.floor(1 + Math.random() * 3));
      }
    }, 1800);

    return () => clearInterval(timer);
  }, [onGainFollowers]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const sendHostMessage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim()) return;
    setMessages((prev) => [...prev.slice(-30), { id: Date.now().toString(), user: `${username} (Автор)`, text: chatInput.trim() }]);
    setChatInput('');
  };

  return (
    <div className="fixed inset-0 z-50 bg-black flex flex-col justify-between">
      {/* Фон: камера или анимированный градиент */}
      {!camError ? (
        <video ref={videoRef} className="absolute inset-0 w-full h-full object-cover scale-x-[-1]" muted playsInline />
      ) : (
        <div className="absolute inset-0 bg-gradient-to-br from-purple-950 via-zinc-950 to-pink-950 flex flex-col items-center justify-center text-zinc-400">
          <CameraOff className="w-12 h-12 mb-2 text-pink-500/70" />
          <span className="text-xs">Аудио-стрим в прямом эфире</span>
        </div>
      )}

      <div className="absolute inset-0 bg-gradient-to-b from-black/70 via-transparent to-black/90 pointer-events-none" />

      {/* Верхняя панель эфира */}
      <div className="relative z-10 flex items-center justify-between p-4">
        <div className="flex items-center gap-2 bg-black/50 backdrop-blur-md pr-3 pl-1.5 py-1 rounded-full border border-white/10">
          <div className="w-8 h-8 rounded-full bg-pink-600 overflow-hidden flex items-center justify-center font-bold text-xs">
            {avatarUrl ? <img src={avatarUrl} alt="" className="w-full h-full object-cover" /> : username.slice(1, 3).toUpperCase()}
          </div>
          <div>
            <div className="text-xs font-bold leading-none">{username}</div>
            <div className="text-[10px] text-pink-400 mt-0.5 flex items-center gap-1">
              <Heart className="w-2.5 h-2.5 fill-pink-400" /> {streamLikes} • 🪙 {coins}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span className="px-2.5 py-1 rounded-full bg-pink-600 text-[11px] font-bold uppercase tracking-wider animate-pulse">
            LIVE
          </span>
          <span className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-black/60 text-xs font-semibold">
            <Eye className="w-3.5 h-3.5" /> {viewers}
          </span>
          <button onClick={onClose} className="p-2 rounded-full bg-black/60 text-white active:scale-90">
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Плашка подарка */}
      {giftBanner && (
        <div className="relative z-20 mx-4 my-auto w-fit flex items-center gap-2.5 bg-gradient-to-r from-pink-600/90 to-purple-600/90 px-4 py-2.5 rounded-2xl shadow-xl border border-white/20 animate-bounce">
          <Gift className="w-6 h-6 text-yellow-300" />
          <div>
            <div className="text-xs font-bold">{giftBanner.user}</div>
            <div className="text-xs text-yellow-200">{giftBanner.gift}</div>
          </div>
        </div>
      )}

      {/* Нижний чат эфира */}
      <div className="relative z-10 p-4 space-y-3">
        <div className="max-h-52 overflow-y-auto space-y-1.5 no-scrollbar">
          {messages.map((m) => (
            <div
              key={m.id}
              className={`text-xs px-3 py-1.5 rounded-2xl w-fit max-w-[85%] backdrop-blur-sm ${
                m.isGift ? 'bg-gradient-to-r from-amber-500/40 to-pink-600/40 border border-amber-400/40 text-yellow-100 font-semibold' : 'bg-black/45 text-white'
              }`}
            >
              <span className="font-bold text-pink-300 mr-1.5">{m.user}:</span>
              <span>{m.text}</span>
            </div>
          ))}
          <div ref={chatEndRef} />
        </div>

        <form onSubmit={sendHostMessage} className="flex items-center gap-2">
          <input
            type="text"
            value={chatInput}
            onChange={(e) => setChatInput(e.target.value)}
            placeholder="Ответить зрителям..."
            className="flex-1 bg-black/60 border border-white/15 rounded-full px-4 py-2.5 text-xs text-white focus:outline-none focus:border-pink-500"
          />
          <button type="submit" className="p-2.5 rounded-full bg-pink-600 text-white active:scale-95">
            <Send className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setStreamLikes((l) => l + 15)}
            className="p-2.5 rounded-full bg-white/15 text-pink-400 active:scale-90"
          >
            <Sparkles className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  );
};
