
const DB_NAME = 'ks_offline_tt_db';
const STORE_NAME = 'posts';
const DB_VERSION = 1;

export interface OfflinePost {
  id: string;
  author: string;
  caption: string;
  sound: string;
  trackId?: string;
  pinned?: boolean;
  views: number;
  likes: number;
  liked: boolean;
  viralScore: number;
  bgGradient: string;
  emoji: string;
  mediaBlob?: Blob;
  mediaType?: 'image' | 'video';
  comments: { id: string; user: string; text: string }[];
  createdAt: number;
}

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function getAllPosts(): Promise<OfflinePost[]> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const store = tx.objectStore(STORE_NAME);
    const req = store.getAll();
    req.onsuccess = () => {
      const items = (req.result as OfflinePost[]).map((p) => ({
        ...p,
        views: typeof p.views === 'number' ? p.views : p.likes * 7 + 12,
        viralScore: typeof p.viralScore === 'number' ? p.viralScore : 1,
        pinned: Boolean(p.pinned),
      }));
      items.sort((a, b) => b.createdAt - a.createdAt);
      resolve(items);
    };
    req.onerror = () => reject(req.error);
  });
}

export async function savePost(post: OfflinePost): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    store.put(post);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function deletePostFromDB(id: string): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    store.delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}
