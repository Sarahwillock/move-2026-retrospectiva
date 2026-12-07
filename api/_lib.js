// Funções de apoio compartilhadas pelas rotas em /api.
// Arquivos que começam com "_" não viram rotas na Vercel.
import { put, list, del } from '@vercel/blob';

export { put, list, del };

export function send(res, status, data) {
  res.setHeader('Cache-Control', 'no-store');
  res.status(status).json(data);
}

export function fail(res, status, mensagem) {
  send(res, status, { erro: mensagem });
}

// Texto limpo: sem caracteres de controle (mantém quebras de linha) e com tamanho máximo.
export function clean(value, max) {
  return String(value ?? '')
    .replace(/\r\n?/g, '\n')
    .replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
    .slice(0, max);
}

export function slug(value, max = 100) {
  return String(value ?? '')
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
    .slice(0, max) || 'x';
}

export function blobReady() {
  return Boolean(process.env.BLOB_READ_WRITE_TOKEN);
}

export function isAdmin(req) {
  const senha = process.env.ADMIN_SENHA;
  const dada = req.headers['x-admin-senha'];
  return Boolean(senha) && typeof dada === 'string' && dada.length === senha.length && dada === senha;
}

// Um blob é desta loja quando o endereço é do armazenamento da Vercel e está na pasta esperada.
export function ownBlobUrl(url, pasta) {
  try {
    const u = new URL(url);
    return u.protocol === 'https:' && /\.blob\.vercel-storage\.com$/.test(u.hostname) && u.pathname.startsWith('/' + pasta + '/');
  } catch {
    return false;
  }
}

// Lê os registros JSON guardados numa pasta, do mais novo para o mais antigo.
export async function readRecords(prefix, limite = 200) {
  const blobs = [];
  let cursor;
  do {
    const page = await list({ prefix, limit: 1000, cursor });
    blobs.push(...page.blobs);
    cursor = page.hasMore ? page.cursor : undefined;
  } while (cursor && blobs.length < 5000);
  blobs.sort((a, b) => new Date(b.uploadedAt) - new Date(a.uploadedAt));
  const recentes = blobs.slice(0, limite);
  const itens = await Promise.all(recentes.map(async blob => {
    try {
      const r = await fetch(blob.url, { cache: 'no-store' });
      if (!r.ok) return null;
      const dados = await r.json();
      return { ...dados, id: blob.url };
    } catch {
      return null;
    }
  }));
  return itens.filter(Boolean);
}

export async function saveRecord(prefix, dados) {
  const registro = { ...dados, em: new Date().toISOString() };
  const blob = await put(prefix + Date.now() + '.json', JSON.stringify(registro), {
    access: 'public',
    contentType: 'application/json',
    addRandomSuffix: true
  });
  return { ...registro, id: blob.url };
}

// Campo "site" escondido: pessoas não preenchem, robôs costumam preencher.
export function isBot(body) {
  return Boolean(body && typeof body.site === 'string' && body.site.trim());
}

export function storageError(res, error) {
  console.error(error);
  const texto = String(error?.message || error);
  if (/access/i.test(texto) && /private/i.test(texto)) {
    return fail(res, 500, 'O armazenamento foi criado como privado. Crie um Blob público na Vercel.');
  }
  return fail(res, 500, 'Não foi possível salvar agora. Tente de novo em instantes.');
}
