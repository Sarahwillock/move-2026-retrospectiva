// Ajustes feitos pela página de administração.
// GET /api/config  → { textos, ocultas, movidas, destaques }
//   textos:    { "1": "...", ... "12": "..." }
//   ocultas:   ["fotos/03-marco/02.jpg", ...]
//   movidas:   { "<foto>": 7 | "mais" }      → foto que mudou de mês
//   destaques: { "5": ["<foto>", ...] }      → até 10 fotos nas paredes da sala do mês
// PUT /api/config  → { textos } ou { ocultas } ou { fotos: { movidas, destaques } } (precisa da senha de admin)
// Cada salvamento vira um arquivo novo; vale sempre o mais recente.
import { blobReady, clean, fail, isAdmin, readRecords, saveRecord, send, storageError } from './_lib.js';

const TEXTOS = 'config/textos/';
const OCULTAS = 'config/ocultas/';
const FOTOS = 'config/fotos/';
const MAX_PAREDE = 10;

export default async function handler(req, res) {
  if (!blobReady()) return fail(res, 503, 'A administração ainda não foi ativada.');
  try {
    if (req.method === 'GET') {
      const [[textos], [ocultas], [fotos]] = await Promise.all([readRecords(TEXTOS, 1), readRecords(OCULTAS, 1), readRecords(FOTOS, 1)]);
      res.setHeader('Cache-Control', 'no-store');
      return res.status(200).json({
        textos: textos?.textos || {},
        ocultas: ocultas?.ocultas || [],
        movidas: fotos?.movidas || {},
        destaques: fotos?.destaques || {}
      });
    }
    if (req.method === 'PUT') {
      if (!isAdmin(req)) return fail(res, 401, 'Senha de administração incorreta.');
      const body = req.body || {};
      if (body.textos && typeof body.textos === 'object') {
        const textos = {};
        for (let mes = 1; mes <= 12; mes++) {
          const valor = clean(body.textos[mes] ?? body.textos[String(mes)], 1500);
          if (valor) textos[mes] = valor;
        }
        await saveRecord(TEXTOS, { textos });
        return send(res, 200, { ok: true, textos });
      }
      if (Array.isArray(body.ocultas)) {
        const ocultas = [...new Set(body.ocultas.map(item => clean(item, 300)).filter(Boolean))].slice(0, 3000);
        await saveRecord(OCULTAS, { ocultas });
        return send(res, 200, { ok: true, ocultas });
      }
      if (body.fotos && typeof body.fotos === 'object') {
        const movidas = {};
        for (const [chave, destino] of Object.entries(body.fotos.movidas || {}).slice(0, 3000)) {
          const foto = clean(chave, 300);
          const mes = destino === 'mais' ? 'mais' : Number(destino);
          if (foto && (mes === 'mais' || (Number.isInteger(mes) && mes >= 1 && mes <= 12))) movidas[foto] = mes;
        }
        const destaques = {};
        for (let mes = 1; mes <= 12; mes++) {
          const lista = body.fotos.destaques?.[mes] ?? body.fotos.destaques?.[String(mes)];
          if (Array.isArray(lista)) destaques[mes] = [...new Set(lista.map(item => clean(item, 300)).filter(Boolean))].slice(0, MAX_PAREDE);
        }
        await saveRecord(FOTOS, { movidas, destaques });
        return send(res, 200, { ok: true, movidas, destaques });
      }
      return fail(res, 400, 'Nada para salvar.');
    }
    res.setHeader('Allow', 'GET, PUT');
    return fail(res, 405, 'Método não permitido.');
  } catch (error) {
    return storageError(res, error);
  }
}
