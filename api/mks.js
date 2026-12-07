/* API du site Mksglobal Consulting (remplace api.php).
   Appelée par le site via /api.php?action=... (réécriture définie dans vercel.json).
   Lecture publique du contenu ; écriture réservée à l'administrateur. */
import crypto from 'node:crypto';
import { readStore, writeStore, saveImage, storageReady } from './_lib/storage.js';
import { configured, checkPassword, makeCookie, clearCookie, sessionToken, csrfFor, csrfOk } from './_lib/auth.js';
import { readJson, readForm } from './_lib/body.js';

const MAX_UPLOAD = 4 * 1024 * 1024;   // Vercel limite le corps d'une requête à 4,5 Mo
const MAX_JSON = 1500000;
const attempts = new Map();            // limitation des essais de connexion (par instance)

function out(res, obj, code = 200) {
  res.statusCode = code;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.end(JSON.stringify(obj));
}

/* Détecte le vrai type de l'image (et non celui annoncé par le navigateur) */
function sniff(b) {
  if (b.length > 12 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return ['image/jpeg', 'jpg'];
  if (b.length > 12 && b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return ['image/png', 'png'];
  if (b.length > 12 && b.toString('ascii', 0, 4) === 'RIFF' && b.toString('ascii', 8, 12) === 'WEBP') return ['image/webp', 'webp'];
  if (b.length > 12 && b.toString('ascii', 0, 3) === 'GIF') return ['image/gif', 'gif'];
  return null;
}

function cleanStore(d) {
  const clean = { socials: {}, notifications: [], events: [], news: [], resources: [], settings: {} };
  for (const k of ['notifications', 'events', 'news', 'resources']) {
    clean[k] = (Array.isArray(d[k]) ? d[k] : []).filter((x) => x && typeof x === 'object' && !Array.isArray(x));
  }
  for (const k of ['socials', 'settings']) {
    const m = {};
    for (const [key, val] of Object.entries(d[k] && typeof d[k] === 'object' ? d[k] : {})) {
      if (typeof val === 'string') m[key] = val;
    }
    clean[k] = m;
  }
  return clean;
}

export default async function handler(req, res) {
  try {
    const url = new URL(req.url, 'http://localhost');
    const action = url.searchParams.get('action') || '';
    const secure = (req.headers['x-forwarded-proto'] || '').includes('https');

    if (action === 'get') return out(res, { ok: true, data: await readStore() });

    const token = sessionToken(req);
    if (action === 'status') {
      return out(res, { ok: true, configured: configured(), authed: !!token, csrf: token ? csrfFor(token) : '', storage: storageReady() });
    }

    if (req.method !== 'POST') return out(res, { ok: false, error: 'Méthode non autorisée.' }, 405);

    if (action === 'login') {
      if (!configured()) return out(res, { ok: false, error: 'Définissez d’abord ADMIN_PASSWORD (8 caractères minimum) dans les variables d’environnement Vercel.' }, 400);
      const ip = crypto.createHash('sha256').update(String(req.headers['x-forwarded-for'] || req.socket?.remoteAddress || '') + 'mks').digest('hex');
      const now = Date.now();
      const recent = (attempts.get(ip) || []).filter((t) => t > now - 600000);
      if (recent.length >= 8) return out(res, { ok: false, error: 'Trop de tentatives. Réessayez dans 10 minutes.' }, 429);
      const { fields } = await readForm(req, 1000);
      if (checkPassword(fields.password || '')) {
        attempts.delete(ip);
        const c = makeCookie(secure);
        res.setHeader('Set-Cookie', c.header);
        return out(res, { ok: true, csrf: csrfFor(c.token) });
      }
      recent.push(now); attempts.set(ip, recent);
      await new Promise((r) => setTimeout(r, 700));
      return out(res, { ok: false, error: 'Mot de passe incorrect.' }, 401);
    }

    /* Toutes les actions suivantes exigent d'être connecté */
    if (!token) return out(res, { ok: false, error: 'Connexion requise.' }, 401);
    if (!csrfOk(req, token)) return out(res, { ok: false, error: 'Session expirée, reconnectez-vous.' }, 403);

    if (action === 'logout') {
      res.setHeader('Set-Cookie', clearCookie(secure));
      return out(res, { ok: true });
    }

    if (!storageReady()) {
      return out(res, { ok: false, error: 'Stockage non connecté : dans Vercel, ouvrez l’onglet Storage et connectez un Blob store (public) au projet, puis redéployez.' }, 500);
    }

    if (action === 'save') {
      let input;
      try { input = await readJson(req, MAX_JSON); }
      catch (e) { return out(res, e.code === 'too_large' ? { ok: false, error: 'Données trop volumineuses.' } : { ok: false, error: 'Données invalides.' }, e.code === 'too_large' ? 413 : 400); }
      if (!input || typeof input.data !== 'object' || input.data === null || Array.isArray(input.data)) return out(res, { ok: false, error: 'Données invalides.' }, 400);
      await writeStore(cleanStore(input.data));
      return out(res, { ok: true, saved: new Date().toISOString() });
    }

    if (action === 'upload') {
      let form;
      try { form = await readForm(req, MAX_UPLOAD); }
      catch (e) { return out(res, { ok: false, error: e.code === 'too_large' ? 'Image trop lourde (4 Mo maximum).' : 'Envoi du fichier impossible.' }, e.code === 'too_large' ? 413 : 400); }
      const f = form.file;
      if (!f || !f.buffer.length) return out(res, { ok: false, error: 'Envoi du fichier impossible.' }, 400);
      if (f.truncated) return out(res, { ok: false, error: 'Image trop lourde (4 Mo maximum).' }, 413);
      const kind = sniff(f.buffer);
      if (!kind) return out(res, { ok: false, error: 'Seules les images JPG, PNG, WebP ou GIF sont acceptées.' }, 415);
      const name = crypto.randomBytes(8).toString('hex') + '.' + kind[1];
      const p = await saveImage(name, f.buffer, kind[0]);
      return out(res, { ok: true, path: p });
    }

    return out(res, { ok: false, error: 'Action inconnue.' }, 404);
  } catch (e) {
    console.error('api/mks:', e);
    return out(res, { ok: false, error: 'Erreur serveur : ' + (e && e.message ? e.message : 'inconnue') }, 500);
  }
}
