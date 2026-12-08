# Rabisco Avariado

Jogo de desenhar e adivinhar em cadeia (tipo "Telefone Avariado"), em português de Portugal. PWA em JavaScript simples (Vite), sem servidor na Fase A.

## Estado

- **Fase A (feita):** modo "um telemóvel passado à volta da mesa". Funciona offline depois da primeira visita, guarda o jogo no telemóvel e retoma depois de recarregar.
- **Fase B (próxima):** salas online com código e link (Supabase). O motor do jogo (`src/engine.js`) já é partilhado pelos dois modos.

## Correr e testar

```bash
npm install
npm run dev      # servidor local (abre no telemóvel pelo IP da rede)
npm test         # testes do motor: 2 a 12 jogadores, cartões, pontuação
npm run build    # gera dist/
```

## Publicar no GitHub Pages

1. Cria um repositório e envia este projeto para o ramo `main`.
2. Em *Settings → Pages*, escolhe *Source: GitHub Actions*.
3. O workflow `.github/workflows/deploy.yml` corre os testes, faz a build e publica. A `base` é relativa (`./`), por isso funciona em `utilizador.github.io/nome-do-repo/`.

## Estrutura

| Ficheiro | Para quê |
|---|---|
| `src/engine.js` | Regras: quem recebe que livro em cada passo, cartões de palavras, comparação de palpites, pontos |
| `src/words.js` | Lista de palavras original (PT-PT) e categorias bónus |
| `src/draw.js` | Canvas de desenho, traços normalizados, borracha, reprodução animada |
| `src/game.js` | Transições do jogo à mesa |
| `src/screens/*` | Ecrãs |
| `src/share.js` | Exportar um livro como imagem |
| `public/sw.js`, `public/manifest.webmanifest` | PWA |

## Regras implementadas

- Cada jogador tem um livro: palavra secreta, depois desenho e palpite alternados, a acabar sempre num palpite.
- Número ímpar de jogadores: o dono não volta a ver o livro. Número par: o dono desenha primeiro a sua própria palavra.
- Cartão com 4 opções; no máximo 1 bónus: categoria (20 %) ou palavra livre (10 %).
- Prazos absolutos guardados: se o telemóvel bloquear ou a página recarregar, entrega-se o rascunho.
- Pontos: sem pontos, amigável (votos no melhor desenho e no palpite mais divertido) ou competitivo (palpites certos e desenhos que os permitiram).


## Modo online (Supabase)

Já está ligado ao projeto Supabase configurado em `src/config.js` (URL + chave pública).

1. No Supabase: **Authentication → Providers → Anonymous Sign-Ins → ligar** (obrigatório).
2. O SQL está em `supabase/schema.sql` (tabelas `rb_*`, regras RLS e funções). Já foi aplicado ao projeto; para outro projeto, corre o ficheiro no SQL Editor.
3. Salas com mais de 24 h são apagadas sempre que alguém cria uma sala nova.
4. Sincronização: Realtime acorda os clientes; há consulta de 2,5 s / 8 s como reserva (iOS).
5. Na revelação, `reveal_book` = livro × 100 + páginas mostradas.
6. Teste local (sem Supabase): `VITE_SUPABASE_URL=http://localhost:54321 VITE_SUPABASE_KEY=x npx vite build` com um servidor que implemente `/auth/v1/signup` e `/rest/v1/rpc/*`.

Limitações conhecidas: pontuações só "Sem pontos" ou "Competitivo" online; os pontos acumulados entre rondas ficam guardados no telemóvel de cada jogador.
