// Client-side write path. Every mutation goes through `send`. If the network
// is down, queueable writes (sets, day logs, weigh-ins) go into IndexedDB and
// replay in order when the connection is back. Server routes are idempotent
// (set logs carry a clientId), so replays are safe.

const DB_NAME = "cut26";
const STORE = "queue";

interface Queued {
  id?: number;
  url: string;
  method: string;
  body: unknown;
  at: number;
}

export interface SendResult<T = unknown> {
  ok: boolean;
  queued?: boolean;
  data?: T;
  error?: string;
}

let dbPromise: Promise<IDBDatabase> | null = null;
function idb(): Promise<IDBDatabase> {
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: "id", autoIncrement: true });
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }
  return dbPromise;
}

function tx<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return idb().then(
    (db) =>
      new Promise<T>((resolve, reject) => {
        const req = fn(db.transaction(STORE, mode).objectStore(STORE));
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      }),
  );
}

const listeners = new Set<(n: number) => void>();
async function notify() {
  const n = await pendingCount();
  listeners.forEach((l) => l(n));
}

export function onQueueChange(fn: (n: number) => void): () => void {
  listeners.add(fn);
  void pendingCount().then(fn);
  return () => listeners.delete(fn);
}

export async function pendingCount(): Promise<number> {
  try {
    return await tx("readonly", (s) => s.count());
  } catch {
    return 0;
  }
}

async function enqueue(item: Queued) {
  await tx("readwrite", (s) => s.add(item));
  await notify();
}

async function doFetch(url: string, method: string, body: unknown): Promise<Response> {
  return fetch(url, {
    method,
    headers: { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
    credentials: "same-origin",
  });
}

export async function send<T = unknown>(
  url: string,
  method: string,
  body?: unknown,
  opts: { queue?: boolean } = {},
): Promise<SendResult<T>> {
  const queueable = opts.queue ?? true;
  try {
    if (queueable && (await pendingCount()) > 0) {
      // Keep order: anything queued earlier goes first.
      await flush();
      if ((await pendingCount()) > 0) {
        await enqueue({ url, method, body, at: Date.now() });
        return { ok: true, queued: true };
      }
    }
    const res = await doFetch(url, method, body);
    if (res.status === 401) {
      window.location.assign("/login");
      return { ok: false, error: "Logged out" };
    }
    const data = await res.json().catch(() => ({}));
    if (res.ok) return { ok: true, data: data as T };
    if (res.status >= 500 && queueable) {
      await enqueue({ url, method, body, at: Date.now() });
      return { ok: true, queued: true };
    }
    return { ok: false, error: (data as { error?: string }).error ?? `Error ${res.status}` };
  } catch {
    if (!queueable) return { ok: false, error: "No connection. Try again when you're back online." };
    await enqueue({ url, method, body, at: Date.now() });
    return { ok: true, queued: true };
  }
}

let flushing: Promise<void> | null = null;
export function flush(): Promise<void> {
  if (!flushing) {
    flushing = (async () => {
      try {
        const items = (await tx<Queued[]>("readonly", (s) => s.getAll())).sort((a, b) => a.id! - b.id!);
        for (const it of items) {
          let res: Response;
          try {
            res = await doFetch(it.url, it.method, it.body);
          } catch {
            break; // still offline
          }
          if (res.status >= 500) break;
          // 2xx done; 4xx will never succeed, drop it so it can't block the queue.
          await tx("readwrite", (s) => s.delete(it.id!));
        }
      } finally {
        flushing = null;
        await notify();
      }
    })();
  }
  return flushing;
}

let started = false;
export function startSync() {
  if (started || typeof window === "undefined") return;
  started = true;
  window.addEventListener("online", () => void flush());
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") void flush();
  });
  setInterval(() => void flush(), 20_000);
  void flush();
}

/** Short random id for set logs. */
export function clientId(): string {
  return crypto.randomUUID();
}
