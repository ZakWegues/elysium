# Architecture

**Resumo em português.** O ELYSIUM é um aplicativo Electron com quase tudo no processo principal: janelas, serviços, ações no Windows e o servidor que atende o celular. As telas e o celular chamam os mesmos métodos RPC. O Lume (que mexe na tela) e o Hermes (cérebro opcional) são partes separadas. O texto completo está em inglês; os nomes no código estão em português, com um glossário no fim.

This document describes how ELYSIUM works today, checked against the code. For setup, see [DEVELOPMENT.md](DEVELOPMENT.md).

## The big picture

```mermaid
flowchart LR
  subgraph PC["Windows PC"]
    UI["Dashboard and overlays<br/>src/renderer"]
    MAIN["Main process<br/>src/main"]
    CMD["Command pipeline<br/>src/services/command.ts"]
    RPC["RPC methods<br/>src/services/rpc.ts"]
    ACT["Windows actions<br/>src/actions"]
    LUME["Lume, screen automation<br/>src/services/lume"]
    HANDS["maos.exe (C#)<br/>src/lume/maos.cs"]
    HERMES["Hermes, optional agent<br/>child process on 127.0.0.1"]
    WAKE["Wake-up helper<br/>src/despertador"]
  end
  PHONE["ELYSIUM-M (Android)"]
  RELAY["Optional relay<br/>ponte/worker.js"]
  AI["AI providers<br/>Groq, Gemini, OpenRouter, Ollama"]

  UI -- "checked IPC" --> MAIN
  MAIN --> RPC
  MAIN --> CMD
  CMD --> ACT
  CMD --> AI
  CMD --> HERMES
  HERMES -- "MCP" --> CMD
  RPC --> ACT
  RPC --> LUME
  LUME --> AI
  LUME --> HANDS
  PHONE -- "TLS 4201 / signed HTTP 4200" --> RPC
  PHONE -- "end-to-end encrypted" --> RELAY
  RELAY --> RPC
  PHONE -- "4199, app closed" --> WAKE
  WAKE --> MAIN
```

There is no ELYSIUM server. Everything runs on the user's machine and talks directly to the providers the user configured.

## Processes and ports

| Process | Entry point | Role |
|---|---|---|
| Main app | `src/main/entrada.ts` → `src/main/main.ts` | Tray, windows, shortcuts, services, local server |
| Renderers | `src/renderer/*.html`, `src/renderer/dashboard` | Dashboard, voice sphere, Lume overlay. Sandboxed, no Node access |
| Lume hands | `src/lume/maos.cs` → `dist/lume/maos.exe` | Reads windows through UI Automation, moves the mouse, types |
| Wake-up helper | same executable with `--despertador` | Lets the phone open the app while it is closed |
| Hermes (optional) | `src/services/hermes/processo.ts` | An external agent the user may have installed, started on a random local port |

| Port | Use |
|---|---|
| 4200 | HTTP for the phone, on private networks only. 4300 under `npm run dev` |
| 4201 | The same server over TLS, with the certificate pinned during pairing |
| 4199 | Wake-up helper |

## The path of a request

A sentence, spoken or typed, on the PC or on the phone, goes through `processCommand` in `src/services/command.ts`:

1. **Fast route** (`fastRoute.ts`). Plain orders such as "pause" or "volume 30" are matched without calling a model.
2. **Brain** (`brain.ts`, `cerebroHibrido.ts`, `cadeia.ts`). Otherwise a model answers or picks actions. `cadeia.ts` holds the provider chain: when one is out of quota or fails, the next takes over.
3. **Tools** (`agente.ts`, `ferramentas.ts`). The model may call tools: search, tasks, calendar, memory, PC control.
4. **Policy** (`politicaFerramentas.ts`, `confirmacao.ts`). Before a tool with side effects runs, code outside the model decides whether to ask the user.
5. **Actions** (`src/actions`). Each action checks its input. Values reach PowerShell as environment variables, never as part of the script (`src/actions/ps.ts`).
6. **Answer** as text and, when requested, speech.

Buttons do not go through a model. They call **RPC methods** (`src/services/rpc.ts`), which are validated and deterministic. The dashboard reaches them through `src/main/rpcBridge.ts`; the phone through `src/services/server.ts`. The list, including which methods are destructive, is in [`contracts/rpc-methods.json`](../contracts/rpc-methods.json).

## Lume, the on-screen helper

Lume receives a request ("open the calculator and add 12 and 30") and works on the screen with a visible cursor. Its conversation is kept apart from the main chat.

- `tarefa.ts` runs the loop: look, think, act, check what changed.
- `cerebro.ts` talks to the model, local through Ollama or a cloud provider.
- `regras.ts` holds pure rules for what needs the user's approval. A button that deletes or pays, when the request never mentioned it, is refused.
- `rapido.ts` resolves simple requests without a model.
- `maos.ts` drives the C# program. Stopping a task that is stuck kills that process.
- `src/main/lume.ts` and `lumeCamada.ts` own the overlay.

`scripts/provas-lume.cjs` measures it against simulated pages, including pages that try to trick it.

## Optional parts

- **Hermes** (`src/services/hermes`): a third-party agent the user can install. It gets the app's tools through MCP at `/mcp/<token>`, and a hook asks ELYSIUM before dangerous commands run.
- **Relay** (`ponte/worker.js`): a Cloudflare Worker each user deploys to their own account, for use away from home. PC and phone encrypt end to end; the relay forwards bytes and holds no key.
- **Local speech recognition** (`parakeet.ts`): runs offline through sherpa-onnx.

## Smart screens

`ui-render` is a separate React package that draws screens written by the model, inside a sandboxed frame. It has its own `package.json`. Its built `dist` is committed because the desktop and the phone both ship it; CI fails when `dist` does not match the source.

## The two apps

The desktop is the source of the RPC contract, the in-app manual and `ui-render`. The phone is the source of some shared rules (workouts, study, home screen). Scripts copy these files and tests fail when a copy is stale:

| From | To | Script |
|---|---|---|
| `src/services/rpc.ts` | `contracts/rpc-methods.json` in both repositories | see [CONTRATO_RPC.md](../CONTRATO_RPC.md) |
| ELYSIUM-M `src/lib` | `gerado` folders on the desktop | `scripts/copiar-do-celular.mjs` |
| `ui-render/dist` | ELYSIUM-M | `scripts/copiar-ui.mjs`, in ELYSIUM-M |
| `src/services/manualDoApp.ts` | ELYSIUM-M | `scripts/copiar-manual.mjs`, in ELYSIUM-M |

## Data

User data lives in `%APPDATA%\elysium` as JSON files written by `electron-store`. API keys are encrypted with Windows DPAPI when available. `npm run dev` uses `%APPDATA%\elysium-dev`. What leaves the computer is listed in [PRIVACY.md](../PRIVACY.md).

## Where security is enforced

| Boundary | Code | Tests |
|---|---|---|
| Every IPC call must come from the app's own pages | `src/main/ipcSeguro.ts` | `tests/blindagem.test.ts` |
| Private networks only, `Host` check, attempt limit | `src/services/server.ts` | `tests/redeSegura.test.ts`, `tests/seguranca.test.ts` |
| Signed phone requests, one token per device | `src/services/assinatura.ts`, `aparelhosTokens.ts` | `tests/assinatura.test.ts`, `tests/aparelhos.test.ts` |
| Outside text is data, not orders | `src/services/politicaFerramentas.ts` | `tests/politica.test.ts`, `tests/ferramentasDeFora.test.ts` |
| Lume approval rules | `src/services/lume/regras.ts` | `tests/lumeProvas.test.ts` |
| Signed updates | `src/services/atualizacao.ts` | `tests/atualizacao.test.ts` |

[SECURITY.md](../SECURITY.md) lists the known limits.

## Known weak points

- `main.ts`, `rpc.ts`, `ferramentas.ts` and `server.ts` are too large, between 1,300 and 2,500 lines each.
- `src/services` still imports configuration from `src/main`, which creates import cycles.
- Dashboard scripts are plain JavaScript without type checking.

The [roadmap](ROADMAP.md) covers them.

## Glossary

| In the code | Meaning |
|---|---|
| Ely | the assistant |
| `maos` | hands: the program that clicks and types |
| `cerebro` | brain: model selection and prompts |
| `ponte` | bridge or relay |
| `despertador` | wake-up helper |
| `aparelhos` | paired devices |
| `trava` | lock or guard |
| `cota` | provider quota |
| `telas` | smart screens |
| `provas` | Lume's evaluation tasks |
