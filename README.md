# ⚡ AVATARES PORRADA

Protótipo jogável de um fighter 2D com avatares do manvantara. Nasceu das notas em
`~/Pessoal-macbook/empresasEDUARDO/gamesEDUARDO/AvatarPorrada/` (vault Obsidian — **somente leitura**).

## MVP que já roda

- **Tela de seleção de lutador** (padrão SF3): o modo arcade já vem pronto para um jogador (P1 confirma com F); `P` alterna para versus local, em que P2 confirma com K.
- **Modo arcade de 3 fases**: cada vitória leva ao próximo adversário do roster; derrota permite recomendar.
- Arena heptagonal (nota `02-conceito`) com os avatares do roster: **Moisés**, **Krishna** e **Shiva** (sprites gerados por código, sem arte externa).
- Movimento, pulo, soco e chute; voltas de 7 minutos; barras de vida; contador e multiplicador de **combo**.
- **IA de verdade no arcade:** o adversário persegue, mantém distância de golpe, usa chute/especial com recarga e reage ao posicionamento — não é um boneco parado esperando apanhar.
- **Golpe especial por avatar** (H no P1, `;` no P2), cada um nascido de um fato pesquisado e com fonte no dossiê.
- Estrelinhas, shake de câmera e efeitos sonoros sintetizados com WebAudio ("OM/TCHA TCHIM" versionando).
- Nocaute ou decisão por vida/acertos; `R` recomeça.

## Pesquisa dos avatares

Os nomes vêm do vault (`03-personagens.md`, somente leitura). Cada avatar tem um dossiê em `characters/` com poder (siddhi), forças, fraquezas, luz/símbolos, cores, falas citadas, histórias que viram animação e fontes externas. Divergências entre tradições estão marcadas — nada de "mito único" fictício.

| Avatar | Especial | Base do golpe |
|---|---|---|
| Moisés | Fenda do Mar | Êx 14:16 / Q 26:63 |
| Krishna | Kala-Sudarshana | Sudarshana Chakra + Bg. 11.32 |
| Shiva | Kāmadahana | Terceiro olho, Śiva Purāṇa / Kumārasambhava |

- Lógica de combate isolada em `src/combat.js` e decisão da IA em `src/ai.js`, com testes em `test/combat.test.js`.

### Controles

| | Mover | Pular | Soco | Chute |
|---|---|---|---|---|
| **P1** Moisés | A / D | W | F | G |
| **P2** Krishna | ← / → | ↑ | K | L |

Na seleção: P1 usa A/D + F. Aperte `P` para alternar para versus local; nesse modo P2 usa ←/→ + K. Na luta, `F` confirma a próxima fase após uma vitória, `ESC` volta ao menu.

## Backend (sem medo)

O jogo salva progresso no `localStorage` e funciona sem servidor. O guia `docs/BACKEND.md` explica, passo a passo pra quem é UX, como trocar só `src/storage.js` por Supabase quando quiser ranking online.
## Stack escolhida (e por quê)

**TypeScript? Não neste primeiro passo: JavaScript (ES modules) + Phaser 3 + Vite.**

- **Linguagem:** JavaScript moderno (ESM). Zero etapa de compilação de tipos agora = loop mais rápido; a lógica já está em módulos puros e pode migrar pra TS depois sem reescrita.
- **Renderizador:** Phaser 3 (Canvas/WebGL automático). É o caminho mais curto até um fighter jogável: física arcade, input, câmera, partículas e cenas prontas. Sem escrever motor de colisão do zero.
- **Ferramenta:** Vite (dev server com hot reload + build estático). Publica direto em GitHub Pages depois, sem servidor.
- **Áudio:** WebAudio sintetizado — nenhum arquivo de som ou imagem necessário no MVP.
- **craftAnything:** não foi usado como base. É um motor Rust de engenharia reversa (alpha) que estuda um **target jogável**; hoje existem só notas de design, sem jogo pra ele analisar. Serve como referência futura quando houver um fighter real pra estudar.

## Rodar

```bash
npm install
npm run dev      # abre o jogo no navegador
npm test         # testes da lógica de combate
npm run build    # gera dist/ pra publicar
```

## Próximos passos (aos poucos, na ordem)

1. Roster completo a partir de `03-personagens.md` (começar por um por dia, conforme `06-storytelling.md`).
2. `casa`/vantagem de arena e a janela de momentum do RNG (`05-RNG.md`: 85% round 1 / 55% round 2).
3. Modos: Versus local → História → TRINDADES → "Cada um por sí" (72 deuses online).
4. Bíblia dos personagens com agente pesquisador, pastas por avatar, falas e cores.
5. Online (netcode determinístico — a lógica pura em `combat.js` foi separada pensando nisso).
6. Scoring/gamificação (`07-gameficacao-scoring.md`).

## Fontes (somente leitura)

`00-indice.md`, `01-ideia.md`, `02-conceito.md`, `03-personagens.md`, `04-modos-de-jogo.md`, `05-RNG.md`, `06-storytelling.md`, `07-gameficacao-scoring.md`, `AvatarPORRADA.canvas`.
