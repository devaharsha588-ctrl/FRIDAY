"use client";

import { initialMemories } from "@/lib/memory/seed";
import type { MemoryRecord } from "@/lib/memory/types";

const DB_NAME = "friday-ai-os";
const STORE_NAME = "memories";
const LOCAL_KEY = "friday.memory.records";

function openMemoryDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);

    request.onupgradeneeded = () => {
      const database = request.result;

      if (!database.objectStoreNames.contains(STORE_NAME)) {
        database.createObjectStore(STORE_NAME, { keyPath: "id" });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function readIndexedRecords(): Promise<MemoryRecord[]> {
  const database = await openMemoryDatabase();

  return new Promise((resolve, reject) => {
    const transaction = database.transaction(STORE_NAME, "readonly");
    const store = transaction.objectStore(STORE_NAME);
    const request = store.getAll();

    request.onsuccess = () => resolve(request.result as MemoryRecord[]);
    request.onerror = () => reject(request.error);
  });
}

async function writeIndexedRecord(record: MemoryRecord) {
  const database = await openMemoryDatabase();

  return new Promise<void>((resolve, reject) => {
    const transaction = database.transaction(STORE_NAME, "readwrite");
    transaction.objectStore(STORE_NAME).put(record);
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error);
  });
}

export async function loadClientMemories(): Promise<MemoryRecord[]> {
  if (typeof window === "undefined") {
    return initialMemories;
  }

  try {
    const records = await readIndexedRecords();
    const hydrated = records.length > 0 ? records : initialMemories;
    localStorage.setItem(LOCAL_KEY, JSON.stringify(hydrated));
    return hydrated;
  } catch {
    const cached = localStorage.getItem(LOCAL_KEY);
    return cached ? (JSON.parse(cached) as MemoryRecord[]) : initialMemories;
  }
}

export async function saveClientMemory(record: MemoryRecord) {
  if (typeof window === "undefined") {
    return;
  }

  const existing = await loadClientMemories();
  const next = [record, ...existing.filter((item) => item.id !== record.id)];

  localStorage.setItem(LOCAL_KEY, JSON.stringify(next));

  try {
    await writeIndexedRecord(record);
  } catch {
    // LocalStorage remains the fallback memory layer if IndexedDB is unavailable.
  }
}
