# Abyssal Tower v1.0.0

RPG roguelike 2D por turnos, no estilo Darkest Dungeon. Desça 100 andares, um combate por andar.

## Publicar no GitHub Pages

1. No repositório, abra **Settings → Pages**.
2. Em **Source**, escolha **Deploy from a branch**.
3. Selecione a branch **main** e a pasta **/ (root)** e salve.

O jogo fica em `https://benedictromanov-crypto.github.io/Renegate-The-Wolrd/`.

Para rodar localmente, use um servidor HTTP (os módulos ES não funcionam via `file://`): `python3 -m http.server`.

## APK Android (offline)

O workflow **Build Android APK** em **Actions** gera um APK de depuração que inclui o jogo e seus assets locais, sem exigir internet durante a partida. Abra a execução concluída e baixe o artefato `abyssal-tower-apk`. No Android, extraia o arquivo e instale `app-debug.apk`; talvez seja necessário permitir a instalação pelo navegador ou pelo app de arquivos.

Para compilar localmente, instale o Android SDK (API 35), Java 17 e Node.js 20; depois rode `npm ci`, `npm run build:android` e `gradle assembleDebug` na raiz do repositório. O APK sai em `app/build/outputs/apk/debug/app-debug.apk`.

## Modo debug

Link de teste: `https://benedictromanov-crypto.github.io/Renegate-The-Wolrd/?debug=1`

Também abre com `Ctrl+Shift+D` ou com 5 toques rápidos no título **ABYSSAL TOWER**. Permite saltar para qualquer andar, invocar inimigos, testar mortes, curar e matar o herói. As ações de debug não alteram o save.

## Controles

- `1` ou `Espaço`: Perfurar
- `Enter`: Descer ao próximo andar

## Pastas

| Caminho | Conteúdo |
|---|---|
| `config/` | Configuração do jogo e manifesto de assets |
| `data/` | Heróis, habilidades, inimigos, biomas e frases |
| `engine/` | Combate, torre, estado, save, áudio, sprites e efeitos |
| `ui/` | Telas |
| `css/` | Tema e estilos |
| `assets/hero/`, `assets/enemies/`, `assets/skills/`, `assets/vfx/` | Sprites e efeitos |
| `assets/biomes/`, `assets/deaths/`, `assets/ui/` | Fundos, artes de morte e interface |
| `assets/cutscenes/`, `assets/audio/`, `assets/skilltree/` | Reservadas para a v2 |

## Inimigos

- **Andares -1 a -9 (exclusivos):** Gárgula do Pilar Vivo, Turiferário das Ruínas e Tecelã de Mortalhas.
- **Andares -10 a -100:** Slime Ácido, Morto-vivo, Esqueleto, Espectro e Armadura Viva.

## Guia para a v2

- **Novo herói:** adicione em `data/heroes.js`, com as habilidades em `data/skills.js` e os sprites no manifesto. A tela de seleção e `main.js` (debug) ainda apontam para o Guerreiro Bastardo.
- **Novo inimigo:** assets no manifesto, skill em `data/skills.js`, frases em `data/quotes.js`, entrada em `data/enemies.js` e peso em `data/biomes.js`.
- **Mecânicas:** `config/gameConfig.js` reserva as flags de Death's Door e luz. `CombatEngine.applyStatusEffects` e `processTurnStartDoTs` são os ganchos de efeitos.
- **Conteúdo:** cutscenes, áudio gravado e árvore de habilidades vão nas pastas reservadas.
- **Pendência conhecida:** a tela de morte sorteia frases genéricas; as frases por inimigo aparecem apenas no Códice.
