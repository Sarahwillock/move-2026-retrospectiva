// Fotos enviadas pelas pessoas para cada mês.
// GET    /api/fotos            → todas as fotos e vídeos enviados, com o mês de cada um
// (vídeos chegam direto do navegador pelo /api/upload)
// POST   /api/fotos            → { mes, nome, imagem (data URL JPEG/PNG/WebP), w, h }
// DELETE /api/fotos            → { url } apaga (precisa da senha de admin)
import { blobReady, clean, del, fail, isAdmin, isBot, list, ownBlobUrl, put, send, slug, storageError } from './_lib.js';

const PASTA = 'fotos-enviadas';
const TIPOS = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };
const MAX_BYTES = 3 * 1024 * 1024;


// Caminho: fotos-enviadas/08/1600x1200--maria--1765123456789-<sufixo>.jpg
function parse(blob) {
  const m = blob.pathname.match(/^fotos-enviadas\/(\d{2})\/(\d+)x(\d+)--([a-z0-9-]*)--(\d+)/);
  if (!m) return null;
  return {
    tipo: /\.(mp4|mov|m4v|webm)$/i.test(blob.pathname) ? 'video' : 'foto',
    url: blob.url,
    mes: Number(m[1]),
    w: Number(m[2]),
    h: Number(m[3]),
    por: m[4] && m[4] !== 'x' ? m[4].replace(/-/g, ' ') : '',
    em: blob.uploadedAt
  };
}

export default async function handler(req, res) {
  if (!blobReady()) return fail(res, 503, 'O envio de fotos ainda não foi ativado.');
  try {
    if (req.method === 'GET') {
      const fotos = [];
      let cursor;
      do {
        const page = await list({ prefix: PASTA + '/', limit: 1000, cursor });
        for (const blob of page.blobs) { const foto = parse(blob); if (foto) fotos.push(foto); }
        cursor = page.hasMore ? page.cursor : undefined;
      } while (cursor && fotos.length < 5000);
      fotos.sort((a, b) => new Date(a.em) - new Date(b.em));
      res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=20, stale-while-revalidate=60');
      return res.status(200).json({ fotos });
    }
    if (req.method === 'POST') {
      const body = req.body || {};
      if (isBot(body)) return send(res, 200, { ok: true });
      const mes = Number(body.mes);
      if (!Number.isInteger(mes) || mes < 1 || mes > 12) return fail(res, 400, 'Escolha o mês da foto.');
      const match = String(body.imagem || '').match(/^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/);
      if (!match) return fail(res, 400, 'Envie uma foto em JPG, PNG ou WebP.');
      const bytes = Buffer.from(match[2], 'base64');
      if (!bytes.length || bytes.length > MAX_BYTES) return fail(res, 413, 'A foto ficou grande demais. Tente outra.');
      const w = Math.max(1, Math.min(10000, Math.round(Number(body.w) || 1)));
      const h = Math.max(1, Math.min(10000, Math.round(Number(body.h) || 1)));
      const por = slug(clean(body.nome, 40), 40);
      const pathname = `${PASTA}/${String(mes).padStart(2, '0')}/${w}x${h}--${por}--${Date.now()}.${TIPOS[match[1]]}`;
      const blob = await put(pathname, bytes, { access: 'public', contentType: match[1], addRandomSuffix: true });
      return send(res, 201, { foto: parse({ ...blob, uploadedAt: new Date().toISOString() }) });
    }
    if (req.method === 'DELETE') {
      if (!isAdmin(req)) return fail(res, 401, 'Senha de administração incorreta.');
      const url = String(req.body?.url || '');
      if (!ownBlobUrl(url, PASTA)) return fail(res, 400, 'Foto inválida.');
      await del(url);
      return send(res, 200, { ok: true });
    }
    res.setHeader('Allow', 'GET, POST, DELETE');
    return fail(res, 405, 'Método não permitido.');
  } catch (error) {
    return storageError(res, error);
  }
}
