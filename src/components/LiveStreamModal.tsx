import React, { useState, useEffect, useRef } from 'react';
import { X, Eye, Heart, Gift, Send, Camera, CameraOff, Sparkles } from 'lucide-react';

interface LiveStreamModalProps {
  username: string;
  avatarUrl: string | null;
  onClose: (earnedFollowers: number) => void;
}

interface LiveMsg {
  id: string;
  user: string;
  text: string;
  isGift?: boolean;
  isMe?: boolean;
}

const STREAM_BOTS = [
  '@danil_77',
  '@alina.vibe',
  '@maks_editz',
  '@kris_meow',
  '@artem_pro',
  '@nikita_drift',
  '@egor_beats',
  '@vanya_top',
  '@sonya_xo',
];

const STREAM_MESSAGES = [
  'Ку всем! Стрим топ 🔥',
  'Покажи инвентарь в кс!',
  'Привет из реков 👋',
  'Как дела бро?',
  'Сделай эйс на дигле!',
  'Лучший стример в КС ❤️',
  'Залетел со второго акка',
  'Сколько у тебя эло?',
  'Имба стрим, не вырубай!',
  'Передай привет пж 🙏',
];

const STREAM_GIFTS = [
  { name: 'Роза 🌹', coins: 10 },
  { name: 'Керамбит 🗡️', coins: 500 },
  { name: 'Галактика 🌌', coins: 1000 },
  { name: 'Спорткар 🏎️', coins: 2500 },
];

export const LiveStreamModal: React.FC<LiveStreamModalProps> = ({
  username,
  avatarUrl,
  onClose,
}) => {
  const [viewers, setViewers] = useState(48);
  const [likes, setLikes] = useState(120);
  const [coins, setCoins] = useState(0);
  const [earnedSubs, setEarnedSubs] = useState(0);
  const [messages, setMessages] = useState<LiveMsg[]>([
    { id: '1', user: 'Система КС', text: 'Вы в прямом эфире! Зрители из рекомендаций уже подключаются.' },
  ]);
  const [giftBanner, setGiftBanner] = useState<{ user: string; gift: string } | null>(null);
  const [floatingHearts, setFloatingHearts] = useState<number[]>([]);
  const [input, setInput] = useState('');
  const [cameraOn, setCameraOn] = useState(true);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  // Подключаем камеру телефона для эфира (если недоступна — включается красивый анимированный фон)
  useEffect(() => {
    let active = true;
    if (cameraOn && navigator.mediaDevices?.getUserMedia) {
      navigator.mediaDevices
        .getUserMedia({ video: { facingMode: 'user' }, audio: false })
        .then((mediaStream) => {
          if (!active) {
            mediaStream.getTracks().forEach((t) => t.stop());
            return;
          }
          streamRef.current = mediaStream;
          if (videoRef.current) {
            videoRef.current.srcObject = mediaStream;
          }
        })
        .catch(() => setCameraOn(false));
    } else if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }

    return () => {
      active = false;
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, [cameraOn]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // Активность зрителей в прямом эфире
  useEffect(() => {
    const timer = setInterval(() => {
      const bot = STREAM_BOTS[Math.floor(Math.random() * STREAM_BOTS.length)];

      // Прирост зрителей и лайков
      setViewers((v) => Math.max(25, v + Math.floor(-5 + Math.random() * 34)));
      setLikes((l) => l + Math.floor(3 + Math.random() * 18));
      setFloatingHearts((prev) => [...prev.slice(-8), Date.now() + Math.random()]);

      if (Math.random() < 0.25) {
        setEarnedSubs((s) => s + 1);
      }

      // Шанс на подарок от зрителя
      if (Math.random() < 0.22) {
        const gift = STREAM_GIFTS[Math.floor(Math.random() * STREAM_GIFTS.length)];
        setCoins((c) => c + gift.coins);
        setGiftBanner({ user: bot, gift: gift.name });
        setMessages((prev) => [
          ...prev.slice(-35),
          {
            id: Date.now().toString() + Math.random(),
            user: bot,
            text: `отправил подарок ${gift.name}!`,
            isGift: true,
          },
        ]);
        setTimeout(() => setGiftBanner(null), 2600);
      } else {
        const text = STREAM_MESSAGES[Math.floor(Math.random() * STREAM_MESSAGES.length)];
        setMessages((prev) => [
          ...prev.slice(-35),
          { id: Date.now().toString() + Math.random(), user: bot, text },
        ]);
      }
    }, 1800);

    return () => clearInterval(timer);
  }, []);

  const sendMessage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim()) return;
    setMessages((prev) => [
      ...prev.slice(-35),
      { id: Date.now().toString(), user: username, text: input.trim(), isMe: true },
    ]);
    setInput('');
  };

  return (
    <div className="fixed inset-0 z-50 bg-black text-white flex flex-col justify-between overflow-hidden">
      {/* Видео с камеры или неоновый фон */}
      {cameraOn ? (
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted
          className="absolute inset-0 w-full h-full object-cover scale-x-[-1]"
        />
      ) : (
        <div className="absolute inset-0 bg-gradient-to-br from-purple-950 via-zinc-950 to-pink-950 flex flex-col items-center justify-center">
          <div className="w-28 h-28 rounded-full border-4 border-pink-500 overflow-hidden mb-3 shadow-2xl">
            {avatarUrl ? (
              <img src={avatarUrl} alt="" className="w-full h-full object-cover" />
            ) : (
              <div className="w-full h-full bg-pink-600 flex items-center justify-center text-3xl font-bold">
                LIVE
              </div>
            )}
          </div>
          <div className="text-sm text-zinc-300 font-semibold">Голосовой эфир • {username}</div>
        </div>
      )}

      <div className="absolute inset-0 bg-gradient-to-b from-black/60 via-transparent to-black/90 pointer-events-none" />

      {/* Верхняя панель стрима */}
      <div className="relative z-10 flex items-center justify-between px-4 pt-4">
        <div className="flex items-center gap-2 bg-black/50 backdrop-blur-md pr-3 pl-1.5 py-1 rounded-full border border-white/10">
          <div className="w-8 h-8 rounded-full overflow-hidden bg-pink-600 flex items-center justify-center font-bold text-xs">
            {avatarUrl ? (
              <img src={avatarUrl} alt="" className="w-full h-full object-cover" />
            ) : (
              username.replace('@', '').slice(0, 2).toUpperCase()
            )}
          </div>
          <div>
            <div className="text-xs font-bold leading-tight">{username}</div>
            <div className="text-[10px] text-pink-400 font-semibold">❤️ {likes}</div>
          </div>
          <span className="ml-1 px-2 py-0.5 rounded-full bg-pink-600 text-[10px] font-extrabold tracking-wider animate-pulse">
            LIVE
          </span>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1 bg-black/50 backdrop-blur-md px-2.5 py-1.5 rounded-full text-xs font-bold">
            <Eye className="w-3.5 h-3.5 text-pink-400" />
            <span>{viewers}</span>
          </div>

          <button
            onClick={() => setCameraOn((c) => !c)}
            className="p-2 rounded-full bg-black/50 backdrop-blur-md"
          >
            {cameraOn ? <Camera className="w-4 h-4" /> : <CameraOff className="w-4 h-4 text-red-400" />}
          </button>

          <button
            onClick={() => onClose(earnedSubs)}
            className="p-2 rounded-full bg-red-600/90 text-white active:scale-90"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Счётчик монет и баннер подарка */}
      <div className="relative z-10 px-4 mt-2 flex flex-col items-start gap-2">
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/20 border border-amber-400/40 text-xs font-bold text-amber-300 backdrop-blur-md">
          <Sparkles className="w-3.5 h-3.5" />
          <span>Подарки: {coins} монет</span>
        </div>

        {giftBanner && (
          <div className="flex items-center gap-2 px-3.5 py-2 rounded-2xl bg-gradient-to-r from-pink-600/90 to-amber-500/90 text-white text-xs font-bold shadow-xl animate-bounce">
            <Gift className="w-4 h-4" />
            <span>
              {giftBanner.user} подарил {giftBanner.gift}
            </span>
          </div>
        )}
      </div>

      {/* Летящие сердечки справа */}
      <div className="absolute right-4 bottom-24 z-10 flex flex-col items-center gap-1 pointer-events-none">
        {floatingHearts.map((id) => (
          <Heart
            key={id}
            className="w-6 h-6 text-pink-500 fill-pink-500 animate-bounce opacity-80"
          />
        ))}
      </div>

      {/* Нижний чат стрима */}
      <div className="relative z-10 px-4 pb-4 flex flex-col gap-2">
        <div className="max-h-52 overflow-y-auto space-y-1.5 pr-10 no-scrollbar">
          {messages.map((m) => (
            <div
              key={m.id}
              className={`text-xs px-3 py-1.5 rounded-2xl w-fit max-w-full backdrop-blur-md ${
                m.isGift
                  ? 'bg-gradient-to-r from-amber-500/40 to-pink-600/40 border border-amber-400/40 text-amber-200 font-semibold'
                  : m.isMe
                  ? 'bg-pink-600/70 text-white'
                  : 'bg-black/45 text-zinc-100'
              }`}
            >
              <span className="font-bold text-pink-300 mr-1.5">{m.user}:</span>
              <span>{m.text}</span>
            </div>
          ))}
          <div ref={chatEndRef} />
        </div>

        <form onSubmit={sendMessage} className="flex items-center gap-2 pt-1">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Написать в чат эфира..."
            className="flex-1 bg-white/15 backdrop-blur-md border border-white/10 rounded-full px-4 py-2 text-xs text-white placeholder-zinc-300 focus:outline-none"
          />
          <button
            type="submit"
            className="p-2.5 rounded-full bg-pink-600 text-white active:scale-90"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  );
};
