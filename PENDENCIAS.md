# CifrasONE — pendências (lista oficial e viva)

Lista do que ainda falta neste repositório. Item novo entra no fim, com o próximo número (números não mudam nem são
reaproveitados). Criada em 08/Dez/2026, na rodada única de varredura do código (decisão do dono, 08/Dez/2026, registrada em
`rootify-one/docs/PENDENCIAS-DO-DONO.md`, D25). A varredura só anota diferenças em relação à diretriz geral
(`rootify-one/diretrizes/DIRETRIZES-GERAIS.md`, "Definição de pronto", ponto 7); nada foi consertado.

**Situações:** 🟡 aberta · 🔵 em andamento · ⏸ aguardando decisão do dono · ✅ feita (com a versão)

| # | Pendência | Origem | Situação |
|---|---|---|---|
| 1 | Cópias dos masters do `rootify-one` desatualizadas: `diretrizes.js` 1.11.0 (master 1.15.0), `assistone.js` 1.0.0 (1.3.0), `janela.js` 1.0.1 (1.0.2), `cofre.js` 1.4.0 (1.6.1) e `recursos.js` sem versão (1.1.0). Atualizar copiando sem alterar e conferindo com `cmp`. | Varredura única do código (conversa de diretrizes, `rootify-one`, decisão do dono de 08/Dez/2026) | 🟡 aberta |
| 2 | Sem `arquitetura.json` (manifesto do ArchONE): quando ele for criado, os endereços de fora listados abaixo entram nele e as diferenças são conferidas de novo. Endereços de fora chamados pelo app (fora os do módulo comum): `api.github.com` (importador, leitura pública, sem token), `formspree.io` (`aviso.js`) e `open.spotify.com` (`comum.js`). | Varredura única do código (conversa de diretrizes, `rootify-one`, decisão do dono de 08/Dez/2026) | 🟡 aberta |
| 3 | Arquivos de outro app dentro deste repositório: `anuncios-MODELO-OmniLifeONE.json` e `BENCHMARK-ONBOARDING-OmniLifeONE.html`. Decidir se saem (parecem sobras de cópia). | Varredura única do código (conversa de diretrizes, `rootify-one`, decisão do dono de 08/Dez/2026) | 🟡 aberta |
| 4 | Sem cabeçalho de segurança `Content-Security-Policy` no `index.html`. | Varredura única do código (conversa de diretrizes, `rootify-one`, decisão do dono de 08/Dez/2026) | 🟡 aberta |
| 5 | Chaves do `localStorage` todas com prefixo `cifras:` — sem colisão com os outros apps. O padrão de chave encontrado em `tesseract-core-lstm.wasm.js` (`AIzaAAAAAAAA…`) é parte do binário do OCR, não é chave: nenhum segredo no repositório. | Varredura única do código (conversa de diretrizes, `rootify-one`, decisão do dono de 08/Dez/2026) | 🟡 aberta |
