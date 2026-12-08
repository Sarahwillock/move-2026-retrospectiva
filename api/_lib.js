// Funções de apoio compartilhadas pelas rotas em /api.
// Arquivos que começam com "_" não viram rotas na Vercel.
import { timingSafeEqual, createHash, createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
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
  return Boolean(senha) && typeof dada === 'string' && timingSafeEqual(createHash('sha256').update(dada).digest(), createHash('sha256').update(senha).digest());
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
  if (prefix === 'confirmacoes/') privateKey();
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
      let dados = await r.json();
      if (prefix === 'confirmacoes/') {
        if (!dados.enc) return { ...dados, id: blob.url, legado: true };
        const key = privateKey();
        const decipher = createDecipheriv('aes-256-gcm', key, Buffer.from(dados.iv, 'base64'));
        decipher.setAuthTag(Buffer.from(dados.tag, 'base64'));
        dados = JSON.parse(Buffer.concat([decipher.update(Buffer.from(dados.enc, 'base64')), decipher.final()]).toString());
      }
      return { ...dados, id: blob.url };
    } catch {
      return null;
    }
  }));
  return itens.filter(Boolean);
}

function privateKey() {
  const secret = process.env.RSVP_ENCRYPTION_KEY;
  if (!secret || !/^[a-f0-9]{64}$/i.test(secret)) throw new Error('RSVP encryption key missing');
  return Buffer.from(secret, 'hex');
}

export async function saveRecord(prefix, dados) {
  const registro = { ...dados, em: new Date().toISOString() };
  let payload = registro;
  if (prefix === 'confirmacoes/') {
    const iv = randomBytes(12);
    const cipher = createCipheriv('aes-256-gcm', privateKey(), iv);
    const enc = Buffer.concat([cipher.update(JSON.stringify(registro)), cipher.final()]);
    payload = { iv: iv.toString('base64'), tag: cipher.getAuthTag().toString('base64'), enc: enc.toString('base64') };
  }
  const blob = await put(prefix + Date.now() + '.json', JSON.stringify(payload), {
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
