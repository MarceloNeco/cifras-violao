/* Teste automático: a aparência não some com internet ruim nem em navegador antigo.
   Ficha: docs/specs/aparencia-internet-ruim.md (CA-1 a CA-7). Sobe o próprio servidor; não usa internet.
   Uso (na raiz do repositório): NODE_PATH=/opt/node22/lib/node_modules node teste/aparencia.js [pasta do site] */
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const RAIZ = path.resolve(process.argv[2] || path.join(__dirname, '..'));
const TIPOS = { html: 'text/html', js: 'text/javascript', mjs: 'text/javascript', css: 'text/css', json: 'application/json', jpg: 'image/jpeg', png: 'image/png', txt: 'text/plain' };
const falhas = []; let total = 0;
const conferir = (ok, msg) => { total++; if (!ok) falhas.push(msg); console.log((ok ? '  ✓ ' : '  ✗ ') + msg); };

/* cada cenário tem o seu servidor: falha = arquivos que não respondem ('*' = sem internet); antigo = sem color-mix;
   anterior = o sw.js de uma versão passada, para provar a troca; semMemoria = o navegador não reaproveita nada */
function servidor(opcoes) {
  const s = http.createServer((req, res) => {
    const nome = decodeURIComponent(req.url.split('?')[0]).replace(/^\/$/, '/index.html');
    if (opcoes.falha === '*' || opcoes.falha === nome) return req.socket.destroy();
    const arq = path.join(RAIZ, nome);
    if (!fs.existsSync(arq) || fs.statSync(arq).isDirectory()) { res.writeHead(404); return res.end(); }
    let corpo = fs.readFileSync(arq);
    if (opcoes.antigo && nome === '/estilo.css') corpo = corpo.toString().replace(/color-mix\(/g, 'funcao-que-nao-existe(');
    if (opcoes.anterior && nome === '/sw.js') corpo = corpo.toString().replace(/VERSAO = '[^']+'/, "VERSAO = 'v-anterior'");
    res.writeHead(200, { 'content-type': TIPOS[arq.split('.').pop()] || 'application/octet-stream', 'cache-control': opcoes.semMemoria ? 'no-store' : 'max-age=600' });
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

/* CA-6: a versão nova chega, mas um arquivo da lista falha no meio; depois a internet some, ou volta boa */
async function troca(browser, volta) {
  const op = { anterior: true, semMemoria: true }, s = await servidor(op), c = await contexto(browser, s.base);
  const visita = async () => { const p = await c.newPage(); await p.goto(s.base).catch(() => {}); return p; };
  /* a troca leva uns 3 s e varia: pergunta ao navegador se já acabou (até 15 s), em vez de confiar num tempo fixo */
  const acabou = async (p, precisaDaNova) => {
    for (const fim = Date.now() + 15000; Date.now() < fim; await p.waitForTimeout(200)) {
      if (await p.evaluate(async precisa => {
        const g = await navigator.serviceWorker.getRegistration(), k = await caches.keys();
        return !!g && !g.installing && !g.waiting && !!g.active && g.active.state === 'activated' && (!precisa || k.some(x => !x.endsWith('v-anterior')));
      }, precisaDaNova)) return true;
    }
    return false;
  };
  let p = await visita(); await acabou(p, false); await p.close();
  op.anterior = false; op.falha = '/fundo.jpg'; p = await visita();
  conferir(await acabou(p, true), 'CA-6: o navegador tentou pôr a versão nova'); await p.close();
  op.falha = volta ? null : '*'; p = await visita();
  if (volta) for (let n = 0; n < 60 && (await p.evaluate(() => caches.keys())).length > 1; n++) await p.waitForTimeout(200);
  else await p.waitForTimeout(2500);
  const v = await p.evaluate(async () => ({
    estilo: !!getComputedStyle(document.documentElement).getPropertyValue('--fundo').trim(),
    musicas: document.querySelectorAll('#lista a').length,
    gavetas: self.caches ? await caches.keys() : []
  })).catch(() => ({ estilo: false, musicas: 0, gavetas: [] }));
  if (volta) conferir(v.gavetas.length === 1 && !v.gavetas[0].endsWith('v-anterior'), 'CA-6: na visita boa seguinte a versão nova entra e a anterior sai (' + v.gavetas.join(', ') + ')');
  else conferir(v.estilo && v.musicas > 50, 'CA-6: atualização pela metade não apaga o que estava guardado (sem internet: aparência ' + (v.estilo ? 'sim' : 'não') + ', ' + v.musicas + ' músicas)');
  await c.close(); s.fechar();
}

/* a transparência de cada barra em navegador atual, medida na 2.12.0 publicada */
const HOJE = { 'topo': 0.94, 'topo com foto': 0.88, 'painel': 0.92, 'painel com foto': 0.92, 'tocar': 0.92, 'tocar com foto': 0.92, 'faixa do palco': 0.9, 'faixa do palco com foto': 0.9,
  'barra fixa': 0.95, 'barra fixa com foto': 0.9, 'barra de baixo': 0.94, 'barra de baixo com foto': 0.94, 'painel no palco': 0.96 };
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
  else { const fora = Object.keys(cores).filter(k => !(Math.abs(cores[k] - HOJE[k]) < 0.005)); conferir(!fora.length, 'CA-5: navegador atual, ' + onde + ', transparência de hoje' + (fora.length ? ' — mudou: ' + fora.map(k => k + '=' + cores[k]).join(', ') : '')); }
  await c.close(); s.fechar();
}

(async () => {
  const lista = (fs.readFileSync(RAIZ + '/sw.js', 'utf8').match(/addAll\(\[([\s\S]*?)\]\)/) || ['', ''])[1].match(/'[^']+'/g).map(x => x.slice(1, -1));
  const faltam = lista.filter(x => !fs.existsSync(path.join(RAIZ, x)));
  conferir(!faltam.length, 'CA-4: todo arquivo da lista do sw.js existe' + (faltam.length ? ' — faltam: ' + faltam.join(', ') : ''));
  const usa = [...fs.readFileSync(RAIZ + '/index.html', 'utf8').matchAll(/(?:src|href)="([^":]+\.(?:js|css))"/g)].map(m => './' + m[1]);
  const fora = usa.filter(x => !lista.includes(x));
  conferir(usa.length > 5 && !fora.length, 'CA-4: a primeira visita guarda todo .css e .js do início' + (fora.length ? ' — fora: ' + fora.join(', ') : ''));

  const fotos = [...fs.readFileSync(RAIZ + '/estilo.css', 'utf8').matchAll(/url\('([^':]+\.(?:jpg|png))'\)/g)].map(m => './' + m[1]);
  const semFoto = fotos.filter(x => !lista.includes(x));
  conferir(fotos.length > 1 && !semFoto.length, 'CA-4: a primeira visita guarda toda foto do estilo, a do celular também' + (semFoto.length ? ' — fora: ' + semFoto.join(', ') : ''));
  const le = (arq, re) => (fs.readFileSync(path.join(RAIZ, arq), 'utf8').match(re) || [])[1];
  const nova = JSON.parse(fs.readFileSync(RAIZ + '/versoes.json', 'utf8')).versoes[0];
  const versoes = [le('comum.js', /const VERSAO = '([^']+)'/), le('diretrizes-config.js', /versaoApp: '([^']+)'/), JSON.parse(fs.readFileSync(RAIZ + '/recursos-do-app.json', 'utf8')).versao];
  const data = le('comum.js', /const VERSAO_DATA = '([^']+)'/);
  conferir(versoes.every(x => x === nova.versao) && data === nova.data, 'CA-7: a versão e a data são as mesmas em todo lugar (' + versoes.join(', ') + '; rodapé ' + data + ', novidades ' + nova.versao + ' de ' + nova.data + ')');

  const browser = await chromium.launch();
  try {
    const casos = [volta(browser, 'CA-1 (sem internet)', '*'), volta(browser, 'CA-2 (só o estilo falha)', '/estilo.css'), troca(browser, false), troca(browser, true)];
    for (const antigo of [true, false]) for (const l of [390, 1280]) for (const t of ['light', 'dark']) casos.push(barras(browser, antigo, l, t));
    await Promise.all(casos);
  } finally { await browser.close(); }
  console.log(falhas.length ? '\nFALHOU: ' + falhas.length + ' de ' + total : '\nOK: ' + total + ' conferências');
  process.exit(falhas.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
