# MOVE 2026

Retrospectiva MOVE 2026 e convite para o último culto do ano.

- `index.html`: o site completo (galeria 3D com uma sala por mês, sala de exposição com todas as fotos e vídeos, mural de memórias, álbum e convite).
- `fotos/`: fotos de cada mês e da seção "Mais momentos".
- `api/`: funções da Vercel que guardam fotos e vídeos enviados, comentários, memórias e confirmações no Vercel Blob.
  Os vídeos vão direto do navegador para o Blob; `api/upload.js` só autoriza o envio (até 300 MB).
- `vendor/blob-upload.js`: biblioteca da Vercel para o envio de vídeos pelo navegador.

## Para ligar comentários e envio de fotos (Vercel)

1. No projeto da Vercel: **Storage → Create → Blob**, escolha acesso **Public** e conecte ao projeto.
2. Em **Settings → Environment Variables**, crie `ADMIN_SENHA` com a senha de administração.
3. Faça um novo deploy (subir arquivos no GitHub já faz isso).

Área administrativa: abra `admin.html` (ex.: `https://seu-site.vercel.app/admin.html`) e digite a senha.
Nela dá para editar os textos dos meses, escolher até 10 fotos por mês para as paredes da galeria 3D, mover fotos entre os meses, ocultar fotos originais, apagar fotos e vídeos enviados, comentários e memórias, e ver/baixar as confirmações.
`dados.json` lista as fotos originais e os textos padrão usados pela administração.

Modo rápido no próprio site: abra o site com `?admin` no endereço (ex.: `https://seu-site.vercel.app/?admin`) e digite a senha.
Nele aparecem botões para apagar fotos enviadas, comentários e memórias, e a lista de confirmações de presença.

Para mudar os textos dos meses, edite a lista `HISTORIAS` no começo do script do `index.html`.
Para mudar o tempo do tour, edite `TOUR` logo abaixo; o ritmo da retrospectiva (botão "Galeria") fica em `RETROSPECTIVA`, e o da sala de exposição (botão "Exposição") em `EXPOSICAO`.
