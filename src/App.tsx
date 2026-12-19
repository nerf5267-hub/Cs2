import React, { useState, useEffect, useRef } from 'react';
import {
  Heart,
  MessageCircle,
  PlusSquare,
  User,
  Home,
  Music2,
  Sparkles,
  WifiOff,
  Trash2,
  Volume2,
  VolumeX,
  Video,
  Image as ImageIcon,
  Eye,
  Flame,
  Bell,
  Camera,
  Pencil,
  Check,
} from 'lucide-react';
import { OfflinePost, getAllPosts, savePost, deletePostFromDB } from './lib/offline-db';

const BOT_NAMES = [
  '@danil_77',
  '@alina.vibe',
  '@maks_editz',
  '@kris_meow',
  '@artem_pro',
  '@lera_moon',
  '@nikita_drift',
  '@sonya_xo',
  '@dima_flex',
  '@vanya_top',
  '@masha_star',
  '@egor_beats',
  '@polina_tt',
  '@ilya_night',
];

const BOT_COMMENTS_NORMAL = [
  'Норм видос 👍',
  'Прикольно вышло',
  'Жиза 😂',
  'А что за трек?',
  'Лайк авансом',
  'Неплохо!',
  'Продолжай снимать',
];

const BOT_COMMENTS_VIRAL = [
  'ЭТО В РЕКИ 🔥🔥🔥',
  'Почему так мало лайков?! В топ срочно!',
  'Лучшее что я видел за сегодня 😭❤️',
  'Подписался сразу, контент пушка!',
  'Пересматриваю уже 5 раз 😂🔥',
  'Алгоритмы не подвели, залетело!',
  'Имба полная, жду вторую часть!',
];

const DEFAULT_POSTS: OfflinePost[] = [
  {
    id: 'default-1',
    author: '@ks_official',
    caption: 'Добро пожаловать в КС! Выкладывай сколько угодно клипов — теневых банов нет 🔥',
    sound: 'КС Original Sound — Offline Beat',
    views: 12400,
    likes: 1420,
    liked: false,
    viralScore: 3,
    bgGradient: 'from-purple-900 via-black to-pink-900',
    emoji: '🚀',
    comments: [{ id: 'c1', user: '@maks_editz', text: 'Оффлайн реки работают имбово!' }],
    createdAt: 1,
  },
  {
    id: 'default-2',
    author: '@night_coder',
    caption: 'Слабые видео набирают пару десятков просмотров, а удачные улетают в рекомендации 📈',
    sound: 'Phonk Drift 2026 (No Internet)',
    views: 5300,
    likes: 894,
    liked: false,
    viralScore: 2,
    bgGradient: 'from-emerald-950 via-zinc-950 to-cyan-950',
    emoji: '🎧',
    comments: [],
    createdAt: 2,
  },
];

function formatCount(n: number): string {
  if (n >= 1_000_000) return (n / 1_000_000).toFixed(1) + 'M';
  if (n >= 10_000) return Math.floor(n / 1000) + 'K';
  if (n >= 1_000) return (n / 1000).toFixed(1) + 'K';
  return String(n);
}

export default function App() {
  const [tab, setTab] = useState<'feed' | 'create' | 'profile'>('feed');
  const [feedMode, setFeedMode] = useState<'recs' | 'mine'>('recs');
  const [posts, setPosts] = useState<OfflinePost[]>([]);
  const [feedOrder, setFeedOrder] = useState<string[]>([]);
  const [isOffline, setIsOffline] = useState(!navigator.onLine);
  const [isMuted, setIsMuted] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);

  // Профиль: никнейм и аватарка (сохраняются в localStorage)
  const [username, setUsername] = useState<string>(() => {
    return localStorage.getItem('ks_profile_username') || '@я_создатель';
  });
  const [avatarUrl, setAvatarUrl] = useState<string | null>(() => {
    return localStorage.getItem('ks_profile_avatar');
  });
  const [isEditingName, setIsEditingName] = useState(false);
  const [nameInput, setNameInput] = useState(username);

  const [followers, setFollowers] = useState<number>(() => {
    const saved = localStorage.getItem('ks_followers_count');
    return saved ? Number(saved) : 14;
  });
  const [botToast, setBotToast] = useState<string | null>(null);

  const [activeCommentPostId, setActiveCommentPostId] = useState<string | null>(null);
  const [commentText, setCommentText] = useState('');
  const [heartAnimId, setHeartAnimId] = useState<string | null>(null);

  const [caption, setCaption] = useState('');
  const [sound, setSound] = useState('Оригинальный звук — КС');
  const [emoji, setEmoji] = useState('🔥');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | undefined>(undefined);
  const [previewType, setPreviewType] = useState<'image' | 'video' | undefined>(undefined);
  const [saving, setSaving] = useState(false);

  const videoRefs = useRef<Record<string, HTMLVideoElement | null>>({});
  const postsRef = useRef<OfflinePost[]>([]);
  postsRef.current = posts;
  const usernameRef = useRef(username);
  usernameRef.current = username;

  const blobUrlCacheRef = useRef<Record<string, string>>({});

  const isMyPost = (p: OfflinePost) =>
    p.author === username || p.author === '@я_создатель' || !p.id.startsWith('default-');

  const getMediaUrl = (post: OfflinePost): string | undefined => {
    if (!post.mediaBlob) return undefined;
    if (!blobUrlCacheRef.current[post.id]) {
      blobUrlCacheRef.current[post.id] = URL.createObjectURL(post.mediaBlob);
    }
    return blobUrlCacheRef.current[post.id];
  };

  useEffect(() => {
    localStorage.setItem('ks_followers_count', String(followers));
  }, [followers]);

  // Смена аватарки (сжимаем через canvas, чтобы без проблем сохранилась оффлайн)
  const handleAvatarChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const img = new Image();
    const tempUrl = URL.createObjectURL(file);
    img.onload = () => {
      const canvas = document.createElement('canvas');
      const size = 256;
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        const minSide = Math.min(img.width, img.height);
        const sx = (img.width - minSide) / 2;
        const sy = (img.height - minSide) / 2;
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
        setAvatarUrl(dataUrl);
        try {
          localStorage.setItem('ks_profile_avatar', dataUrl);
        } catch {}
      }
      URL.revokeObjectURL(tempUrl);
    };
    img.src = tempUrl;
  };

  // Сохранение нового ника и обновление во всех своих постах
  const saveNewUsername = async () => {
    let clean = nameInput.trim();
    if (!clean) return;
    if (!clean.startsWith('@')) clean = '@' + clean;

    setUsername(clean);
    setNameInput(clean);
    setIsEditingName(false);
    localStorage.setItem('ks_profile_username', clean);

    const updatedPosts = await Promise.all(
      posts.map(async (p) => {
        if (!p.id.startsWith('default-')) {
          const next = { ...p, author: clean };
          await savePost(next).catch(() => {});
          return next;
        }
        return p;
      })
    );
    setPosts(updatedPosts);
  };

  const rebuildFeedOrder = (list: OfflinePost[], mode: 'recs' | 'mine') => {
    const filtered = mode === 'mine' ? list.filter((p) => !p.id.startsWith('default-')) : [...list];
    if (mode === 'recs') {
      filtered.sort((a, b) => {
        const aFresh = Date.now() - a.createdAt < 120000 ? 5000 : 0;
        const bFresh = Date.now() - b.createdAt < 120000 ? 5000 : 0;
        return b.views + b.likes * 5 + bFresh - (a.views + a.likes * 5 + aFresh);
      });
    }
    setFeedOrder(filtered.map((p) => p.id));
  };

  // Загрузка постов при старте
  useEffect(() => {
    (async () => {
      try {
        let dbPosts = await getAllPosts();
        if (dbPosts.length === 0) {
          for (const p of DEFAULT_POSTS) {
            await savePost(p);
          }
          dbPosts = DEFAULT_POSTS;
        }

        const lastVisit = Number(localStorage.getItem('ks_last_active_ts') || Date.now());
        const minutesAway = Math.min(180, Math.max(0, Math.floor((Date.now() - lastVisit) / 60000)));

        if (minutesAway >= 1) {
          let newSubs = 0;
          const updated = await Promise.all(
            dbPosts.map(async (p) => {
              if (p.id.startsWith('default-')) return p;
              const mult = p.viralScore === 3 ? 18 : p.viralScore === 2 ? 4 : 0.7;
              const addedViews = Math.floor(minutesAway * mult * (0.7 + Math.random() * 0.8));
              if (addedViews <= 0) return p;
              const addedLikes = Math.floor(addedViews * (0.08 + Math.random() * 0.08));
              newSubs += Math.floor(addedLikes * 0.15);

              const nextPost: OfflinePost = {
                ...p,
                views: p.views + addedViews,
                likes: p.likes + addedLikes,
              };
              await savePost(nextPost);
              return nextPost;
            })
          );
          dbPosts = updated;
          if (newSubs > 0) {
            setFollowers((f) => f + newSubs);
            setBotToast(`Пока тебя не было: +${newSubs} новых подписчиков!`);
            setTimeout(() => setBotToast(null), 4000);
          }
        }

        localStorage.setItem('ks_last_active_ts', String(Date.now()));
        setPosts(dbPosts);
        rebuildFeedOrder(dbPosts, 'recs');
      } catch {
        setPosts(DEFAULT_POSTS);
        rebuildFeedOrder(DEFAULT_POSTS, 'recs');
      }
    })();
  }, []);

  // Таймер ботов
  useEffect(() => {
    const interval = setInterval(async () => {
      localStorage.setItem('ks_last_active_ts', String(Date.now()));
      const current = postsRef.current;
      const myPosts = current.filter((p) => !p.id.startsWith('default-'));
      if (myPosts.length === 0) return;

      const weighted: OfflinePost[] = [];
      myPosts.forEach((p, idx) => {
        const ageBonus = idx < 5 ? 2 : 1;
        const viralBonus = p.viralScore === 3 ? 4 : p.viralScore === 2 ? 2 : 1;
        for (let i = 0; i < ageBonus * viralBonus; i++) weighted.push(p);
      });

      const target = weighted[Math.floor(Math.random() * weighted.length)];
      if (!target) return;

      const maxCap = target.viralScore === 3 ? 250000 : target.viralScore === 2 ? 8500 : 190;
      if (target.views >= maxCap && Math.random() > 0.15) return;

      const viewBurst =
        target.viralScore === 3
          ? Math.floor(45 + Math.random() * 190)
          : target.viralScore === 2
          ? Math.floor(8 + Math.random() * 35)
          : Math.floor(1 + Math.random() * 6);

      const likeChance = target.viralScore === 3 ? 0.85 : target.viralScore === 2 ? 0.55 : 0.25;
      const addedLikes =
        Math.random() < likeChance
          ? Math.max(1, Math.floor(viewBurst * (0.09 + Math.random() * 0.09)))
          : 0;

      const botName = BOT_NAMES[Math.floor(Math.random() * BOT_NAMES.length)];

      const commentChance = target.viralScore === 3 ? 0.28 : target.viralScore === 2 ? 0.12 : 0.04;
      let nextComments = target.comments;
      if (Math.random() < commentChance && target.comments.length < 40) {
        const pool = target.viralScore >= 2 ? BOT_COMMENTS_VIRAL : BOT_COMMENTS_NORMAL;
        const text = pool[Math.floor(Math.random() * pool.length)];
        nextComments = [
          ...target.comments,
          { id: Date.now().toString() + Math.random(), user: botName, text },
        ];
        setBotToast(`${botName} прокомментировал: «${text}»`);
        setTimeout(() => setBotToast(null), 3200);
      } else if (addedLikes > 0 && Math.random() < 0.22) {
        const subGain = target.viralScore === 3 ? Math.floor(1 + Math.random() * 4) : 1;
        setFollowers((f) => f + subGain);
        setBotToast(`${botName} подписался на ${usernameRef.current} (+${subGain})`);
        setTimeout(() => setBotToast(null), 2800);
      }

      const updatedPost: OfflinePost = {
        ...target,
        views: target.views + viewBurst,
        likes: target.likes + addedLikes,
        comments: nextComments,
      };

      setPosts((prev) => prev.map((p) => (p.id === updatedPost.id ? updatedPost : p)));
      await savePost(updatedPost).catch(() => {});
    }, 4500);

    return () => clearInterval(interval);
  }, []);

  const displayedPosts = React.useMemo(() => {
    const map = new Map(posts.map((p) => [p.id, p]));
    const ordered = feedOrder.map((id) => map.get(id)).filter(Boolean) as OfflinePost[];
    posts.forEach((p) => {
      if (!feedOrder.includes(p.id) && (feedMode === 'recs' || !p.id.startsWith('default-'))) {
        ordered.unshift(p);
      }
    });
    return ordered;
  }, [posts, feedOrder, feedMode]);

  useEffect(() => {
    displayedPosts.forEach((p, idx) => {
      const vid = videoRefs.current[p.id];
      if (!vid) return;
      if (tab === 'feed' && idx === activeIndex) {
        vid.muted = isMuted;
        if (vid.paused) {
          vid.play().catch(() => {
            vid.muted = true;
            vid.play().catch(() => {});
          });
        }
      } else {
        vid.pause();
      }
    });
  }, [activeIndex, isMuted, tab, feedOrder]);

  useEffect(() => {
    const onOffline = () => setIsOffline(true);
    const onOnline = () => setIsOffline(false);
    window.addEventListener('offline', onOffline);
    window.addEventListener('online', onOnline);
    return () => {
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('online', onOnline);
    };
  }, []);

  const handleScroll = (e: React.UIEvent<HTMLDivElement>) => {
    const container = e.currentTarget;
    const idx = Math.round(container.scrollTop / container.clientHeight);
    if (idx !== activeIndex) {
      setActiveIndex(idx);
    }
  };

  const toggleLike = async (id: string, forceLike = false) => {
    let updatedPost: OfflinePost | undefined;
    setPosts((prev) =>
      prev.map((p) => {
        if (p.id !== id) return p;
        const nextLiked = forceLike ? true : !p.liked;
        updatedPost = {
          ...p,
          liked: nextLiked,
          likes: nextLiked ? (p.liked ? p.likes : p.likes + 1) : p.likes - 1,
        };
        return updatedPost;
      })
    );
    if (updatedPost) {
      await savePost(updatedPost).catch(() => {});
    }
  };

  const handleDoubleTap = (id: string) => {
    toggleLike(id, true);
    setHeartAnimId(id);
    setTimeout(() => setHeartAnimId(null), 700);
  };

  const handleFilePick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (previewUrl) URL.revokeObjectURL(previewUrl);

    setSelectedFile(file);
    setPreviewUrl(URL.createObjectURL(file));
    setPreviewType(file.type.startsWith('video/') ? 'video' : 'image');
  };

  const createPost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!caption.trim() && !selectedFile) return;
    setSaving(true);

    const gradients = [
      'from-indigo-950 via-black to-purple-950',
      'from-rose-950 via-zinc-950 to-orange-950',
      'from-teal-950 via-black to-blue-950',
    ];

    const roll = Math.random();
    const hasVideoBonus = previewType === 'video' ? 0.1 : 0;
    const finalRoll = roll + hasVideoBonus;
    const viralScore = finalRoll > 0.8 ? 3 : finalRoll > 0.45 ? 2 : 1;

    const newPost: OfflinePost = {
      id: Date.now().toString() + Math.random().toString(36).slice(2, 6),
      author: username,
      caption: caption.trim() || 'Новый клип в КС',
      sound: sound.trim() || `Оригинальный звук — ${username}`,
      views: 1,
      likes: 0,
      liked: false,
      viralScore,
      bgGradient: gradients[Math.floor(Math.random() * gradients.length)],
      emoji,
      mediaBlob: selectedFile || undefined,
      mediaType: previewType,
      comments: [],
      createdAt: Date.now(),
    };

    try {
      await savePost(newPost);
      const nextPosts = [newPost, ...posts];
      setPosts(nextPosts);
      setFeedOrder((prev) => [newPost.id, ...prev]);
      setCaption('');
      setSelectedFile(null);
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      setPreviewUrl(undefined);
      setPreviewType(undefined);
      setActiveIndex(0);
      setFeedMode('recs');
      setTab('feed');
    } finally {
      setSaving(false);
    }
  };

  const addComment = async (postId: string) => {
    if (!commentText.trim()) return;
    let updatedPost: OfflinePost | undefined;
    setPosts((prev) =>
      prev.map((p) => {
        if (p.id !== postId) return p;
        updatedPost = {
          ...p,
          comments: [
            ...p.comments,
            { id: Date.now().toString(), user: username, text: commentText.trim() },
          ],
        };
        return updatedPost;
      })
    );
    setCommentText('');
    if (updatedPost) {
      await savePost(updatedPost).catch(() => {});
    }
  };

  const deletePost = async (id: string) => {
    await deletePostFromDB(id).catch(() => {});
    if (blobUrlCacheRef.current[id]) {
      URL.revokeObjectURL(blobUrlCacheRef.current[id]);
      delete blobUrlCacheRef.current[id];
    }
    setPosts((prev) => prev.filter((p) => p.id !== id));
    setFeedOrder((prev) => prev.filter((item) => item !== id));
  };

  const toggleVideoPlay = (id: string) => {
    const vid = videoRefs.current[id];
    if (!vid) return;
    if (vid.paused) {
      vid.muted = isMuted;
      vid.play().catch(() => {});
    } else {
      vid.pause();
    }
  };

  const activePost = posts.find((p) => p.id === activeCommentPostId);
  const myPostsCount = posts.filter((p) => !p.id.startsWith('default-')).length;
  const totalLikes = posts
    .filter((p) => !p.id.startsWith('default-'))
    .reduce((acc, p) => acc + p.likes, 0);

  return (
    <div className="flex flex-col h-full w-full bg-black text-white relative">
      {/* Верхняя панель */}
      <div className="absolute top-0 left-0 right-0 z-20 flex items-center justify-between px-4 pt-3 pb-2 bg-gradient-to-b from-black/85 to-transparent">
        <div className="flex items-center gap-1.5 font-bold text-lg tracking-wide">
          <Sparkles className="w-5 h-5 text-pink-500" />
          <span>КС</span>
        </div>

        {tab === 'feed' && (
          <div className="flex items-center gap-3 text-xs font-bold">
            <button
              onClick={() => {
                setFeedMode('mine');
                rebuildFeedOrder(posts, 'mine');
                setActiveIndex(0);
              }}
              className={`pb-1 transition ${
                feedMode === 'mine'
                  ? 'text-white border-b-2 border-pink-500'
                  : 'text-zinc-400'
              }`}
            >
              Мои ({myPostsCount})
            </button>
            <button
              onClick={() => {
                setFeedMode('recs');
                rebuildFeedOrder(posts, 'recs');
                setActiveIndex(0);
              }}
              className={`pb-1 transition ${
                feedMode === 'recs'
                  ? 'text-white border-b-2 border-pink-500'
                  : 'text-zinc-400'
              }`}
            >
              Рекомендации
            </button>
          </div>
        )}

        <div className="flex items-center gap-1.5">
          <button
            onClick={() => setIsMuted((m) => !m)}
            className="p-1.5 rounded-full bg-white/15 backdrop-blur-md active:scale-95 transition"
          >
            {isMuted ? (
              <VolumeX className="w-4 h-4 text-red-400" />
            ) : (
              <Volume2 className="w-4 h-4 text-emerald-400" />
            )}
          </button>

          <div className="flex items-center gap-1 text-[11px] px-2 py-1 rounded-full bg-white/10 backdrop-blur-md">
            <WifiOff className="w-3 h-3 text-emerald-400" />
            <span>{isOffline ? 'Оффлайн' : 'Кэш'}</span>
          </div>
        </div>
      </div>

      {/* Уведомление от ботов */}
      {botToast && (
        <div className="absolute top-14 left-4 right-4 z-30 flex items-center gap-2 bg-zinc-900/95 border border-pink-500/40 text-xs text-white px-3.5 py-2 rounded-2xl shadow-lg backdrop-blur-md pointer-events-none">
          <Bell className="w-4 h-4 text-pink-400 shrink-0" />
          <span className="truncate">{botToast}</span>
        </div>
      )}

      {/* Вкладка ЛЕНТА */}
      {tab === 'feed' && (
        <div
          onScroll={handleScroll}
          className="flex-1 overflow-y-scroll snap-y snap-mandatory no-scrollbar"
        >
          {displayedPosts.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center px-6 text-zinc-400">
              <p className="text-sm mb-3">У тебя пока нет своих клипов</p>
              <button
                onClick={() => setTab('create')}
                className="px-4 py-2 rounded-xl bg-pink-600 text-white text-xs font-bold"
              >
                Создать первый клип +
              </button>
            </div>
          ) : (
            displayedPosts.map((post) => {
              const url = getMediaUrl(post);
              const isTrending = post.views >= 3000;
              const showMyAvatar = isMyPost(post) && avatarUrl;
              return (
                <div
                  key={post.id}
                  onDoubleClick={() => handleDoubleTap(post.id)}
                  onClick={() => post.mediaType === 'video' && toggleVideoPlay(post.id)}
                  className={`relative h-full w-full snap-start flex flex-col justify-end bg-gradient-to-br ${post.bgGradient} overflow-hidden`}
                >
                  {url ? (
                    post.mediaType === 'video' ? (
                      <video
                        ref={(el) => {
                          videoRefs.current[post.id] = el;
                        }}
                        src={url}
                        className="absolute inset-0 w-full h-full object-cover"
                        loop
                        playsInline
                      />
                    ) : (
                      <img
                        src={url}
                        alt=""
                        className="absolute inset-0 w-full h-full object-cover"
                      />
                    )
                  ) : (
                    <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                      <div className="text-8xl animate-bounce select-none">{post.emoji}</div>
                    </div>
                  )}

                  {heartAnimId === post.id && (
                    <div className="absolute inset-0 flex items-center justify-center z-30 pointer-events-none">
                      <Heart className="w-28 h-28 text-pink-500 fill-pink-500 animate-ping" />
                    </div>
                  )}

                  <div className="absolute inset-x-0 bottom-0 h-64 bg-gradient-to-t from-black/95 via-black/50 to-transparent pointer-events-none" />

                  <div
                    onClick={(e) => e.stopPropagation()}
                    className="relative z-10 flex items-end justify-between px-4 pb-6 gap-3"
                  >
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <span className="font-bold text-base">
                          {isMyPost(post) ? username : post.author}
                        </span>
                        {isTrending && (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-gradient-to-r from-orange-500 to-pink-600 text-white">
                            <Flame className="w-3 h-3" /> В реках
                          </span>
                        )}
                      </div>
                      <p className="text-sm text-zinc-200 leading-snug mb-3 break-words">
                        {post.caption}
                      </p>
                      <div className="flex items-center gap-2 text-xs text-zinc-300 bg-white/10 w-fit max-w-full px-3 py-1.5 rounded-full backdrop-blur-sm">
                        <Music2 className="w-3.5 h-3.5 shrink-0 text-pink-400" />
                        <span className="truncate">{post.sound}</span>
                      </div>
                    </div>

                    <div className="flex flex-col items-center gap-4 pb-1">
                      {/* Аватар автора над кнопкой лайка как в TikTok */}
                      <button
                        onClick={() => setTab('profile')}
                        className="relative w-11 h-11 rounded-full border-2 border-white overflow-hidden bg-gradient-to-tr from-pink-500 to-purple-600 flex items-center justify-center font-bold text-sm shadow-md"
                      >
                        {showMyAvatar ? (
                          <img src={avatarUrl!} alt="ava" className="w-full h-full object-cover" />
                        ) : (
                          <span>{(isMyPost(post) ? username : post.author).replace('@', '').slice(0, 2).toUpperCase()}</span>
                        )}
                      </button>

                      <button
                        onClick={() => toggleLike(post.id)}
                        className="flex flex-col items-center gap-1 active:scale-90 transition"
                      >
                        <div className="p-2.5 rounded-full bg-white/10 backdrop-blur-md">
                          <Heart
                            className={`w-7 h-7 ${
                              post.liked ? 'text-pink-500 fill-pink-500' : 'text-white'
                            }`}
                          />
                        </div>
                        <span className="text-xs font-semibold">{formatCount(post.likes)}</span>
                      </button>

                      <button
                        onClick={() => setActiveCommentPostId(post.id)}
                        className="flex flex-col items-center gap-1 active:scale-90 transition"
                      >
                        <div className="p-2.5 rounded-full bg-white/10 backdrop-blur-md">
                          <MessageCircle className="w-7 h-7 text-white" />
                        </div>
                        <span className="text-xs font-semibold">{post.comments.length}</span>
                      </button>

                      <div className="flex flex-col items-center gap-0.5 text-zinc-300">
                        <Eye className="w-5 h-5" />
                        <span className="text-[11px] font-semibold">{formatCount(post.views)}</span>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* Вкладка СОЗДАТЬ */}
      {tab === 'create' && (
        <div className="flex-1 overflow-y-auto pt-16 px-4 pb-6">
          <h2 className="text-xl font-bold mb-1">Новый клип (без лимитов и банов)</h2>
          <p className="text-xs text-zinc-400 mb-4">
            Публикуется от имени <span className="text-pink-400 font-semibold">{username}</span>
          </p>
          <form onSubmit={createPost} className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <label className="flex flex-col items-center justify-center gap-2 p-4 rounded-2xl bg-gradient-to-br from-pink-600/30 to-purple-600/30 border border-pink-500/40 cursor-pointer active:scale-95 transition">
                <Video className="w-7 h-7 text-pink-400" />
                <span className="text-xs font-semibold text-center">Снять видео на камеру</span>
                <input
                  type="file"
                  accept="video/*"
                  capture="environment"
                  onChange={handleFilePick}
                  className="hidden"
                />
              </label>

              <label className="flex flex-col items-center justify-center gap-2 p-4 rounded-2xl bg-zinc-900 border border-zinc-800 cursor-pointer active:scale-95 transition">
                <ImageIcon className="w-7 h-7 text-purple-400" />
                <span className="text-xs font-semibold text-center">Выбрать из галереи</span>
                <input
                  type="file"
                  accept="video/*,image/*"
                  onChange={handleFilePick}
                  className="hidden"
                />
              </label>
            </div>

            {previewUrl && (
              <div className="relative rounded-2xl overflow-hidden bg-zinc-900 max-h-60 flex items-center justify-center">
                {previewType === 'video' ? (
                  <video src={previewUrl} className="max-h-60 w-auto" controls />
                ) : (
                  <img src={previewUrl} alt="preview" className="max-h-60 w-auto" />
                )}
              </div>
            )}

            <div>
              <label className="block text-xs text-zinc-400 mb-1.5">Описание клипа</label>
              <textarea
                value={caption}
                onChange={(e) => setCaption(e.target.value)}
                rows={2}
                placeholder="Напиши описание..."
                className="w-full rounded-xl bg-zinc-900 border border-zinc-800 p-3 text-sm text-white focus:outline-none focus:border-pink-500"
              />
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div className="col-span-2">
                <label className="block text-xs text-zinc-400 mb-1.5">Название звука</label>
                <input
                  type="text"
                  value={sound}
                  onChange={(e) => setSound(e.target.value)}
                  className="w-full rounded-xl bg-zinc-900 border border-zinc-800 px-3 py-2.5 text-sm text-white focus:outline-none focus:border-pink-500"
                />
              </div>
              <div>
                <label className="block text-xs text-zinc-400 mb-1.5">Смайл фона</label>
                <input
                  type="text"
                  value={emoji}
                  onChange={(e) => setEmoji(e.target.value)}
                  maxLength={4}
                  className="w-full rounded-xl bg-zinc-900 border border-zinc-800 px-3 py-2.5 text-sm text-center text-white focus:outline-none focus:border-pink-500"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={saving}
              className="w-full py-3.5 rounded-xl bg-gradient-to-r from-pink-600 to-purple-600 font-bold text-sm active:scale-98 transition disabled:opacity-50"
            >
              {saving ? 'Загружаю в алгоритм...' : 'Опубликовать в КС'}
            </button>
          </form>
        </div>
      )}

      {/* Вкладка ПРОФИЛЬ */}
      {tab === 'profile' && (
        <div className="flex-1 overflow-y-auto pt-16 px-4 pb-6">
          <div className="flex flex-col items-center text-center mb-6">
            {/* Кликабельная аватарка с загрузкой фото */}
            <label className="relative w-24 h-24 rounded-full bg-gradient-to-tr from-pink-500 to-purple-600 flex items-center justify-center text-3xl font-bold mb-3 cursor-pointer group overflow-hidden border-2 border-pink-500/50 shadow-lg">
              {avatarUrl ? (
                <img src={avatarUrl} alt="avatar" className="w-full h-full object-cover" />
              ) : (
                <span>{username.replace('@', '').slice(0, 2).toUpperCase()}</span>
              )}
              <div className="absolute inset-0 bg-black/45 flex items-center justify-center opacity-90">
                <Camera className="w-6 h-6 text-white" />
              </div>
              <input
                type="file"
                accept="image/*"
                onChange={handleAvatarChange}
                className="hidden"
              />
            </label>
            <span className="text-[11px] text-zinc-400 mb-2">Нажми на фото, чтобы сменить аву</span>

            {/* Редактируемый никнейм */}
            {isEditingName ? (
              <div className="flex items-center gap-2 mt-1">
                <input
                  type="text"
                  value={nameInput}
                  onChange={(e) => setNameInput(e.target.value)}
                  placeholder="@denjell"
                  autoFocus
                  className="bg-zinc-900 border border-pink-500 rounded-xl px-3 py-1.5 text-sm font-bold text-white text-center focus:outline-none"
                />
                <button
                  onClick={saveNewUsername}
                  className="p-2 rounded-xl bg-pink-600 text-white active:scale-95"
                >
                  <Check className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <button
                onClick={() => {
                  setNameInput(username);
                  setIsEditingName(true);
                }}
                className="flex items-center gap-1.5 font-bold text-lg hover:text-pink-400 transition"
              >
                <span>{username}</span>
                <Pencil className="w-4 h-4 text-zinc-400" />
              </button>
            )}

            <div className="text-xs text-emerald-400 mt-1.5">● Статус аккаунта: Без ограничений</div>

            <div className="grid grid-cols-3 gap-3 w-full mt-4 bg-zinc-900/90 p-3.5 rounded-2xl">
              <div>
                <div className="font-bold text-base">{formatCount(followers)}</div>
                <div className="text-xs text-zinc-400">Подписчиков</div>
              </div>
              <div>
                <div className="font-bold text-base">{myPostsCount}</div>
                <div className="text-xs text-zinc-400">Клипов</div>
              </div>
              <div>
                <div className="font-bold text-base">{formatCount(totalLikes)}</div>
                <div className="text-xs text-zinc-400">Лайков</div>
              </div>
            </div>
          </div>

          <h3 className="text-sm font-semibold text-zinc-400 mb-3">Статистика клипов</h3>
          <div className="space-y-2.5">
            {posts.map((p) => (
              <div
                key={p.id}
                className="flex items-center justify-between bg-zinc-900 border border-zinc-800 rounded-xl p-3"
              >
                <div className="min-w-0 pr-3">
                  <div className="flex items-center gap-1.5">
                    <span className="text-sm font-medium truncate">
                      {p.mediaType === 'video' ? '🎬 ' : p.mediaType === 'image' ? '🖼️ ' : ''}
                      {p.caption}
                    </span>
                    {p.views >= 3000 && (
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-pink-600/30 text-pink-300 shrink-0">
                        🔥 Реки
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-zinc-400 mt-0.5">
                    👁 {formatCount(p.views)} • ❤️ {formatCount(p.likes)} • 💬 {p.comments.length}
                  </div>
                </div>
                <button
                  onClick={() => deletePost(p.id)}
                  className="p-2 text-zinc-400 hover:text-red-400"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Нижняя панель навигации */}
      <div className="h-14 bg-black border-t border-zinc-900 flex items-center justify-around px-2 shrink-0 z-20">
        <button
          onClick={() => setTab('feed')}
          className={`flex flex-col items-center gap-0.5 text-xs ${
            tab === 'feed' ? 'text-white font-semibold' : 'text-zinc-500'
          }`}
        >
          <Home className="w-5 h-5" />
          <span>Лента</span>
        </button>

        <button
          onClick={() => setTab('create')}
          className="flex items-center justify-center bg-gradient-to-r from-pink-500 to-purple-600 text-white px-4 py-1.5 rounded-xl active:scale-95 transition"
        >
          <PlusSquare className="w-5 h-5" />
        </button>

        <button
          onClick={() => setTab('profile')}
          className={`flex flex-col items-center gap-0.5 text-xs ${
            tab === 'profile' ? 'text-white font-semibold' : 'text-zinc-500'
          }`}
        >
          <User className="w-5 h-5" />
          <span>Профиль</span>
        </button>
      </div>

      {/* Модалка комментариев */}
      {activePost && (
        <div className="absolute inset-0 z-40 bg-black/70 flex flex-col justify-end">
          <div className="bg-zinc-950 border-t border-zinc-800 rounded-t-3xl p-4 max-h-[70%] flex flex-col">
            <div className="flex items-center justify-between pb-3 border-b border-zinc-800">
              <span className="font-bold text-sm">
                Комментарии ({activePost.comments.length})
              </span>
              <button
                onClick={() => setActiveCommentPostId(null)}
                className="text-xs text-zinc-400 px-2 py-1"
              >
                Закрыть ✕
              </button>
            </div>

            <div className="flex-1 overflow-y-auto py-3 space-y-3">
              {activePost.comments.length === 0 ? (
                <div className="text-center text-xs text-zinc-500 py-6">
                  Пока нет комментариев. Скоро подтянутся зрители!
                </div>
              ) : (
                activePost.comments.map((c) => (
                  <div key={c.id} className="bg-zinc-900 rounded-xl p-2.5 text-sm">
                    <div className="text-xs font-semibold text-pink-400 mb-0.5">{c.user}</div>
                    <div className="text-zinc-200">{c.text}</div>
                  </div>
                ))
              )}
            </div>

            <div className="flex gap-2 pt-2 border-t border-zinc-800">
              <input
                type="text"
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
                placeholder="Написать комментарий..."
                className="flex-1 bg-zinc-900 rounded-xl px-3 py-2 text-sm text-white focus:outline-none"
              />
              <button
                onClick={() => addComment(activePost.id)}
                className="px-4 py-2 rounded-xl bg-pink-600 text-sm font-semibold"
              >
                ↑
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
