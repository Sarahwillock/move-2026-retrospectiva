// Autoriza o envio de vídeos direto do navegador para o Vercel Blob.
// O arquivo não passa por esta função (o limite dela é de ~4,5 MB); ela só confere
// o caminho, o tipo e o tamanho e devolve uma autorização temporária.
import { handleUpload } from '@vercel/blob/client';
import { blobReady, fail } from './_lib.js';

const CAMINHO = /^fotos-enviadas\/(0[1-9]|1[0-2])\/\d{1,5}x\d{1,5}--[a-z0-9-]{0,40}--\d{10,}\.(mp4|mov|m4v|webm)$/;
const TIPOS = ['video/mp4', 'video/quicktime', 'video/x-m4v', 'video/webm'];

export default async function handler(req, res) {
  if (!blobReady()) return fail(res, 503, 'O envio de vídeos ainda não foi ativado.');
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return fail(res, 405, 'Método não permitido.');
  }
  try {
    const resposta = await handleUpload({
      body: req.body,
      request: req,
      onBeforeGenerateToken: async pathname => {
        if (!CAMINHO.test(pathname)) throw new Error('Caminho de vídeo inválido.');
        return {
          allowedContentTypes: TIPOS,
          maximumSizeInBytes: 300 * 1024 * 1024,
          addRandomSuffix: true,
          validUntil: Date.now() + 60 * 60 * 1000
        };
      }
    });
    res.setHeader('Cache-Control', 'no-store');
    return res.status(200).json(resposta);
  } catch (error) {
    console.error(error);
    return fail(res, 400, 'Não foi possível autorizar o envio deste vídeo.');
  }
}
