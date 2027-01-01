# ELYSIUM

[Português](README.md) · English

ELYSIUM is a personal Windows assistant, built in Portuguese. It supports voice and text conversations, daily planning, study and workout tools, and computer controls. The Android companion app is [ELYSIUM-M](https://github.com/ZakWegues/elysium-m).

![ELYSIUM dashboard in dark theme with the next reminder and the weather](docs/inicio-escuro.png)

![ELYSIUM Games tab with the last played game and the library](docs/jogos.png)

<details>
<summary>Light theme</summary>

![ELYSIUM dashboard in light theme with the next reminder](docs/inicio-claro.png)

</details>

## Features

- Voice and text conversations, web search, and saved memories.
- Desktop actions such as opening apps and websites, managing windows and volume, controlling music, and typing into applications.
- Lume, an on-screen helper that completes tasks with a visible cursor. It reads the window, clicks and types step by step, and asks before actions that cannot be undone. It recognizes the app you are in, learns the paths that worked (kept only on your PC, and you can delete them), and can tell you when something happens on screen. It can run on a local model through Ollama.
- A home screen that can show the next event, workout, review cards, weather, and music.
- Tasks, habits, reminders, and plans.
- A games page with installed games, play time, deals, free games, and matches with Lume.
- Study cards, questions, workout plans, rest timers, and history.
- QR pairing with ELYSIUM-M for PC control and shared features.

## Why it exists

Most assistants that can operate a computer are built in English, depend on one company's cloud and are closed source. ELYSIUM takes another path:

- **Portuguese first**, from speech to commands.
- **Your computer is the center.** There is no ELYSIUM server and no account. You bring your own AI keys, and part of the work can run on a local model.
- **Safety you can inspect.** The rules for asking your confirmation live outside the model, in open and tested code, including tests against pages that try to trick Lume.

## Install

1. Download the latest `ELYSIUM-Setup` installer from [GitHub Releases](https://github.com/ZakWegues/elysium/releases/latest). Windows 10 or 11, 64-bit, is required.
2. Add your own AI provider key in **Settings → Brain**. The app supports Groq, Google AI Studio, or OpenRouter.
3. To use the phone companion, install [ELYSIUM-M](https://github.com/ZakWegues/elysium-m/releases/latest) and scan the QR code in **Settings → Phone**.

The installer does not have a Microsoft-recognized publisher certificate, so Windows may show a protection warning. Download it only from the official release page linked above.

## Notes

- An AI provider key is required for AI conversations. Each provider has its own limits and pricing.
- This is a personal project. The app is currently in Portuguese and is designed for one person per computer.
- Spotify and Google account connections are optional and depend on each provider's limits for small apps.
- See [PRIVACY.md](PRIVACY.md) for information about data handled by external services and [SECURITY.en.md](SECURITY.en.md) to report a vulnerability privately.

## Develop

Development requires [Node.js 24](https://nodejs.org) and Windows 10 or 11.

```bash
npm ci
npm run dev      # build and open, with its own data folder
npm run check    # TypeScript checks and Vitest
npm run dist     # build a Windows installer under release/
```

See the [architecture](docs/ARCHITECTURE.md) and the [roadmap](docs/ROADMAP.md). The [development](docs/DEVELOPMENT.md) and [testing](docs/TESTING.md) guides are in Portuguese. Release publishing is maintainer-only; contributors should not run the release script.

## Contribute

Read [CONTRIBUTING.en.md](CONTRIBUTING.en.md) before opening a pull request. Use the [issue forms](https://github.com/ZakWegues/elysium/issues/new/choose) for bugs or feature proposals. For security reports, follow [SECURITY.en.md](SECURITY.en.md) and do not open a public issue.

## License

ELYSIUM is distributed under the [MIT License](LICENSE). Third-party notices are listed in [LICENCAS-DE-TERCEIROS.md](LICENCAS-DE-TERCEIROS.md).
