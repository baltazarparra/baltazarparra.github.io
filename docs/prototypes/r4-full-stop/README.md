# R4: The Full Stop

Protótipo navegável da nova direção de arte. Isolado: nada em `src/` ou `public/` foi alterado.

## Ideia-mãe

Todo título do site já terminava em ponto final. O Smile passa a ser esse ponto.
A palavra alarga, empurra o Smile e ele rola até o lugar. Nas seções ele vira o
ponto laranja dos títulos. No fim, o ponto de "Still here." cresce e toma a página.
O laranja fica reservado ao ponto, às ações, ao calor do retrato e ao final.

## Decisões confirmadas pelo Baltz

- Evoluir o DNA: grafite, laranja térmico e Smile continuam.
- "AI Native Technology Leader" em destaque, "10+ years in JavaScript, Node, React, Next.js" como apoio.
- Thoughtworks continua no hero, com link.
- Smile mantido, sem cobrir conteúdo.

## Auditoria: site atual e R4

Notas são julgamento interno de direção de arte, não pontuação do Awwwards.

| Aspecto | Atual | Alvo R4 | O que muda |
|---|---|---|---|
| Tipografia | 7 | 9 | Archivo variável, um eixo de largura que também é motion; rótulos em caixa alta removidos |
| Composição | 6,5 | 9 | Cada seção tem estrutura própria; acaba a repetição título à esquerda, lista à direita |
| Cor | 7 | 9 | Laranja racionado até o final, sem blocos concorrentes |
| Motion | 7 | 9 | Um único vocabulário: largura empurra, ponto cai, ponto rola |
| 3D e material | 6 | 8,5 | Luz de estúdio e esmalte; antes o Smile se perdia no fundo |
| Imagem | 5,5 | 8 | Guia real rolando, sprites reais do jogo, retrato que reage ao calor |
| Usabilidade | 5,5 | 8,5 | Smile deixa de cobrir links; navegação volta ao rolar para cima |
| Mobile | 6,5 | 8,5 | Composição própria: o Smile se equilibra sobre a palavra |
| Conteúdo | 6 | 7 | Limite real: depende de trabalho novo, ver abaixo |

## Mudanças em relação a decisões anteriores

- O header segue fora da abertura, mas uma barra aparece ao rolar para cima (R3 removia por completo).
- Selected work vem antes de Writing; Clouds vem antes de Elsewhere.
- O retrato passa do teto de 400 px definido no R3.
- Três contextos WebGL pequenos no protótipo; em produção devem voltar ao renderer único.
- O player do Spotify vira link no protótipo.

## Pendências de conteúdo

- Crypto Transfer e Subtitle Scraping não sustentam o novo cargo.
- Retrato original com pelo menos 1600 px de lado.
- O Smile lembra o smiley do Nirvana: risco de marca em aberto.
- `prefers-reduced-motion` não tem ramo próprio, conforme `AGENTS.md`. Vale rever antes de submeter.

## Rodar

```sh
python3 -m http.server 4200 -d docs/prototypes/r4-full-stop
```
