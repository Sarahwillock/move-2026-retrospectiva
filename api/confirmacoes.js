// Confirmações de presença no último culto.
// POST /api/confirmacoes   → { nome, pessoas } registra uma confirmação
// GET  /api/confirmacoes   → lista todas (precisa da senha de admin)
import { blobReady, clean, fail, isAdmin, isBot, readRecords, saveRecord, send, storageError } from './_lib.js';

const PASTA = 'confirmacoes';

export default async function handler(req, res) {
  if (!blobReady()) return fail(res, 503, 'As confirmações ainda não foram ativadas.');
  try {
    if (req.method === 'POST') {
      const body = req.body || {};
      if (isBot(body)) return send(res, 200, { ok: true });
      const nome = clean(body.nome, 120);
      if (!nome) return fail(res, 400, 'Digite seu nome.');
      const pessoas = Math.max(0, Math.min(20, Math.round(Number(body.pessoas) || 0)));
      await saveRecord(PASTA + '/', { nome, pessoas });
      return send(res, 201, { ok: true });
    }
    if (req.method === 'GET') {
      if (!isAdmin(req)) return fail(res, 401, 'Senha de administração incorreta.');
      const lista = await readRecords(PASTA + '/', 2000);
      lista.sort((a, b) => String(a.em).localeCompare(String(b.em)));
      const total = lista.reduce((soma, item) => soma + 1 + (Number(item.pessoas) || 0), 0);
      return send(res, 200, { confirmacoes: lista, total });
    }
    res.setHeader('Allow', 'GET, POST');
    return fail(res, 405, 'Método não permitido.');
  } catch (error) {
    return storageError(res, error);
  }
}
