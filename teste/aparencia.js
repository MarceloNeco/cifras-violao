/* Teste automático: a aparência não some com internet ruim nem em navegador antigo.
   Ficha: docs/specs/aparencia-internet-ruim.md (CA-1 a CA-5). Sobe o próprio servidor; não usa internet.
   Uso (na raiz do repositório): NODE_PATH=/opt/node22/lib/node_modules node teste/aparencia.js [pasta do site] */
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const RAIZ = path.resolve(process.argv[2] || path.join(__dirname, '..'));
const TIPOS = { html: 'text/html', js: 'text/javascript', mjs: 'text/javascript', css: 'text/css', json: 'application/json', jpg: 'image/jpeg', png: 'image/png', txt: 'text/plain' };
const falhas = []; let total = 0;
const conferir = (ok, msg) => { total++; if (!ok) falhas.push(msg); console.log((ok ? '  ✓ ' : '  ✗ ') + msg); };

/* cada cenário tem o seu servidor: falha = arquivos que não respondem ('*' = sem internet); antigo = sem color-mix */
function servidor(opcoes) {
  const s = http.createServer((req, res) => {
    const nome = decodeURIComponent(req.url.split('?')[0]).replace(/^\/$/, '/index.html');
    if (opcoes.falha === '*' || opcoes.falha === nome) return req.socket.destroy();
    const arq = path.join(RAIZ, nome);
    if (!fs.existsSync(arq) || fs.statSync(arq).isDirectory()) { res.writeHead(404); return res.end(); }
    let corpo = fs.readFileSync(arq);
    if (opcoes.antigo && nome === '/estilo.css') corpo = corpo.toString().replace(/color-mix\(/g, 'funcao-que-nao-existe(');
    res.writeHead(200, { 'content-type': TIPOS[arq.split('.').pop()] || 'application/octet-stream', 'cache-control': 'max-age=600' });
    res.end(corpo);
  });
  return new Promise(ok => s.listen(0, () => ok({ base: 'http://localhost:' + s.address().port + '/', fechar: () => { s.close(); s.closeAllConnections(); } })));
}
async function contexto(browser, base, extra) {
  const c = await browser.newContext(Object.assign({ viewport: { width: 820, height: 1180 }, locale: 'pt-BR', timezoneId: 'America/Sao_Paulo' }, extra));
  await c.route(u => !u.href.startsWith(base), r => r.abort());
  return c;
}

async function volta(browser, ca, falha) {
  const op = {}, s = await servidor(op), c = await contexto(browser, s.base);
  let p = await c.newPage();
  await p.goto(s.base); await p.evaluate(() => navigator.serviceWorker.ready); await p.waitForTimeout(2500); await p.close();
  op.falha = falha;
  p = await c.newPage(); await p.goto(s.base); await p.waitForTimeout(2500);
  const v = await p.evaluate(async () => {
    const f = getComputedStyle(document.documentElement).getPropertyValue('--fundo').trim();
    const fotos = [...document.querySelectorAll('*')].map(e => getComputedStyle(e).backgroundImage)
      .concat([...document.querySelectorAll('*')].map(e => getComputedStyle(e, '::before').backgroundImage))
      .map(x => (x.match(/url\("([^"]*fundo[^"]*\.jpg)"\)/) || [])[1]).filter(Boolean);
    const foto = fotos[0] ? await fetch(fotos[0]).then(r => r.ok, () => false) : false;
    const capa = await fetch('capa.jpg').then(r => r.ok, () => false);
    return { estilo: !!f, foto, capa, musicas: document.querySelectorAll('#lista a').length };
  });
  conferir(v.estilo, ca + ': a aparência continua');
  conferir(v.musicas > 50, ca + ': a lista de músicas aparece (' + v.musicas + ')');
  conferir(v.foto, ca + ': a foto de fundo aparece');
  conferir(v.capa, ca + ': a imagem do quadro do topo aparece');
  await c.close(); s.fechar();
}

async function barras(browser, antigo, largura, tema) {
  const s = await servidor({ antigo });
  const c = await contexto(browser, s.base, { viewport: { width: largura, height: 900 }, colorScheme: tema, serviceWorkers: 'block' });
  const p = await c.newPage(); await p.goto(s.base); await p.waitForTimeout(700);
  /* as barras que só existem na cifra são criadas aqui, com as mesmas classes */
  const cores = await p.evaluate(() => {
    const mede = e => { const m = getComputedStyle(e).backgroundColor.match(/[\d.]+/g) || []; const x = getComputedStyle(e).backgroundColor; return x.includes('/') ? +x.split('/')[1].replace(')', '') : m.length === 4 ? +m[3] : 1; };
    const r = {}, cria = (n, cls) => { const d = document.createElement('div'); d.className = cls; document.body.appendChild(d); r[n] = mede(d); d.remove(); };
    const palco = document.body.classList.contains('modo-palco'), fundo = document.body.classList.contains('com-fundo');
    for (const f of [true, false]) {
      document.body.classList.toggle('com-fundo', f);
      const k = f ? ' com foto' : '';
      cria('topo' + k, 'topo'); cria('painel' + k, 'painel'); cria('tocar' + k, 'play-flutuante'); cria('faixa do palco' + k, 'faixa-palco');
      if (innerWidth > 760) cria('barra fixa' + k, 'fixavel'); else cria('barra de baixo' + k, 'barra-baixo');
    }
    document.body.classList.add('modo-palco'); cria('painel no palco', 'painel');
    document.body.classList.toggle('modo-palco', palco); document.body.classList.toggle('com-fundo', fundo);
    return r;
  });
  const onde = largura + ' px, ' + (tema === 'dark' ? 'escuro' : 'claro');
  if (antigo) { const ruins = Object.keys(cores).filter(k => cores[k] !== 1); conferir(!ruins.length, 'CA-3: navegador antigo, ' + onde + ', barras com cor cheia' + (ruins.length ? ' — transparentes: ' + ruins.join(', ') : '')); }
  else { const fora = Object.keys(cores).filter(k => !(cores[k] > 0.85 && cores[k] < 1)); conferir(!fora.length, 'CA-5: navegador atual, ' + onde + ', transparência de hoje' + (fora.length ? ' — mudou: ' + fora.map(k => k + '=' + cores[k]).join(', ') : '')); }
  await c.close(); s.fechar();
}

(async () => {
  const lista = (fs.readFileSync(RAIZ + '/sw.js', 'utf8').match(/addAll\(\[([\s\S]*?)\]\)/) || ['', ''])[1].match(/'[^']+'/g).map(x => x.slice(1, -1));
  const faltam = lista.filter(x => !fs.existsSync(path.join(RAIZ, x)));
  conferir(!faltam.length, 'CA-4: todo arquivo da lista do sw.js existe' + (faltam.length ? ' — faltam: ' + faltam.join(', ') : ''));
  const usa = [...fs.readFileSync(RAIZ + '/index.html', 'utf8').matchAll(/(?:src|href)="([^":]+\.(?:js|css))"/g)].map(m => './' + m[1]);
  const fora = usa.filter(x => !lista.includes(x));
  conferir(usa.length > 5 && !fora.length, 'CA-4: a primeira visita guarda todo .css e .js do início' + (fora.length ? ' — fora: ' + fora.join(', ') : ''));

  const browser = await chromium.launch();
  try {
    const casos = [volta(browser, 'CA-1 (sem internet)', '*'), volta(browser, 'CA-2 (só o estilo falha)', '/estilo.css')];
    for (const antigo of [true, false]) for (const l of [390, 1280]) for (const t of ['light', 'dark']) casos.push(barras(browser, antigo, l, t));
    await Promise.all(casos);
  } finally { await browser.close(); }
  console.log(falhas.length ? '\nFALHOU: ' + falhas.length + ' de ' + total : '\nOK: ' + total + ' conferências');
  process.exit(falhas.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
