import React, { useState, useEffect, useRef } from 'react';
import {
  Heart, MessageCircle, PlusSquare, User, Home, Music2, Sparkles, WifiOff,
  Trash2, Volume2, VolumeX, Video, Image as ImageIcon, Eye, Flame, Bell,
  Camera, Pencil, Check, Radio, Pin, Inbox, Play,
} from 'lucide-react';
import { OfflinePost, getAllPosts, savePost, deletePostFromDB } from './lib/offline-db';
import { BUILTIN_BEATS, beatEngine } from './lib/beat-engine';
import { LiveStreamModal } from './components/LiveStreamModal';

interface ActivityItem {
  id: string;
  user: string;
  action: string;
  postCaption?: string;
  time: string;
}

const BOT_NAMES = ['@danil_77', '@alina.vibe', '@maks_editz', '@kris_meow', '@artem_pro', '@lera_moon', '@nikita_drift', '@vanya_top', '@masha_star'];
const BOT_COMMENTS = ['ЭТО В РЕКИ 🔥🔥🔥', 'Почему так мало лайков?!', 'Лучшее за сегодня 😭❤️', 'Подписался, контент пушка!', 'Пересматриваю 5 раз 😂', 'Норм видос 👍', 'Жиза 😂'];

const DEFAULT_POSTS: OfflinePost[] = [
  {
    id: 'default-1',
    author: '@ks_official',
    caption: 'КС работает 100% оффлайн 🔥 Выкладывай клипы, запускай стрим LIVE и выбирай биты!',
    sound: 'Night Phonk Drift (Offline)',
    views: 12400,
    likes: 1420,
    liked: false,
    viralScore: 3,
    bgGradient: 'from-purple-900 via-black to-pink-900',
    emoji: '🚀',
    comments: [{ id: 'c1', user: '@maks_editz', text: 'Оффлайн реки имба!' }],
    createdAt: 1,
  },
];

function fmt(n: number): string {
  if (n >= 1_000_000) return (n / 1_000_000).toFixed(1) + 'M';
  if (n >= 10_000) return Math.floor(n / 1000) + 'K';
  if (n >= 1_000) return (n / 1000).toFixed(1) + 'K';
  return String(n);
}

export default function App() {
  const [tab, setTab] = useState<'feed' | 'create' | 'inbox' | 'profile'>('feed');
  const [feedMode, setFeedMode] = useState<'recs' | 'mine'>('recs');
  const [posts, setPosts] = useState<OfflinePost[]>([]);
  const [feedOrder, setFeedOrder] = useState<string[]>([]);
  const [isOffline, setIsOffline] = useState(!navigator.onLine);
  const [isMuted, setIsMuted] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const [isLiveOpen, setIsLiveOpen] = useState(false);

  const [username, setUsername] = useState(() => localStorage.getItem('ks_profile_username') || '@denjell');
  const [avatarUrl, setAvatarUrl] = useState<string | null>(() => localStorage.getItem('ks_profile_avatar'));
  const [isEditingName, setIsEditingName] = useState(false);
  const [nameInput, setNameInput] = useState(username);

  const [pinnedIds, setPinnedIds] = useState<string[]>(() => {
    try { return JSON.parse(localStorage.getItem('ks_pinned_ids') || '[]'); } catch { return []; }
  });
  const [activities, setActivities] = useState<ActivityItem[]>(() => {
    try { return JSON.parse(localStorage.getItem('ks_inbox_items') || '[]'); } catch { return []; }
  });

  const [followers, setFollowers] = useState(() => Number(localStorage.getItem('ks_followers_count') || 14));
  const [streamBonusLikes, setStreamBonusLikes] = useState(() => Number(localStorage.getItem('ks_stream_likes') || 0));
  const [botToast, setBotToast] = useState<string | null>(null);
  const [activeCommentPostId, setActiveCommentPostId] = useState<string | null>(null);
  const [commentText, setCommentText] = useState('');
  const [heartAnimId, setHeartAnimId] = useState<string | null>(null);

  const [caption, setCaption] = useState('');
  const [selectedBeat, setSelectedBeat] = useState('none');
  const [customSound, setCustomSound] = useState('');
  const [emoji, setEmoji] = useState('🔥');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | undefined>(undefined);
  const [previewType, setPreviewType] = useState<'image' | 'video' | undefined>(undefined);
  const [saving, setSaving] = useState(false);

  const videoRefs = useRef<Record<string, HTMLVideoElement | null>>({});
  const feedScrollRef = useRef<HTMLDivElement | null>(null);
  const postsRef = useRef<OfflinePost[]>([]);
  postsRef.current = posts;
  const blobUrlCacheRef = useRef<Record<string, string>>({});

  const isMyPost = (p: OfflinePost) => !p.id.startsWith('default-');

  const getMediaUrl = (post: OfflinePost) => {
    if (!post.mediaBlob) return undefined;
    if (!blobUrlCacheRef.current[post.id]) blobUrlCacheRef.current[post.id] = URL.createObjectURL(post.mediaBlob);
    return blobUrlCacheRef.current[post.id];
  };

  useEffect(() => { localStorage.setItem('ks_followers_count', String(followers)); }, [followers]);
  useEffect(() => { localStorage.setItem('ks_stream_likes', String(streamBonusLikes)); }, [streamBonusLikes]);
  useEffect(() => { localStorage.setItem('ks_pinned_ids', JSON.stringify(pinnedIds)); }, [pinnedIds]);
  useEffect(() => { localStorage.setItem('ks_inbox_items', JSON.stringify(activities.slice(0, 60))); }, [activities]);

  const pushActivity = (user: string, action: string, postCaption?: string) => {
    const time = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    setActivities((prev) => [{ id: Date.now().toString() + Math.random(), user, action, postCaption, time }, ...prev.slice(0, 59)]);
  };

  const rebuildFeedOrder = (list: OfflinePost[], mode: 'recs' | 'mine') => {
    const filtered = mode === 'mine' ? list.filter(isMyPost) : [...list];
    if (mode === 'recs') {
      filtered.sort((a, b) => (b.views + b.likes * 5) - (a.views + a.likes * 5));
    }
    setFeedOrder(filtered.map((p) => p.id));
  };

  useEffect(() => {
    (async () => {
      try {
        let dbPosts = await getAllPosts();
        if (dbPosts.length === 0) {
          for (const p of DEFAULT_POSTS) await savePost(p);
          dbPosts = DEFAULT_POSTS;
        }
        setPosts(dbPosts);
        rebuildFeedOrder(dbPosts, 'recs');
      } catch {
        setPosts(DEFAULT_POSTS);
        rebuildFeedOrder(DEFAULT_POSTS, 'recs');
      }
    })();
  }, []);

  useEffect(() => {
    const timer = setInterval(async () => {
      const myPosts = postsRef.current.filter(isMyPost);
      if (myPosts.length === 0) return;

      const target = myPosts[Math.floor(Math.random() * myPosts.length)];
      const maxCap = target.viralScore === 3 ? 250000 : target.viralScore === 2 ? 8500 : 190;
      if (target.views >= maxCap && Math.random() > 0.15) return;

      const viewBurst = target.viralScore === 3 ? Math.floor(45 + Math.random() * 180) : target.viralScore === 2 ? Math.floor(8 + Math.random() * 35) : Math.floor(1 + Math.random() * 6);
      const addedLikes = Math.random() < (target.viralScore === 3 ? 0.85 : 0.45) ? Math.max(1, Math.floor(viewBurst * 0.12)) : 0;
      const bot = BOT_NAMES[Math.floor(Math.random() * BOT_NAMES.length)];

      let nextComments = target.comments;
      if (Math.random() < (target.viralScore === 3 ? 0.28 : 0.08) && target.comments.length < 40) {
        const text = BOT_COMMENTS[Math.floor(Math.random() * BOT_COMMENTS.length)];
        nextComments = [...target.comments, { id: Date.now().toString() + Math.random(), user: bot, text }];
        pushActivity(bot, `прокомментировал: «${text}»`, target.caption);
        setBotToast(`${bot}: «${text}»`);
        setTimeout(() => setBotToast(null), 3000);
      } else if (addedLikes > 0) {
        pushActivity(bot, `оценил(а) ваш клип (+${addedLikes} ❤️)`, target.caption);
        if (Math.random() < 0.25) {
          const subGain = target.viralScore === 3 ? Math.floor(1 + Math.random() * 3) : 1;
          setFollowers((f) => f + subGain);
          pushActivity(bot, `подписался(ась) на вас (+${subGain})`);
          setBotToast(`${bot} подписался на вас`);
          setTimeout(() => setBotToast(null), 2800);
        }
      }

      const updated: OfflinePost = { ...target, views: target.views + viewBurst, likes: target.likes + addedLikes, comments: nextComments };
      setPosts((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
      await savePost(updated).catch(() => {});
    }, 4500);

    return () => clearInterval(timer);
  }, []);

  const displayedPosts = React.useMemo(() => {
    const map = new Map(posts.map((p) => [p.id, p]));
    const ordered = feedOrder.map((id) => map.get(id)).filter(Boolean) as OfflinePost[];
    posts.forEach((p) => {
      if (!feedOrder.includes(p.id) && (feedMode === 'recs' || isMyPost(p))) ordered.unshift(p);
    });
    return ordered;
  }, [posts, feedOrder, feedMode]);

  useEffect(() => {
    if (tab !== 'feed' || isLiveOpen) {
      beatEngine.stop();
      Object.values(videoRefs.current).forEach((v) => v?.pause());
      return;
    }

    const active = displayedPosts[activeIndex];
    const matchedBeat = active ? BUILTIN_BEATS.find((b) => b.title === active.sound) : undefined;

    if (matchedBeat && matchedBeat.id !== 'none') {
      beatEngine.play(matchedBeat.id, isMuted);
    } else {
      beatEngine.stop();
    }

    displayedPosts.forEach((p, idx) => {
      const vid = videoRefs.current[p.id];
      if (!vid) return;
      if (idx === activeIndex) {
        vid.muted = isMuted || Boolean(matchedBeat && matchedBeat.id !== 'none');
        if (vid.paused) vid.play().catch(() => { vid.muted = true; vid.play().catch(() => {}); });
      } else {
        vid.pause();
      }
    });
  }, [activeIndex, isMuted, tab, feedOrder, isLiveOpen]);

  useEffect(() => {
    const onOff = () => setIsOffline(true);
    const onOn = () => setIsOffline(false);
    window.addEventListener('offline', onOff);
    window.addEventListener('online', onOn);
    return () => { window.removeEventListener('offline', onOff); window.removeEventListener('online', onOn); };
  }, []);

  const handleAvatarChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const img = new Image();
    const tempUrl = URL.createObjectURL(file);
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = 256; canvas.height = 256;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        const min = Math.min(img.width, img.height);
        ctx.drawImage(img, (img.width - min) / 2, (img.height - min) / 2, min, min, 0, 0, 256, 256);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
        setAvatarUrl(dataUrl);
        try { localStorage.setItem('ks_profile_avatar', dataUrl); } catch {}
      }
      URL.revokeObjectURL(tempUrl);
    };
    img.src = tempUrl;
  };

  const saveNewUsername = async () => {
    let clean = nameInput.trim();
    if (!clean) return;
    if (!clean.startsWith('@')) clean = '@' + clean;
    setUsername(clean);
    setNameInput(clean);
    setIsEditingName(false);
    localStorage.setItem('ks_profile_username', clean);
    const updated = await Promise.all(posts.map(async (p) => {
      if (isMyPost(p)) { const n = { ...p, author: clean }; await savePost(n).catch(() => {}); return n; }
      return p;
    }));
    setPosts(updated);
  };

  const togglePin = (id: string) => {
    setPinnedIds((prev) => prev.includes(id) ? prev.filter((x) => x !== id) : prev.length >= 3 ? [...prev.slice(1), id] : [...prev, id]);
  };

  const openPostInFeed = (postId: string) => {
    const myList = posts.filter(isMyPost);
    const sorted = [...myList.filter((p) => pinnedIds.includes(p.id)), ...myList.filter((p) => !pinnedIds.includes(p.id))];
    const idx = sorted.findIndex((p) => p.id === postId);
    setFeedMode('mine');
    setFeedOrder(sorted.map((p) => p.id));
    setActiveIndex(Math.max(0, idx));
    setTab('feed');
    setTimeout(() => {
      if (feedScrollRef.current && idx >= 0) feedScrollRef.current.scrollTo({ top: idx * feedScrollRef.current.clientHeight });
    }, 40);
  };

  const createPost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!caption.trim() && !selectedFile) return;
    setSaving(true);
    const beatObj = BUILTIN_BEATS.find((b) => b.id === selectedBeat);
    const soundTitle = beatObj && beatObj.id !== 'none' ? beatObj.title : customSound.trim() || `Оригинальный звук — ${username}`;
    const roll = Math.random() + (previewType === 'video' ? 0.1 : 0);
    const viralScore = roll > 0.8 ? 3 : roll > 0.45 ? 2 : 1;

    const newPost: OfflinePost = {
      id: Date.now().toString() + Math.random().toString(36).slice(2, 6),
      author: username,
      caption: caption.trim() || 'Новый клип в КС',
      sound: soundTitle,
      views: 1, likes: 0, liked: false, viralScore,
      bgGradient: ['from-indigo-950 via-black to-purple-950', 'from-rose-950 via-zinc-950 to-orange-950', 'from-teal-950 via-black to-blue-950'][Math.floor(Math.random() * 3)],
      emoji, mediaBlob: selectedFile || undefined, mediaType: previewType, comments: [], createdAt: Date.now(),
    };

    try {
      await savePost(newPost);
      setPosts((prev) => [newPost, ...prev]);
      setFeedOrder((prev) => [newPost.id, ...prev]);
      setCaption(''); setSelectedFile(null); setPreviewUrl(undefined); setPreviewType(undefined);
      setActiveIndex(0); setFeedMode('recs'); setTab('feed');
    } finally { setSaving(false); }
  };

  const toggleLike = async (id: string, forceLike = false) => {
    let upd: OfflinePost | undefined;
    setPosts((prev) => prev.map((p) => {
      if (p.id !== id) return p;
      const liked = forceLike ? true : !p.liked;
      upd = { ...p, liked, likes: liked ? (p.liked ? p.likes : p.likes + 1) : p.likes - 1 };
      return upd;
    }));
    if (upd) await savePost(upd).catch(() => {});
  };

  const addComment = async (postId: string) => {
    if (!commentText.trim()) return;
    let upd: OfflinePost | undefined;
    setPosts((prev) => prev.map((p) => {
      if (p.id !== postId) return p;
      upd = { ...p, comments: [...p.comments, { id: Date.now().toString(), user: username, text: commentText.trim() }] };
      return upd;
    }));
    setCommentText('');
    if (upd) await savePost(upd).catch(() => {});
  };

  const deletePost = async (id: string) => {
    await deletePostFromDB(id).catch(() => {});
    if (blobUrlCacheRef.current[id]) { URL.revokeObjectURL(blobUrlCacheRef.current[id]); delete blobUrlCacheRef.current[id]; }
    setPosts((prev) => prev.filter((p) => p.id !== id));
    setFeedOrder((prev) => prev.filter((x) => x !== id));
    setPinnedIds((prev) => prev.filter((x) => x !== id));
  };

  const myPosts = posts.filter(isMyPost);
  const sortedProfilePosts = [...myPosts.filter((p) => pinnedIds.includes(p.id)), ...myPosts.filter((p) => !pinnedIds.includes(p.id))];
  const totalLikes = myPosts.reduce((acc, p) => acc + p.likes, 0) + streamBonusLikes;
  const activePost = posts.find((p) => p.id === activeCommentPostId);

  return (
    <div className="flex flex-col h-full w-full bg-black text-white relative">
      {/* Верхняя панель */}
      <div className="absolute top-0 left-0 right-0 z-20 flex items-center justify-between px-3.5 pt-3 pb-2 bg-gradient-to-b from-black/85 to-transparent">
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1 font-bold text-base">
            <Sparkles className="w-4 h-4 text-pink-500" />
            <span>КС</span>
          </div>
          <button
            onClick={() => setIsLiveOpen(true)}
            className="flex items-center gap-1 bg-pink-600 hover:bg-pink-500 text-white text-[10px] font-bold px-2 py-1 rounded-full active:scale-95 transition"
          >
            <Radio className="w-3 h-3 animate-pulse" /> LIVE
          </button>
        </div>

        {tab === 'feed' && (
          <div className="flex items-center gap-3 text-xs font-bold">
            <button onClick={() => { setFeedMode('mine'); rebuildFeedOrder(posts, 'mine'); setActiveIndex(0); }} className={`pb-1 ${feedMode === 'mine' ? 'text-white border-b-2 border-pink-500' : 'text-zinc-400'}`}>
              Мои ({myPosts.length})
            </button>
            <button onClick={() => { setFeedMode('recs'); rebuildFeedOrder(posts, 'recs'); setActiveIndex(0); }} className={`pb-1 ${feedMode === 'recs' ? 'text-white border-b-2 border-pink-500' : 'text-zinc-400'}`}>
              Реки
            </button>
          </div>
        )}

        <div className="flex items-center gap-1.5">
          <button onClick={() => setIsMuted((m) => !m)} className="p-1.5 rounded-full bg-white/15 backdrop-blur-md">
            {isMuted ? <VolumeX className="w-4 h-4 text-red-400" /> : <Volume2 className="w-4 h-4 text-emerald-400" />}
          </button>
          <div className="flex items-center gap-1 text-[10px] px-2 py-1 rounded-full bg-white/10">
            <WifiOff className="w-3 h-3 text-emerald-400" />
            <span>{isOffline ? 'Офф' : 'Кэш'}</span>
          </div>
        </div>
      </div>

      {botToast && (
        <div className="absolute top-14 left-4 right-4 z-30 flex items-center gap-2 bg-zinc-900/95 border border-pink-500/40 text-xs px-3.5 py-2 rounded-2xl shadow-lg pointer-events-none">
          <Bell className="w-4 h-4 text-pink-400 shrink-0" />
          <span className="truncate">{botToast}</span>
        </div>
      )}

      {/* ЛЕНТА */}
      {tab === 'feed' && (
        <div
          ref={feedScrollRef}
          onScroll={(e) => {
            const idx = Math.round(e.currentTarget.scrollTop / e.currentTarget.clientHeight);
            if (idx !== activeIndex) setActiveIndex(idx);
          }}
          className="flex-1 overflow-y-scroll snap-y snap-mandatory no-scrollbar"
        >
          {displayedPosts.map((post) => {
            const url = getMediaUrl(post);
            return (
              <div
                key={post.id}
                onDoubleClick={() => { toggleLike(post.id, true); setHeartAnimId(post.id); setTimeout(() => setHeartAnimId(null), 650); }}
                onClick={() => { const v = videoRefs.current[post.id]; if (v) v.paused ? v.play().catch(() => {}) : v.pause(); }}
                className={`relative h-full w-full snap-start flex flex-col justify-end bg-gradient-to-br ${post.bgGradient} overflow-hidden`}
              >
                {url ? (
                  post.mediaType === 'video' ? (
                    <video ref={(el) => { videoRefs.current[post.id] = el; }} src={url} className="absolute inset-0 w-full h-full object-cover" loop playsInline />
                  ) : (
                    <img src={url} alt="" className="absolute inset-0 w-full h-full object-cover" />
                  )
                ) : (
                  <div className="absolute inset-0 flex items-center justify-center text-8xl animate-bounce pointer-events-none">{post.emoji}</div>
                )}

                {heartAnimId === post.id && (
                  <div className="absolute inset-0 flex items-center justify-center z-30 pointer-events-none">
                    <Heart className="w-28 h-28 text-pink-500 fill-pink-500 animate-ping" />
                  </div>
                )}

                <div className="absolute inset-x-0 bottom-0 h-64 bg-gradient-to-t from-black/95 via-black/50 to-transparent pointer-events-none" />

                <div onClick={(e) => e.stopPropagation()} className="relative z-10 flex items-end justify-between px-4 pb-6 gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="font-bold text-base">{isMyPost(post) ? username : post.author}</span>
                      {post.views >= 3000 && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-gradient-to-r from-orange-500 to-pink-600">
                          <Flame className="w-3 h-3" /> В реках
                        </span>
                      )}
                    </div>
                    <p className="text-sm text-zinc-200 leading-snug mb-3 break-words">{post.caption}</p>
                    <div className="flex items-center gap-2 text-xs text-zinc-300 bg-white/10 w-fit max-w-full px-3 py-1.5 rounded-full backdrop-blur-sm">
                      <Music2 className="w-3.5 h-3.5 shrink-0 text-pink-400" />
                      <span className="truncate">{post.sound}</span>
                    </div>
                  </div>

                  <div className="flex flex-col items-center gap-4 pb-1">
                    <button onClick={() => setTab('profile')} className="w-11 h-11 rounded-full border-2 border-white overflow-hidden bg-gradient-to-tr from-pink-500 to-purple-600 flex items-center justify-center font-bold text-sm">
                      {isMyPost(post) && avatarUrl ? <img src={avatarUrl} alt="" className="w-full h-full object-cover" /> : (isMyPost(post) ? username : post.author).replace('@', '').slice(0, 2).toUpperCase()}
                    </button>
                    <button onClick={() => toggleLike(post.id)} className="flex flex-col items-center gap-1 active:scale-90">
                      <div className="p-2.5 rounded-full bg-white/10"><Heart className={`w-7 h-7 ${post.liked ? 'text-pink-500 fill-pink-500' : 'text-white'}`} /></div>
                      <span className="text-xs font-semibold">{fmt(post.likes)}</span>
                    </button>
                    <button onClick={() => setActiveCommentPostId(post.id)} className="flex flex-col items-center gap-1 active:scale-90">
                      <div className="p-2.5 rounded-full bg-white/10"><MessageCircle className="w-7 h-7" /></div>
                      <span className="text-xs font-semibold">{post.comments.length}</span>
                    </button>
                    <div className="flex flex-col items-center gap-0.5 text-zinc-300">
                      <Eye className="w-5 h-5" />
                      <span className="text-[11px] font-semibold">{fmt(post.views)}</span>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* СОЗДАТЬ */}
      {tab === 'create' && (
        <div className="flex-1 overflow-y-auto pt-16 px-4 pb-6">
          <h2 className="text-lg font-bold mb-3">Новый клип ({username})</h2>
          <form onSubmit={createPost} className="space-y-3.5">
            <div className="grid grid-cols-2 gap-3">
              <label className="flex flex-col items-center justify-center gap-1.5 p-4 rounded-2xl bg-pink-600/20 border border-pink-500/40 cursor-pointer">
                <Video className="w-6 h-6 text-pink-400" />
                <span className="text-xs font-semibold">Снять на камеру</span>
                <input type="file" accept="video/*" capture="environment" onChange={(e) => { const f = e.target.files?.[0]; if (f) { setSelectedFile(f); setPreviewUrl(URL.createObjectURL(f)); setPreviewType('video'); } }} className="hidden" />
              </label>
              <label className="flex flex-col items-center justify-center gap-1.5 p-4 rounded-2xl bg-zinc-900 border border-zinc-800 cursor-pointer">
                <ImageIcon className="w-6 h-6 text-purple-400" />
                <span className="text-xs font-semibold">Из галереи</span>
                <input type="file" accept="video/*,image/*" onChange={(e) => { const f = e.target.files?.[0]; if (f) { setSelectedFile(f); setPreviewUrl(URL.createObjectURL(f)); setPreviewType(f.type.startsWith('video/') ? 'video' : 'image'); } }} className="hidden" />
              </label>
            </div>

            {previewUrl && (
              <div className="rounded-2xl overflow-hidden bg-zinc-900 max-h-48 flex justify-center">
                {previewType === 'video' ? <video src={previewUrl} className="max-h-48" controls /> : <img src={previewUrl} alt="" className="max-h-48" />}
              </div>
            )}

            <textarea value={caption} onChange={(e) => setCaption(e.target.value)} rows={2} placeholder="Описание клипа..." className="w-full rounded-xl bg-zinc-900 border border-zinc-800 p-3 text-sm focus:outline-none focus:border-pink-500" />

            <div>
              <label className="block text-xs text-zinc-400 mb-1">Встроенный оффлайн-бит (музыка)</label>
              <select value={selectedBeat} onChange={(e) => setSelectedBeat(e.target.value)} className="w-full rounded-xl bg-zinc-900 border border-zinc-800 px-3 py-2.5 text-sm">
                {BUILTIN_BEATS.map((b) => <option key={b.id} value={b.id}>{b.title}</option>)}
              </select>
            </div>

            {selectedBeat === 'none' && (
              <input type="text" value={customSound} onChange={(e) => setCustomSound(e.target.value)} placeholder={`Название звука (по умолчанию: ${username})`} className="w-full rounded-xl bg-zinc-900 border border-zinc-800 px-3 py-2.5 text-sm" />
            )}

            <button type="submit" disabled={saving} className="w-full py-3.5 rounded-xl bg-gradient-to-r from-pink-600 to-purple-600 font-bold text-sm">
              {saving ? 'Публикация...' : 'Опубликовать в КС'}
            </button>
          </form>
        </div>
      )}

      {/* ВХОДЯЩИЕ */}
      {tab === 'inbox' && (
        <div className="flex-1 overflow-y-auto pt-16 px-4 pb-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-bold">Входящие ({activities.length})</h2>
            {activities.length > 0 && (
              <button onClick={() => setActivities([])} className="text-xs text-zinc-400">Очистить</button>
            )}
          </div>
          {activities.length === 0 ? (
            <div className="text-center text-xs text-zinc-500 py-16">Пока тихо. Выложи клип или запусти эфир LIVE — зрители начнут лайкать и подписываться!</div>
          ) : (
            <div className="space-y-2">
              {activities.map((a) => (
                <div key={a.id} className="flex items-center justify-between bg-zinc-900/90 border border-zinc-800/80 rounded-xl p-3 text-xs">
                  <div className="min-w-0 pr-2">
                    <span className="font-bold text-pink-400">{a.user}</span>{' '}
                    <span className="text-zinc-200">{a.action}</span>
                    {a.postCaption && <div className="text-[11px] text-zinc-500 truncate mt-0.5">Клип: {a.postCaption}</div>}
                  </div>
                  <span className="text-[10px] text-zinc-500 shrink-0">{a.time}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ПРОФИЛЬ (Сетка 3xN + закрепление) */}
      {tab === 'profile' && (
        <div className="flex-1 overflow-y-auto pt-16 pb-6">
          <div className="flex flex-col items-center text-center px-4 mb-5">
            <label className="relative w-20 h-20 rounded-full bg-gradient-to-tr from-pink-500 to-purple-600 flex items-center justify-center text-2xl font-bold mb-2 cursor-pointer overflow-hidden border-2 border-pink-500/50">
              {avatarUrl ? <img src={avatarUrl} alt="" className="w-full h-full object-cover" /> : username.replace('@', '').slice(0, 2).toUpperCase()}
              <div className="absolute inset-0 bg-black/40 flex items-center justify-center"><Camera className="w-5 h-5" /></div>
              <input type="file" accept="image/*" onChange={handleAvatarChange} className="hidden" />
            </label>

            {isEditingName ? (
              <div className="flex items-center gap-2">
                <input type="text" value={nameInput} onChange={(e) => setNameInput(e.target.value)} autoFocus className="bg-zinc-900 border border-pink-500 rounded-xl px-3 py-1 text-sm font-bold text-center" />
                <button onClick={saveNewUsername} className="p-1.5 rounded-xl bg-pink-600"><Check className="w-4 h-4" /></button>
              </div>
            ) : (
              <button onClick={() => { setNameInput(username); setIsEditingName(true); }} className="flex items-center gap-1.5 font-bold text-base">
                <span>{username}</span>
                <Pencil className="w-3.5 h-3.5 text-zinc-400" />
              </button>
            )}

            <div className="grid grid-cols-3 gap-2 w-full mt-4 bg-zinc-900/90 p-3 rounded-2xl">
              <div><div className="font-bold text-sm">{fmt(followers)}</div><div className="text-[11px] text-zinc-400">Подписчиков</div></div>
              <div><div className="font-bold text-sm">{myPosts.length}</div><div className="text-[11px] text-zinc-400">Клипов</div></div>
              <div><div className="font-bold text-sm">{fmt(totalLikes)}</div><div className="text-[11px] text-zinc-400">Лайков</div></div>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-0.5 px-0.5">
            {sortedProfilePosts.map((p) => {
              const url = getMediaUrl(p);
              const isPinned = pinnedIds.includes(p.id);
              return (
                <div key={p.id} onClick={() => openPostInFeed(p.id)} className={`relative aspect-[9/14] bg-gradient-to-br ${p.bgGradient} overflow-hidden cursor-pointer`}>
                  {url ? (
                    p.mediaType === 'video' ? <video src={url} className="w-full h-full object-cover" muted /> : <img src={url} alt="" className="w-full h-full object-cover" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-3xl">{p.emoji}</div>
                  )}

                  {isPinned && (
                    <span className="absolute top-1 left-1 bg-pink-600 text-[9px] font-bold px-1.5 py-0.5 rounded">Закреп</span>
                  )}

                  <div className="absolute top-1 right-1 flex gap-1" onClick={(e) => e.stopPropagation()}>
                    <button onClick={() => togglePin(p.id)} className={`p-1 rounded bg-black/60 ${isPinned ? 'text-pink-400' : 'text-zinc-300'}`}>
                      <Pin className="w-3 h-3" />
                    </button>
                    <button onClick={() => deletePost(p.id)} className="p-1 rounded bg-black/60 text-zinc-300 hover:text-red-400">
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>

                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 to-transparent px-1.5 py-1 flex items-center gap-1 text-[10px] font-semibold">
                    <Play className="w-2.5 h-2.5 fill-white" />
                    <span>{fmt(p.views)}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Нижняя панель */}
      <div className="h-14 bg-black border-t border-zinc-900 flex items-center justify-around px-1 shrink-0 z-20">
        <button onClick={() => setTab('feed')} className={`flex flex-col items-center gap-0.5 text-[11px] ${tab === 'feed' ? 'text-white font-semibold' : 'text-zinc-500'}`}>
          <Home className="w-5 h-5" /><span>Лента</span>
        </button>
        <button onClick={() => setTab('create')} className="flex items-center justify-center bg-gradient-to-r from-pink-500 to-purple-600 text-white px-4 py-1.5 rounded-xl active:scale-95">
          <PlusSquare className="w-5 h-5" />
        </button>
        <button onClick={() => setTab('inbox')} className={`relative flex flex-col items-center gap-0.5 text-[11px] ${tab === 'inbox' ? 'text-white font-semibold' : 'text-zinc-500'}`}>
          <Inbox className="w-5 h-5" /><span>Входящие</span>
          {activities.length > 0 && <span className="absolute top-0 right-2 w-2 h-2 rounded-full bg-pink-500" />}
        </button>
        <button onClick={() => setTab('profile')} className={`flex flex-col items-center gap-0.5 text-[11px] ${tab === 'profile' ? 'text-white font-semibold' : 'text-zinc-500'}`}>
          <User className="w-5 h-5" /><span>Профиль</span>
        </button>
      </div>

      {/* Прямой эфир LIVE */}
      {isLiveOpen && (
        <LiveStreamModal
          username={username}
          avatarUrl={avatarUrl}
          onClose={(earnedLikes, earnedCoins) => {
            setIsLiveOpen(false);
            setStreamBonusLikes((prev) => prev + earnedLikes);
            pushActivity('Прямой эфир LIVE', `завершён: +${earnedLikes} ❤️ и +${earnedCoins} 🪙`);
          }}
          onGainFollowers={(c) => setFollowers((f) => f + c)}
        />
      )}

      {/* Комментарии */}
      {activePost && (
        <div className="absolute inset-0 z-40 bg-black/70 flex flex-col justify-end">
          <div className="bg-zinc-950 border-t border-zinc-800 rounded-t-3xl p-4 max-h-[70%] flex flex-col">
            <div className="flex items-center justify-between pb-3 border-b border-zinc-800">
              <span className="font-bold text-sm">Комментарии ({activePost.comments.length})</span>
              <button onClick={() => setActiveCommentPostId(null)} className="text-xs text-zinc-400">Закрыть ✕</button>
            </div>
            <div className="flex-1 overflow-y-auto py-3 space-y-2.5">
              {activePost.comments.length === 0 ? (
                <div className="text-center text-xs text-zinc-500 py-6">Пока нет комментариев</div>
              ) : (
                activePost.comments.map((c) => (
                  <div key={c.id} className="bg-zinc-900 rounded-xl p-2.5 text-sm">
                    <div className="text-xs font-semibold text-pink-400">{c.user}</div>
                    <div className="text-zinc-200">{c.text}</div>
                  </div>
                ))
              )}
            </div>
            <div className="flex gap-2 pt-2 border-t border-zinc-800">
              <input type="text" value={commentText} onChange={(e) => setCommentText(e.target.value)} placeholder="Комментарий..." className="flex-1 bg-zinc-900 rounded-xl px-3 py-2 text-sm" />
              <button onClick={() => addComment(activePost.id)} className="px-4 py-2 rounded-xl bg-pink-600 text-sm font-semibold">↑</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
