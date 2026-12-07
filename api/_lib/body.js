/* Lecture du corps des requêtes (JSON, formulaire, envoi de fichier). */
import Busboy from 'busboy';

async function raw(req, max) {
  if (req.readableEnded) { // corps déjà lu par la plateforme
    const b = req.body;
    return Buffer.isBuffer(b) ? b : Buffer.from(typeof b === 'string' ? b : JSON.stringify(b ?? ''));
  }
  const chunks = []; let size = 0;
  for await (const c of req) {
    size += c.length;
    if (size > max) { const e = new Error('too_large'); e.code = 'too_large'; throw e; }
    chunks.push(c);
  }
  return Buffer.concat(chunks);
}

export async function readJson(req, max) {
  const buf = await raw(req, max);
  return JSON.parse(buf.toString('utf8'));
}

/* Renvoie { fields, file } pour du multipart, ou { fields } pour du JSON / urlencoded */
export async function readForm(req, maxFile) {
  const type = String(req.headers['content-type'] || '');
  if (!type.startsWith('multipart/form-data')) {
    const buf = await raw(req, 100000);
    const text = buf.toString('utf8');
    if (type.includes('json')) { try { return { fields: JSON.parse(text) || {} }; } catch { return { fields: {} }; } }
    return { fields: Object.fromEntries(new URLSearchParams(text)) };
  }
  const buf = await raw(req, maxFile + 200000);
  return new Promise((resolve, reject) => {
    const fields = {}; let file = null;
    const bb = Busboy({ headers: req.headers, limits: { fileSize: maxFile, files: 1, fields: 10, fieldSize: 10000 } });
    bb.on('field', (n, v) => { fields[n] = v; });
    bb.on('file', (n, stream, info) => {
      const parts = []; let truncated = false;
      stream.on('data', (d) => parts.push(d));
      stream.on('limit', () => { truncated = true; });
      stream.on('end', () => { file = { buffer: Buffer.concat(parts), truncated, filename: info.filename }; });
    });
    bb.on('error', reject);
    bb.on('close', () => resolve({ fields, file }));
    bb.end(buf);
  });
}
