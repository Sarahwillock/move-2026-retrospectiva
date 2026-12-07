// Mural de memórias.
// GET    /api/memorias   → últimas memórias
// POST   /api/memorias   → { evento, texto, autor }
// DELETE /api/memorias   → { id } apaga (precisa da senha de admin)
import { blobReady, clean, del, fail, isAdmin, isBot, ownBlobUrl, readRecords, saveRecord, send, storageError } from './_lib.js';

const PASTA = 'memorias';

export default async function handler(req, res) {
  if (!blobReady()) return fail(res, 503, 'O mural ainda não foi ativado.');
  try {
    if (req.method === 'GET') {
      return send(res, 200, { memorias: await readRecords(PASTA + '/', 200) });
    }
    if (req.method === 'POST') {
      const body = req.body || {};
      if (isBot(body)) return send(res, 200, { ok: true });
      const texto = clean(body.texto, 700);
      if (!texto) return fail(res, 400, 'Escreva sua memória.');
      const memoria = await saveRecord(PASTA + '/', {
        evento: clean(body.evento, 60) || 'Outro momento da MOVE',
        texto,
        autor: clean(body.autor, 60)
      });
      return send(res, 201, { memoria });
    }
    if (req.method === 'DELETE') {
      if (!isAdmin(req)) return fail(res, 401, 'Senha de administração incorreta.');
      const id = String(req.body?.id || '');
      if (!ownBlobUrl(id, PASTA)) return fail(res, 400, 'Memória inválida.');
      await del(id);
      return send(res, 200, { ok: true });
    }
    res.setHeader('Allow', 'GET, POST, DELETE');
    return fail(res, 405, 'Método não permitido.');
  } catch (error) {
    return storageError(res, error);
  }
}
