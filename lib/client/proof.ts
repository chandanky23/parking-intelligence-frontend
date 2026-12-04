"use client";
/**
 * Proof photos (sign, ticket, broken machine, car). They live ONLY on this phone, in IndexedDB: never uploaded, never in analytics.
 * Each photo gets a strip with the date and time (and the place, when location consent is on) burned into it, and is deleted after 30 days.
 * The time comes from the phone's own clock, so this is a memory aid for contesting a fine, not an official record.
 */
export type ProofKind = "sign" | "ticket" | "machine" | "car";
export interface Proof { id: string; takenAt: string; kind: ProofKind; photo: string; lat?: number; lng?: number; spotId?: string }

const DB = "di-proof", STORE = "photos";
export const KEEP_DAYS = 30;
export const MAX_PROOFS = 24;

/** Pure: which stored proofs are older than the keep time, and which of the rest exceed the cap (oldest go first). */
export function dropList(items: Pick<Proof, "id" | "takenAt">[], nowMs: number): string[] {
  const cutoff = nowMs - KEEP_DAYS * 86_400_000;
  const sorted = [...items].sort((a, b) => Date.parse(b.takenAt) - Date.parse(a.takenAt));
  return sorted.filter((p, i) => Date.parse(p.takenAt) < cutoff || i >= MAX_PROOFS).map((p) => p.id);
}

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") return reject(new Error("unavailable"));
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: "id" });
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error("unavailable"));
  });
}

function run<T>(db: IDBDatabase, mode: IDBTransactionMode, f: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, mode);
    const req = f(tx.objectStore(STORE));
    tx.oncomplete = () => resolve(req.result);
    tx.onerror = tx.onabort = () => reject(tx.error ?? new Error("failed"));
  });
}

export async function listProofs(): Promise<Proof[]> {
  const db = await open();
  try {
    const all = (await run(db, "readonly", (s) => s.getAll())) as Proof[];
    const gone = dropList(all, Date.now());
    for (const id of gone) await run(db, "readwrite", (s) => s.delete(id));
    return all.filter((p) => !gone.includes(p.id)).sort((a, b) => Date.parse(b.takenAt) - Date.parse(a.takenAt));
  } finally { db.close(); }
}

export async function addProof(p: Proof): Promise<void> {
  const db = await open();
  try { await run(db, "readwrite", (s) => s.put(p)); } finally { db.close(); }
}

export async function deleteProof(id: string): Promise<void> {
  const db = await open();
  try { await run(db, "readwrite", (s) => s.delete(id)); } finally { db.close(); }
}

/** Burn a strip with date, time and place into the photo, so a shared copy carries it. Returns a JPEG data URL. */
export async function stamp(dataUrl: string, text: string): Promise<string> {
  const img = new Image();
  img.src = dataUrl;
  await img.decode();
  const c = document.createElement("canvas");
  const bar = Math.max(28, Math.round(img.width * 0.045));
  c.width = img.width; c.height = img.height + bar;
  const g = c.getContext("2d")!;
  g.drawImage(img, 0, 0);
  g.fillStyle = "#111"; g.fillRect(0, img.height, c.width, bar);
  g.fillStyle = "#fff"; g.font = `${Math.round(bar * 0.55)}px sans-serif`; g.textBaseline = "middle";
  g.fillText(text, Math.round(bar * 0.4), img.height + bar / 2, c.width - bar * 0.8);
  return c.toDataURL("image/jpeg", 0.8);
}

export function stampText(takenAt: Date, lat?: number, lng?: number): string {
  const t = takenAt.toLocaleString("de-DE", { timeZone: "Europe/Berlin", dateStyle: "short", timeStyle: "short" });
  return lat != null && lng != null ? `${t} · ${lat.toFixed(5)}, ${lng.toFixed(5)}` : t;
}
