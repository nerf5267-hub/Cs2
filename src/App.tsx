import React, { useState, useEffect } from 'react';
import { Heart, MessageCircle, PlusSquare, User, Home, Music2, Sparkles, WifiOff, Trash2 } from 'lucide-react';

interface PostItem {
  id: string;
  author: string;
  caption: string;
  sound: string;
  likes: number;
  liked: boolean;
  bgGradient: string;
  emoji: string;
  mediaUrl?: string;
  mediaType?: 'image' | 'video';
  comments: { id: string; user: string; text: string }[];
}

const DEFAULT_POSTS: PostItem[] = [
  {
    id: '1',
    author: '@ks_official',
    caption: 'Добро пожаловать в КС! Работает полностью без интернета 🔥 Свайпай вниз',
    sound: 'КС Original Sound — Offline Beat',
    likes: 1420,
    liked: false,
    bgGradient: 'from-purple-900 via-black to-pink-900',
    emoji: '🚀',
    comments: [{ id: 'c1', user: 'admin', text: 'Первый оффлайн клип запущен!' }],
  },
  {
    id: '2',
    author: '@night_coder',
    caption: 'Когда собрал свой TikTok с телефона через GitHub и Vercel 😎',
    sound: 'Phonk Drift 2026 (No Internet)',
    likes: 894,
    liked: false,
    bgGradient: 'from-emerald-950 via-zinc-950 to-cyan-950',
    emoji: '💻',
    comments: [],
  },
  {
    id: '3',
    author: '@meme_station',
    caption: 'Двойной тап по экрану ставит лайк ❤️ Проверь прямо сейчас!',
    sound: 'Retro Synthwave Loop',
    likes: 3210,
    liked: false,
    bgGradient: 'from-amber-950 via-black to-red-950',
    emoji: '⚡',
    comments: [],
  },
];

export default function App() {
  const [tab, setTab] = useState<'feed' | 'create' | 'profile'>('feed');
  const [posts, setPosts] = useState<PostItem[]>(() => {
    try {
      const saved = localStorage.getItem('ks_offline_posts_v1');
      return saved ? JSON.parse(saved) : DEFAULT_POSTS;
    } catch {
      return DEFAULT_POSTS;
    }
  });
  const [isOffline, setIsOffline] = useState(!navigator.onLine);
  const [activeCommentPostId, setActiveCommentPostId] = useState<string | null>(null);
  const [commentText, setCommentText] = useState('');
  const [heartAnimId, setHeartAnimId] = useState<string | null>(null);

  // Поля создания поста
  const [caption, setCaption] = useState('');
  const [sound, setSound] = useState('Оригинальный звук — КС');
  const [emoji, setEmoji] = useState('🔥');
  const [mediaPreview, setMediaPreview] = useState<string | undefined>(undefined);
  const [mediaType, setMediaType] = useState<'image' | 'video' | undefined>(undefined);

  useEffect(() => {
    try {
      localStorage.setItem('ks_offline_posts_v1', JSON.stringify(posts));
    } catch {
      // Если файл слишком большой для localStorage, позже переключим на IndexedDB
    }
  }, [posts]);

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

  const toggleLike = (id: string, forceLike = false) => {
    setPosts((prev) =>
      prev.map((p) => {
        if (p.id !== id) return p;
        const nextLiked = forceLike ? true : !p.liked;
        return {
          ...p,
          liked: nextLiked,
          likes: nextLiked ? (p.liked ? p.likes : p.likes + 1) : p.likes - 1,
        };
      })
    );
  };

  const handleDoubleTap = (id: string) => {
    toggleLike(id, true);
    setHeartAnimId(id);
    setTimeout(() => setHeartAnimId(null), 700);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const isVideo = file.type.startsWith('video/');
    const reader = new FileReader();
    reader.onload = () => {
      setMediaPreview(reader.result as string);
      setMediaType(isVideo ? 'video' : 'image');
    };
    reader.readAsDataURL(file);
  };

  const createPost = (e: React.FormEvent) => {
    e.preventDefault();
    if (!caption.trim() && !mediaPreview) return;

    const gradients = [
      'from-indigo-950 via-black to-purple-950',
      'from-rose-950 via-zinc-950 to-orange-950',
      'from-teal-950 via-black to-blue-950',
    ];

    const newPost: PostItem = {
      id: Date.now().toString(),
      author: '@я_создатель',
      caption: caption.trim() || 'Новый пост в КС',
      sound: sound.trim() || 'Оригинальный звук',
      likes: 1,
      liked: true,
      bgGradient: gradients[Math.floor(Math.random() * gradients.length)],
      emoji,
      mediaUrl: mediaPreview,
      mediaType,
      comments: [],
    };

    setPosts([newPost, ...posts]);
    setCaption('');
    setMediaPreview(undefined);
    setMediaType(undefined);
    setTab('feed');
  };

  const addComment = (postId: string) => {
    if (!commentText.trim()) return;
    setPosts((prev) =>
      prev.map((p) =>
        p.id === postId
          ? {
              ...p,
              comments: [
                ...p.comments,
                { id: Date.now().toString(), user: '@вы', text: commentText.trim() },
              ],
            }
          : p
      )
    );
    setCommentText('');
  };

  const deletePost = (id: string) => {
    setPosts((prev) => prev.filter((p) => p.id !== id));
  };

  const activePost = posts.find((p) => p.id === activeCommentPostId);

  return (
    <div className="flex flex-col h-full w-full bg-black text-white relative">
      {/* Верхняя панель */}
      <div className="absolute top-0 left-0 right-0 z-20 flex items-center justify-between px-4 pt-3 pb-2 bg-gradient-to-b from-black/80 to-transparent pointer-events-none">
        <div className="flex items-center gap-1.5 font-bold text-lg tracking-wide">
          <Sparkles className="w-5 h-5 text-pink-500" />
          <span>КС</span>
        </div>
        <div className="flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-full bg-white/10 backdrop-blur-md">
          <WifiOff className="w-3.5 h-3.5 text-emerald-400" />
          <span>{isOffline ? 'Оффлайн режим' : 'Готов к оффлайну'}</span>
        </div>
      </div>

      {/* Вкладка ЛЕНТА */}
      {tab === 'feed' && (
        <div className="flex-1 overflow-y-scroll snap-y snap-mandatory no-scrollbar">
          {posts.map((post) => (
            <div
              key={post.id}
              onDoubleClick={() => handleDoubleTap(post.id)}
              className={`relative h-full w-full snap-start flex flex-col justify-end bg-gradient-to-br ${post.bgGradient} overflow-hidden`}
            >
              {/* Медиа или центральная карточка */}
              {post.mediaUrl ? (
                post.mediaType === 'video' ? (
                  <video
                    src={post.mediaUrl}
                    className="absolute inset-0 w-full h-full object-cover"
                    loop
                    muted
                    autoPlay
                    playsInline
                  />
                ) : (
                  <img
                    src={post.mediaUrl}
                    alt=""
                    className="absolute inset-0 w-full h-full object-cover"
                  />
                )
              ) : (
                <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                  <div className="text-8xl animate-bounce select-none">{post.emoji}</div>
                </div>
              )}

              {/* Анимация двойного тапа */}
              {heartAnimId === post.id && (
                <div className="absolute inset-0 flex items-center justify-center z-30 pointer-events-none">
                  <Heart className="w-28 h-28 text-pink-500 fill-pink-500 animate-ping" />
                </div>
              )}

              {/* Затемнение снизу */}
              <div className="absolute inset-x-0 bottom-0 h-64 bg-gradient-to-t from-black/95 via-black/50 to-transparent pointer-events-none" />

              {/* Нижний блок с описанием и кнопками */}
              <div className="relative z-10 flex items-end justify-between px-4 pb-6 gap-3">
                <div className="flex-1 min-w-0">
                  <div className="font-bold text-base mb-1">{post.author}</div>
                  <p className="text-sm text-zinc-200 leading-snug mb-3 break-words">
                    {post.caption}
                  </p>
                  <div className="flex items-center gap-2 text-xs text-zinc-300 bg-white/10 w-fit max-w-full px-3 py-1.5 rounded-full backdrop-blur-sm">
                    <Music2 className="w-3.5 h-3.5 shrink-0 text-pink-400" />
                    <span className="truncate">{post.sound}</span>
                  </div>
                </div>

                {/* Правая панель действий */}
                <div className="flex flex-col items-center gap-5 pb-1">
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
                    <span className="text-xs font-semibold">{post.likes}</span>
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
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Вкладка СОЗДАТЬ */}
      {tab === 'create' && (
        <div className="flex-1 overflow-y-auto pt-16 px-4 pb-6">
          <h2 className="text-xl font-bold mb-4">Новый пост (сохранится оффлайн)</h2>
          <form onSubmit={createPost} className="space-y-4">
            <div>
              <label className="block text-xs text-zinc-400 mb-1.5">Фото или видео с телефона</label>
              <input
                type="file"
                accept="image/*,video/*"
                onChange={handleFileChange}
                className="w-full text-sm text-zinc-300 file:mr-3 file:py-2 file:px-4 file:rounded-xl file:border-0 file:bg-pink-600 file:text-white file:font-semibold"
              />
            </div>

            {mediaPreview && (
              <div className="relative rounded-2xl overflow-hidden bg-zinc-900 max-h-56 flex items-center justify-center">
                {mediaType === 'video' ? (
                  <video src={mediaPreview} className="max-h-56 w-auto" controls />
                ) : (
                  <img src={mediaPreview} alt="preview" className="max-h-56 w-auto" />
                )}
              </div>
            )}

            <div>
              <label className="block text-xs text-zinc-400 mb-1.5">Текст / описание</label>
              <textarea
                value={caption}
                onChange={(e) => setCaption(e.target.value)}
                rows={3}
                placeholder="Напиши что-нибудь крутое..."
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
              className="w-full py-3.5 rounded-xl bg-gradient-to-r from-pink-600 to-purple-600 font-bold text-sm active:scale-98 transition"
            >
              Опубликовать в КС
            </button>
          </form>
        </div>
      )}

      {/* Вкладка ПРОФИЛЬ */}
      {tab === 'profile' && (
        <div className="flex-1 overflow-y-auto pt-16 px-4 pb-6">
          <div className="flex flex-col items-center text-center mb-6">
            <div className="w-20 h-20 rounded-full bg-gradient-to-tr from-pink-500 to-purple-600 flex items-center justify-center text-3xl font-bold mb-3">
              КС
            </div>
            <div className="font-bold text-lg">@я_создатель</div>
            <div className="text-xs text-zinc-400 mt-1">Локальный оффлайн-аккаунт</div>
            <div className="flex gap-6 mt-4 bg-zinc-900/80 px-6 py-3 rounded-2xl">
              <div>
                <div className="font-bold text-base">{posts.length}</div>
                <div className="text-xs text-zinc-400">Постов</div>
              </div>
              <div>
                <div className="font-bold text-base">
                  {posts.reduce((acc, p) => acc + p.likes, 0)}
                </div>
                <div className="text-xs text-zinc-400">Лайков</div>
              </div>
            </div>
          </div>

          <h3 className="text-sm font-semibold text-zinc-400 mb-3">Все посты в памяти</h3>
          <div className="space-y-2.5">
            {posts.map((p) => (
              <div
                key={p.id}
                className="flex items-center justify-between bg-zinc-900 border border-zinc-800 rounded-xl p-3"
              >
                <div className="min-w-0 pr-3">
                  <div className="text-sm font-medium truncate">{p.caption}</div>
                  <div className="text-xs text-zinc-500">❤️ {p.likes} • 💬 {p.comments.length}</div>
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
                  Пока нет комментариев. Напиши первым!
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
