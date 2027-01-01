# ELYSIUM

Português · [English](README.en.md)

> **In English:** ELYSIUM is an open-source, Portuguese-first personal assistant for Windows, with an [Android companion](https://github.com/ZakWegues/elysium-m). No ELYSIUM server, no account: it runs on your PC with your own AI keys or a local model. [Read more](README.en.md) · [Architecture](docs/ARCHITECTURE.md) · [Contributing](CONTRIBUTING.en.md)

Assistente pessoal para Windows, em português. A Ely conversa por voz e texto, organiza o dia, ajuda no estudo e no treino, e mexe no computador quando você pede. Funciona junto com o [ELYSIUM-M](https://github.com/ZakWegues/elysium-m), o app para Android.

![Início do ELYSIUM no tema escuro, com o próximo lembrete e o tempo](docs/inicio-escuro.png)

![Aba Jogos do ELYSIUM, com o último jogado e a lista](docs/jogos.png)

<details>
<summary>Ver no tema claro</summary>

![Início do ELYSIUM no tema claro, com o próximo lembrete](docs/inicio-claro.png)

</details>

## O que faz

- **Conversa**: por voz ou texto, com voz natural. Pesquisa na internet, lembra do que você conta e responde no seu ritmo.
- **Mexe no PC**: abre programas e pesquisas, controla música, volume e janelas, escreve nos aplicativos.
- **Lume**: faz tarefas na tela por você, com o cursor à vista. Olha a janela, clica e escreve, passo a passo, e pergunta antes do que não tem volta. Reconhece em que aplicativo você está, aprende os caminhos que deram certo (guardados só no seu PC, e você pode apagar) e avisa quando algo acontece na tela. Pode usar uma IA local pelo Ollama.
- **Início que muda com o dia**: o próximo compromisso, o treino da vez, os cartões para rever, o clima e a música.
- **Hoje**: tarefas, hábitos, lembretes e planos num lugar só.
- **Jogos**: seus jogos instalados, tempo jogado, promoções, jogos grátis e partidas com o Lume.
- **Estudo e Academia**: cartões de revisão, questões, ficha de treino, cronômetro de descanso e histórico.
- **Celular**: pareamento por QR, controle do PC e boa parte do app funcionando sem internet.

## Por que existe

Quase todo assistente que mexe no computador nasce em inglês, depende da nuvem de uma empresa e tem o código fechado. O ELYSIUM vai por outro caminho:

- **Pensado em português**, da voz aos comandos.
- **Seu computador é o centro.** Não há servidor do ELYSIUM nem conta. As chaves de IA são suas, e parte do trabalho pode ficar num modelo local.
- **Cuidado que dá para conferir.** As regras de quando pedir a sua confirmação ficam fora do modelo, em código aberto e testado, inclusive contra páginas que tentam enganar o Lume.

## Instalar

1. Baixe o `ELYSIUM-Setup` da [última versão](https://github.com/ZakWegues/elysium/releases/latest) e abra. Precisa de Windows 10 ou 11 de 64 bits.
2. Crie uma chave de IA no [Groq](https://console.groq.com/keys), no [Google AI Studio](https://aistudio.google.com/apikey) ou no [OpenRouter](https://openrouter.ai/keys) e cole em **Ajustes → Cérebro**.
3. Para usar o celular, instale o [ELYSIUM-M](https://github.com/ZakWegues/elysium-m/releases/latest) e leia o QR em **Ajustes → Celular**.

O instalador não tem certificado reconhecido pela Microsoft, então o Windows pode mostrar o aviso "O Windows protegeu o computador". Baixe só desta página.

As versões novas chegam sozinhas. Para desligar: **Ajustes → Sistema**.

## Bom saber

- Sem uma chave de IA sua, a Ely não conversa. Cada serviço tem os próprios limites e preços.
- É um projeto pessoal, só em português, feito para uma pessoa por computador.
- Spotify e contas do Google são opcionais e dependem dos limites que cada empresa dá a aplicativos pequenos.
- O que sai do computador está explicado em [PRIVACY.md](PRIVACY.md).

## Desenvolver

Precisa do [Node.js 24](https://nodejs.org).

```bash
npm ci
npm run dev      # compila e abre, com pasta de dados própria
npm run check    # tsc + vitest (antes de todo commit)
npm run dist     # instalador em release/ELYSIUM-Setup-<versão>.exe
```

O passo a passo para gerar e sincronizar o contrato RPC com o celular está em [CONTRATO_RPC.md](CONTRATO_RPC.md).

Mais detalhes: [arquitetura](docs/ARCHITECTURE.md), [desenvolvimento](docs/DEVELOPMENT.md), [testes](docs/TESTING.md) e [rumo do projeto](docs/ROADMAP.md).

## Atalhos

| Atalho | O que faz |
|---|---|
| `Ctrl + Shift + J` | Fala com a Ely de qualquer lugar |
| `Ctrl + Shift + Page Down` | Lume por cima da tela (tocar abre ouvindo, segurar fala enquanto segura) |
| `Ctrl + Shift + E` | A Ely sobre o texto selecionado |
| `Ctrl + K` | Paleta: abrir, rodar, lembrar ou perguntar |

Os atalhos mudam em Ajustes → Atalho e conta.

## Problemas comuns

### Microfone não detectado
- **Configurações do Windows → Privacidade → Microfone**: o app precisa de permissão.
- Confira se o microfone é o dispositivo padrão e reabra o ELYSIUM pela bandeja.

### Atalho não funciona com outro app em foco
- Jogos com anti-cheat podem bloquear atalhos globais; troque o atalho em Ajustes.

### Sem voz na resposta
- A Ely só fala com a voz neural (precisa de internet). Se ela falhar, a resposta vem só em texto.

### O celular não acha o PC
- PC e celular na mesma rede, ou a ponte configurada em Ajustes → Celular.
- Pareie de novo pelo QR em Ajustes → Celular.

### Não aparece na bandeja
- Procure na área de ícones ocultos (seta `^` da barra de tarefas).

## Contribuir e relatar problemas

- Leia o [guia de contribuição](CONTRIBUTING.md) antes de enviar um pull request.
- Problema ou ideia: abra uma [issue](https://github.com/ZakWegues/elysium/issues/new/choose).
- Falha de segurança: siga o [SECURITY.md](SECURITY.md), sem abrir issue pública.

## Licença

[MIT](LICENSE). Os componentes de terceiros estão em [LICENCAS-DE-TERCEIROS.md](LICENCAS-DE-TERCEIROS.md).
