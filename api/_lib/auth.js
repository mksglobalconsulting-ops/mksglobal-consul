/* Authentification admin : cookie signé (HttpOnly) + jeton CSRF.
   Variables d'environnement : ADMIN_PASSWORD (obligatoire, 8 caractères min.), SESSION_SECRET (recommandé). */
import crypto from 'node:crypto';

const COOKIE = 'mksadmin';
const TTL = 12 * 3600; // durée de session : 12 h

const pw = () => process.env.ADMIN_PASSWORD || '';
const key = () => crypto.createHash('sha256').update('mks|' + (process.env.SESSION_SECRET || pw())).digest();
const hmac = (s) => crypto.createHmac('sha256', key()).update(s).digest('hex');
const safeEq = (a, b) => {
  const x = Buffer.from(String(a)), y = Buffer.from(String(b));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
};

export function configured() { return pw() !== '' && pw() !== 'CHANGEZ-MOI' && pw().length >= 8; }

export function checkPassword(input) {
  const h = (s) => crypto.createHash('sha256').update(String(s)).digest();
  return crypto.timingSafeEqual(h(input), h(pw()));
}

export function makeCookie(secure) {
  const val = (Math.floor(Date.now() / 1000) + TTL) + '.' + crypto.randomBytes(12).toString('hex');
  const token = val + '.' + hmac(val);
  return { token, header: `${COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${TTL}${secure ? '; Secure' : ''}` };
}
export function clearCookie(secure) {
  return `${COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secure ? '; Secure' : ''}`;
}

export function sessionToken(req) {
  const m = /(?:^|;\s*)mksadmin=([^;]+)/.exec(req.headers.cookie || '');
  if (!m || !configured()) return null;
  const parts = m[1].split('.');
  if (parts.length !== 3) return null;
  const val = parts[0] + '.' + parts[1];
  if (!safeEq(parts[2], hmac(val))) return null;
  if (Number(parts[0]) < Date.now() / 1000) return null;
  return m[1];
}

export const csrfFor = (token) => hmac('csrf|' + token).slice(0, 32);
export function csrfOk(req, token) {
  const t = req.headers['x-csrf'];
  return typeof t === 'string' && safeEq(t, csrfFor(token));
}
