# Ficha: o site não abre mais "tudo branco"

Situação: **construída em 01/01/2027** com a autorização do dono ("Sim", 01/01/2027) · app 2.12.1 · publicar espera o "pode" dele

## O problema
O dono viu no tablet da filha: "tudo branco, sem formatação, sem imagem de fundo, sem nada". No celular dele funciona.

- **Causa 1 (reproduzida):** o `sw.js` guarda a página já na primeira visita, mas não guarda a aparência (`estilo.css`) nem os programas
  da lista. Quem abriu uma vez só e volta com a internet falhando recebe a página sem formatação. A partir da segunda visita boa, tudo
  fica guardado e o defeito some.
- **Causa 2 (defeito à parte):** navegador antigo, sem `color-mix`, mostra as barras transparentes, e a lista passa por trás do texto.

Não está provado que foi a causa 1 que aconteceu no tablet; é a única que dá exatamente aquela tela.

## O que muda
1. `sw.js`: a lista da primeira visita ganha `estilo.css`, `idioma.js`, `acordes.js`, `comum.js`, `aviso.js`, `biblioteca.js`,
   `indice.json`, `capa.jpg`, `fundo.jpg` e `fundo-celular.jpg` (cerca de 406 KB, uma vez só). `VERSAO` sobe para `v18`.
2. `estilo.css`: um bloco no fim, `@supports not (background: color-mix(...))`, com cor cheia nas barras.
   Uma cor de reserva antes de cada `color-mix` **não serve**: como a linha usa `var()`, o navegador antigo aceita a linha na leitura e
   só descobre o erro depois, quando a reserva já foi descartada.
3. `sw.js`: se um arquivo da lista falhar, a versão nova não entra e a anterior continua. Antes, o erro era engolido e a gaveta anterior era
   apagada com a nova vazia (achado da revisão independente, 01/01/2027; já era assim na 2.12.0).
4. Versão 2.12.1 em `comum.js` (número e data), `diretrizes-config.js`, `recursos-do-app.json` e `versoes.json`.

## Critérios de aceite (`teste/aparencia.js`)
- **CA-1** Dado que a pessoa abriu o site uma vez, quando volta sem internet, então vê a aparência, a lista de músicas, a foto de fundo e a imagem do quadro do topo.
- **CA-2** Dado que abriu uma vez, quando volta e só o `estilo.css` falha, então a aparência e as imagens continuam.
- **CA-3** Dado um navegador sem `color-mix`, quando abre no celular ou no computador, claro ou escuro, então as barras têm cor cheia.
- **CA-4** Todo arquivo da lista do `sw.js` existe (se um faltar, o navegador não guarda nenhum), e todo `.css` e `.js` do
  `index.html` está nela.
  Toda foto usada no `estilo.css`, a do celular também, está na lista.
- **CA-5** Num navegador atual, as barras continuam com a transparência de hoje, no valor exato.
- **CA-6** Dado que o aparelho já tem o site guardado, quando a versão nova chega e um arquivo falha no meio, então o que estava guardado
  continua valendo, e a versão nova entra inteira na próxima visita boa.
- **CA-7** A versão e a data são as mesmas no rodapé, nas configurações, nos recursos e nas novidades.

**Não pode:** apagar o que está guardado antes de a versão nova estar completa; mudar o visual em navegador atual; mexer nas cópias dos masters.

## Desempenho
A primeira visita baixa de novo, em segundo plano, o que já baixou para mostrar a tela; quase tudo sai da memória do navegador.

## Fora desta versão
Abrir uma cifra sem internet na segunda visita; atualizar as cópias dos masters; aviso do AssistONE e anúncio na primeira visita.
