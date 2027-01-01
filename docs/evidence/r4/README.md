# R4 The Full Stop: evidência

Medições de 1 jan. 2027 em Chromium headless **sem GPU** (SwiftShader). Servem para comparar
versões na mesma máquina; não substituem teste em aparelho real.

| Lighthouse (desempenho / acessibilidade / boas práticas / SEO) | Antes | R4 |
|---|---|---|
| Mobile | 94 / 100 / 100 / 100 (1 execução) | 99 a 100 / 100 / 100 / 100 (3 execuções) |
| Desktop | não medido | 100 / 100 / 100 / 100 (3 execuções) |
| Bloqueio total, mobile | 273 ms, acima do limite de 200 | 50 a 90 ms |
| LCP, mobile | 1,6 s | 1,7 s |

| Scroll contínuo de 5 s, sem Spotify | Antes | R4 |
|---|---|---|
| Desktop 1440 × 1000 | 37 fps | 55 fps |
| Mobile 390 × 844 | 59 fps | 55 fps |

`pnpm verify:browser` passa em dez perfis: desktop, zoom de 200%, tablet, telefone de 390 e de
320 px, telefone deitado, sem WebGL, assets indisponíveis, script indisponível e sem JavaScript.
O player do Spotify foi aberto e tocou uma prévia sem login.

**Não verificado:** Safari, Firefox, aparelhos físicos e leitor de tela.

![Abertura, retrato com calor, Clouds e Caipora em 1440 × 900](desktop.webp)
