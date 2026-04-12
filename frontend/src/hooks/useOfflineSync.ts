import { useEffect } from "react";
import { openDB, type IDBPDatabase } from "idb";

const DB_NAME = "mes-histoires-offline";
const DB_VERSION = 1;
const STORIES_STORE = "stories";
const IMAGES_STORE = "images";

async function getDB(): Promise<IDBPDatabase> {
  return openDB(DB_NAME, DB_VERSION, {
    upgrade(db) {
      if (!db.objectStoreNames.contains(STORIES_STORE)) {
        db.createObjectStore(STORIES_STORE, { keyPath: "id" });
      }
      if (!db.objectStoreNames.contains(IMAGES_STORE)) {
        db.createObjectStore(IMAGES_STORE, { keyPath: "path" });
      }
    },
  });
}

async function syncStories() {
  try {
    const response = await fetch("/api/stories/?limit=100");
    if (!response.ok) return;
    const summaries = await response.json();
    const db = await getDB();

    for (const summary of summaries) {
      const detailRes = await fetch(`/api/stories/${summary.id}`);
      if (!detailRes.ok) continue;
      const story = await detailRes.json();
      await db.put(STORIES_STORE, story);

      for (const page of story.pages) {
        if (!page.image_path) continue;
        const imgUrl = `/images/${page.image_path}`;
        const existing = await db.get(IMAGES_STORE, page.image_path);
        if (existing) continue;

        try {
          const imgRes = await fetch(imgUrl);
          if (!imgRes.ok) continue;
          const blob = await imgRes.blob();
          await db.put(IMAGES_STORE, { path: page.image_path, blob });
        } catch {
          // skip if image fails to load
        }
      }
    }
  } catch {
    // offline - no sync needed
  }
}

export async function getOfflineStories() {
  const db = await getDB();
  return db.getAll(STORIES_STORE);
}

export async function getOfflineStory(id: number) {
  const db = await getDB();
  return db.get(STORIES_STORE, id);
}

export async function getOfflineImage(path: string): Promise<string | null> {
  const db = await getDB();
  const entry = await db.get(IMAGES_STORE, path);
  if (!entry?.blob) return null;
  return URL.createObjectURL(entry.blob);
}

export function useOfflineSync() {
  useEffect(() => {
    syncStories();
    const interval = setInterval(syncStories, 60000);
    return () => clearInterval(interval);
  }, []);
}
