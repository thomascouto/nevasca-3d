# Nevasca

Jogo de esqui arcade em 3D: uma capivara, uma montanha sem fim e dois perseguidores, a avalanche viva Roncadora e o boneco de neve Granizo. Feito com TypeScript, Three.js e Vite. Todos os modelos e sons são gerados por código.

![Capivara esquiando na Descida Livre, com a Roncadora e o Granizo no retrovisor](docs/screenshots/perseguidores.png)

![Alvos vermelhos marcando onde as bolas de neve do Granizo vão cair](docs/screenshots/bolas-de-neve.png)

## A ideia

Um jogo de navegador no espírito dos jogos casuais de esqui dos anos 90, em 3D e com universo próprio: descer a montanha desviando de obstáculos, disputar provas cronometradas, encaixar manobras e escapar de quem vem atrás. Sem assets externos: tudo é gerado por código.

## Inspiração: SkiFree

A inspiração é o **SkiFree**, de Chris Pirih. A primeira versão, *Ski*, era um jogo em modo texto que Pirih escreveu em Fortran para VAX/VMS quando estudava na University of Puget Sound, a partir do *Skiing* do Atari 2600. Já na Microsoft, Pirih aprendeu a programar para Windows e refez o jogo em C, com o nome *WinSki*. O marketing o rebatizou de SkiFree, e ele saiu em outubro de 1991 no *Microsoft Entertainment Pack 3*.

Ficou famoso pelo Abominável Homem das Neves, que aparece depois dos 2.000 m e devora o esquiador. O código-fonte se perdeu por volta de 1993 e só foi reencontrado em 2005, quando Pirih publicou uma versão de 32 bits em [ski.ihoc.net](https://ski.ihoc.net/).

Quer ver como era o original? Há capturas de tela no [artigo da Wikipedia](https://en.wikipedia.org/wiki/SkiFree).

Nevasca é um projeto independente, sem vínculo com Chris Pirih ou com a Microsoft, e não usa código, arte ou sons do SkiFree. Fontes: [Wikipedia](https://en.wikipedia.org/wiki/SkiFree) e [ski.ihoc.net](https://ski.ihoc.net/).

## Stack

- TypeScript 7
- Three.js 0.188 (WebGL)
- Vite 8
- Vitest 5
- Web Audio API (sons sintetizados) e Web Workers (geração das malhas)

## Como rodar

Requer Node 22.12 ou mais recente.

```sh
npm install
npm run dev
```

Abra o endereço mostrado no terminal (normalmente http://localhost:5173).

| Comando | O que faz |
| --- | --- |
| `npm run dev` | servidor de desenvolvimento |
| `npm test` | testes da lógica do jogo |
| `npm run check` | verificação de tipos |
| `npm run build` | gera a versão final em `dist/` |
| `npm run preview` | serve a versão final |

Se o npm parar com `ERR_INVALID_AUTH`, o problema está no `~/.npmrc` da máquina. Para ignorá-lo só neste projeto: `NPM_CONFIG_USERCONFIG=/dev/null npm run dev`.

## Cenários e modos

- **Descida Livre:** sem fim, com pontos por distância e manobras. Os perseguidores só aparecem aqui.
- **Vale das Bandeiras:** slalom de 17 portas. Cada porta perdida soma 3 s.
- **Garganta do Vento:** percurso técnico de 37 portas. Cada porta perdida soma 4 s.
- **Quintal das Cambalhotas:** rampas e manobras em até 75 s. Cada tombo tira 50 pontos; cada segundo que sobra na chegada vale 10.

As cinco melhores marcas de cada pista ficam salvas no navegador.

## Perseguidores

| | Roncadora | Granizo |
| --- | --- | --- |
| Acorda | a partir de 1.500 m | a partir de 2.500 m |
| Ataque | vem em linha reta e engole | ziguezagueia, atira bolas de neve e agarra quem chega perto |
| Aviso | ronco e espelho | "mirando!" no espelho, bipe e alvos vermelhos na neve |
| Como escapar | turbo até abrir 90 m, ou resistir 42 s | turbo até abrir 88 m, ou desviar por 28 s |

A bolada não derruba, mas tira 40% da velocidade. Dá para desviar para o lado ou pular por cima. A cada nova caçada o Granizo atira uma bola a mais, até três. Os dois podem caçar ao mesmo tempo, mas o Granizo segura os ataques enquanto a Roncadora estiver a menos de 30 m. Escapar de cada um vale 500 pontos.

## Controles

| Ação | Teclado | Mouse |
| --- | --- | --- |
| Virar | ← → ou A D | apontar a direção |
| Apontar ladeira abaixo | ↓ ou S | ponteiro à frente da capivara |
| Frear | ↑ ou W | ponteiro ao lado ou atrás dela |
| Turbo | Shift | botão direito |
| Pular | Espaço | botão esquerdo |
| Giro, no ar | ← → | segurar o esquerdo e levar o ponteiro para os lados |
| Mortal, no ar | ↑ ↓ | segurar o esquerdo e levar o ponteiro para cima ou para baixo |
| Agarrada, no ar | segurar Espaço | segurar o esquerdo |
| Pausa, reinício, som | P ou Esc, R, M | |

Solte o giro antes de pousar: cair torto é tombo. Manobras diferentes no mesmo salto multiplicam os pontos.

## Organização

- `src/core`: simulação pura, sem DOM. Obstáculos, trânsito, perseguidores, percursos e modos são registros de dados.
- `src/platform`: entrada, relógio e recordes.
- `src/render`: cena Three.js, que apenas lê a simulação.
- `src/render/characters/sculptures`: a forma de cada personagem. Web Workers esculpem as malhas durante o carregamento, sem travar a página; por isso esses arquivos não podem usar DOM nem materiais.
- `src/audio` e `src/ui`: som sintetizado e telas.
