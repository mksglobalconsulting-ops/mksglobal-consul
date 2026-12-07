/* Stockage du contenu (store.json) et des images.
   - En ligne (Vercel) : Vercel Blob, activé automatiquement quand le "Blob store" est connecté au projet.
   - En local (tests) : simples fichiers dans un dossier temporaire. */
import { put, get } from '@vercel/blob';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import seed from './seed.js';

const STORE_PATH = 'data/store.json';
const useBlob = !!(process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_STORE_ID);
const onVercel = !!process.env.VERCEL;
const LOCAL = process.env.MKS_LOCAL_DIR || '/tmp/mks-local';

/* Vrai si on peut enregistrer (Blob connecté, ou exécution locale) */
export function storageReady() { return useBlob || !onVercel; }

export async function readStore() {
  try {
    let text = null;
    if (useBlob) {
      const r = await get(STORE_PATH, { access: 'public', useCache: false });
      if (r && r.statusCode === 200) text = await new Response(r.stream).text();
    } else if (!onVercel) {
      text = await fs.readFile(path.join(LOCAL, STORE_PATH), 'utf8').catch(() => null);
    }
    if (text) {
      const j = JSON.parse(text);
      if (j && typeof j === 'object' && !Array.isArray(j)) return j;
    }
  } catch (e) { console.error('readStore:', e && e.message); }
  return structuredClone(seed);
}

export async function writeStore(obj) {
  const json = JSON.stringify(obj, null, 2);
  if (useBlob) {
    await put(STORE_PATH, json, {
      access: 'public', addRandomSuffix: false, allowOverwrite: true,
      contentType: 'application/json; charset=utf-8', cacheControlMaxAge: 60
    });
    return;
  }
  const file = path.join(LOCAL, STORE_PATH);
  await fs.mkdir(path.dirname(file), { recursive: true });
  await fs.writeFile(file, json);
}

/* Enregistre une image, renvoie son adresse (URL complète en ligne) */
export async function saveImage(name, buffer, contentType) {
  if (useBlob) {
    const r = await put('uploads/' + name, buffer, {
      access: 'public', addRandomSuffix: false, contentType, cacheControlMaxAge: 31536000
    });
    return r.url;
  }
  const file = path.join(LOCAL, 'uploads', name);
  await fs.mkdir(path.dirname(file), { recursive: true });
  await fs.writeFile(file, buffer);
  return 'uploads/' + name;
}
