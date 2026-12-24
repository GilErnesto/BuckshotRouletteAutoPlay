# BuckshotRouletteAutoPlay

Bot que joga Buckshot Roulette sozinho: entra pela casa de banho, assina o termo, ganha o primeiro set e continua no dobro ou nada. Só usa o que um jogador vê no ecrã.

Projeto de fãs, sem ligação a Mike Klubnika nem à Critical Reflex. Este repositório não tem ficheiros do jogo. Precisas de o ter comprado.

## Antes de usar

- O Steam Subscriber Agreement restringe bots e automação. Usar isto pode pôr a tua conta em risco.
- As conquistas Steam continuam ligadas: o bot desbloqueia-as na tua conta.
- O envio para a leaderboard está bloqueado.
- Só para um jogador. Não testado no multiplayer.

## Requisitos

- Buckshot Roulette na Steam
- [Node.js](https://nodejs.org) (testado com a versão 26)

| Sistema | Estado |
|---|---|
| Linux (Steam com Proton) | testado |
| Windows | não testado |
| macOS (CrossOver ou Whisky) | não testado; o jogo não tem versão para Mac |

## Instalar

O instalador cria um `override.cfg` na pasta do jogo e copia os teus saves para `backup/`. O `.exe` fica intacto.

Linux:

```sh
./scripts/linux/install.sh
```

Windows (PowerShell):

```powershell
powershell -ExecutionPolicy Bypass -File scripts\windows\install.ps1
```

macOS:

```sh
./scripts/macos/install.sh
```

Se o instalador não encontrar o jogo, define `GAME_DIR` com o caminho da pasta `Buckshot Roulette_windows`. Se mudares o repositório de sítio, corre o instalador outra vez.

## Jogar

```sh
npm start
```

Depois abre o jogo e carrega em Start. O nome que o bot assina está em `NAME`, no topo de `mod/bot.gd`.

| Tecla | Faz |
|---|---|
| F5 | esconde ou mostra o painel |
| F6 / F7 | baixa ou sobe a velocidade |
| F8 | pausa |
| F9 / F10 | baixa ou sobe o limite de dinheiro |

O painel mostra a próxima jogada, a probabilidade de ganhar e o que o bot fará a seguir. Quando o bot chega ao limite, recusa o dobro, levanta o dinheiro e pára. O limite só se aplica no fim de um set, por isso o valor levantado pode passar dele.

Os troféus de dinheiro só saem quando o bot levanta: para os de 140K e 1000K, define o limite em 1M.

Para remover, corre o `uninstall` do teu sistema, na mesma pasta do instalador.

## Quão bom é

Medido no simulador (`lab/`), não no jogo real: cerca de 92% de vitórias por partida e cerca de 23% de tentativas a chegar a 1M no dobro ou nada.

## Pastas

| Pasta | Conteúdo |
|---|---|
| `mod/` | scripts Godot que correm dentro do jogo |
| `solver/` | servidor local que escolhe as jogadas |
| `scripts/` | instalar e remover, por sistema |
| `lab/` | simulador e treino |
| `test/` | testes (`npm test`) |

`npm run bench` mede o solver no simulador e `npm run train` continua o treino. Os dois usam quase todo o processador.

## Licença

[MIT](LICENSE)
