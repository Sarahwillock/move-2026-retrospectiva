// Comentários de cada foto.
// GET    /api/comentarios?foto=<id>   → lista os comentários da foto
// GET    /api/comentarios?todos=1     → últimos comentários de todas as fotos (admin)
// POST   /api/comentarios             → { foto, nome, texto } cria um comentário
// DELETE /api/comentarios             → { id } apaga (precisa da senha de admin)
import { blobReady, clean, del, fail, isAdmin, isBot, ownBlobUrl, readRecords, saveRecord, send, slug, storageError } from './_lib.js';

const PASTA = 'comentarios';

export default async function handler(req, res) {
  if (!blobReady()) return fail(res, 503, 'Comentários ainda não foram ativados.');
  try {
    if (req.method === 'GET') {
      if (req.query.todos) {
        if (!isAdmin(req)) return fail(res, 401, 'Senha de administração incorreta.');
        return send(res, 200, { comentarios: await readRecords(`${PASTA}/`, 300) });
      }
      const foto = clean(req.query.foto, 300);
      if (!foto) return fail(res, 400, 'Informe a foto.');
      const itens = await readRecords(`${PASTA}/${slug(foto, 140)}/`, 300);
      itens.sort((a, b) => String(a.em).localeCompare(String(b.em)));
      return send(res, 200, { comentarios: itens });
    }
    if (req.method === 'POST') {
      const body = req.body || {};
      if (isBot(body)) return send(res, 200, { ok: true });
      const foto = clean(body.foto, 300);
      const nome = clean(body.nome, 60) || 'Alguém da MOVE';
      const texto = clean(body.texto, 500);
      if (!foto || !texto) return fail(res, 400, 'Escreva um comentário.');
      const comentario = await saveRecord(`${PASTA}/${slug(foto, 140)}/`, { foto, nome, texto });
      return send(res, 201, { comentario });
    }
    if (req.method === 'DELETE') {
      if (!isAdmin(req)) return fail(res, 401, 'Senha de administração incorreta.');
      const id = String(req.body?.id || '');
      if (!ownBlobUrl(id, PASTA)) return fail(res, 400, 'Comentário inválido.');
      await del(id);
      return send(res, 200, { ok: true });
    }
    res.setHeader('Allow', 'GET, POST, DELETE');
    return fail(res, 405, 'Método não permitido.');
  } catch (error) {
    return storageError(res, error);
  }
}
