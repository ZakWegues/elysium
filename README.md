# ELYSIUM

Assistente pessoal para Windows, com a Ely: voz, chat, painel do dia e controle do PC. Vive na bandeja do sistema e conversa com o app do celular (ELYSIUM-M) pela rede de casa ou pela ponte do Cloudflare.

> Este README cobre rodar, gerar, publicar e resolver problemas. O estado completo do projeto,
> fase por fase, está no `ULTRA_HANDOFF.md`. Para relatar uma falha de segurança, veja o
> [`SECURITY.md`](SECURITY.md).

## O que tem

- **Ely por voz e por texto** — fala em português, abre programas, controla mídia e volume, pesquisa, lembra, monta planos e mexe nos apps da tela. Responde com voz neural.
- **Painel** — Início (cards personalizáveis), Chat, Hoje (tarefas, hábitos, planos, lembretes), Ajustes, Central de controle (o estado do PC) e Rotinas.
- **Celular** — o app ELYSIUM-M pareia por QR, com token por aparelho, https com certificado fixado e confirmação por biometria para o que é destrutivo. O Hoje do celular funciona sem internet e sincroniza quando o PC volta.
- **Atualização** — a versão nova baixa sozinha e instala assim que termina de baixar (espera o jogo acabar e a Ely ficar livre). Para desligar: Ajustes → Sistema.

## Pré-requisitos

- Windows 10/11 64-bit
- [Node.js 20+](https://nodejs.org)
- Uma chave de IA (Groq, Gemini ou OpenRouter), colada em Ajustes → Cérebro. Fica só no PC, nunca no código.

## Comandos

```bash
npm install
npm run dev      # build + electron
npm run check    # tsc + vitest (antes de todo commit)
npm run dist     # instalador em release/ELYSIUM-Setup-<versão>.exe
npm run release -- --notas-arquivo notas.md   # publica no GitHub (notas com "## Novidades" e "## Para testar")
```

O `release` só publica com o CI verde no commit atual. O contrato RPC com o celular sai de
`ATUALIZAR_CONTRATO=1 npx vitest run tests/contrato.test.ts` e é copiado para
`elysium-m/contracts/rpc-methods.json`.

## Atalhos

| Atalho | O que faz |
|---|---|
| `Ctrl + Shift + J` | Fala com a Ely de qualquer lugar |
| `Ctrl + Espaço` | Ely flutuante na tela (segurar fala, tocar escreve) |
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
