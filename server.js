/* =====================================================================
   BACKEND — servidor Node.js sem dependências

   Rotas:
     GET  /api/portfolio  -> devolve os dados salvos
     PUT  /api/portfolio  -> grava os dados (o frontend chama sozinho)
     GET  /*              -> entrega os arquivos da pasta ../frontend
   ===================================================================== */
const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = process.env.PORT || 3000;
const FRONTEND_DIR = path.join(__dirname, '..', 'frontend');
const DATA_DIR = path.join(__dirname, 'data');
const DATA_FILE = path.join(DATA_DIR, 'portfolio-data.json');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon'
};

fs.mkdirSync(DATA_DIR, { recursive: true });

function lerDados() {
  try {
    return JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
  } catch (e) {
    return {}; // primeira vez: o frontend cria os dados iniciais
  }
}

function gravarDados(dados) {
  // grava num arquivo temporário e troca, para nunca corromper o JSON
  const tmp = DATA_FILE + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(dados, null, 2));
  fs.renameSync(tmp, DATA_FILE);
}

function lerCorpo(req, cb) {
  let corpo = '';
  req.on('data', (c) => {
    corpo += c;
    if (corpo.length > 2e6) req.destroy(); // limite de 2 MB
  });
  req.on('end', () => cb(corpo));
}

function servirArquivo(url, res) {
  const rel = url === '/' ? 'index.html' : decodeURIComponent(url);
  const arquivo = path.normalize(path.join(FRONTEND_DIR, rel));
  // impede acessar arquivos fora da pasta frontend
  if (!arquivo.startsWith(FRONTEND_DIR)) {
    res.writeHead(403);
    return res.end('Acesso negado');
  }
  fs.readFile(arquivo, (err, conteudo) => {
    if (err) {
      res.writeHead(404);
      return res.end('Não encontrado');
    }
    const tipo = MIME[path.extname(arquivo)] || 'application/octet-stream';
    res.writeHead(200, { 'Content-Type': tipo });
    res.end(conteudo);
  });
}

const servidor = http.createServer((req, res) => {
  const url = req.url.split('?')[0];

  if (url === '/api/portfolio' && req.method === 'GET') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    return res.end(JSON.stringify(lerDados()));
  }

  // PUT (fetch) ou POST (sendBeacon ao fechar a aba)
  if (url === '/api/portfolio' && (req.method === 'PUT' || req.method === 'POST')) {
    return lerCorpo(req, (corpo) => {
      try {
        gravarDados(JSON.parse(corpo));
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end('{"ok":true}');
      } catch (e) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end('{"ok":false}');
      }
    });
  }

  if (req.method === 'GET') return servirArquivo(url, res);

  res.writeHead(405);
  res.end('Método não permitido');
});

servidor.listen(PORT, () => {
  console.log('Portfólio rodando em http://localhost:' + PORT);
});
