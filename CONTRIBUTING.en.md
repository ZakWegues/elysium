# Contributing to ELYSIUM

[Português](CONTRIBUTING.md) · English

Thank you for considering a contribution. ELYSIUM is maintained by one person, so opening a pull request does not guarantee that it will be merged.

**Language.** The interface, code names and comments are in Portuguese. Issues and pull requests are welcome in English or Portuguese. The [architecture guide](docs/ARCHITECTURE.md) is in English and has a glossary.

## Set up

You need Windows 10 or 11 (64-bit), [Node.js 24](https://nodejs.org) and Git. The build also uses the .NET Framework 4 compiler that ships with Windows.

```powershell
git clone https://github.com/ZakWegues/elysium.git
cd elysium
npm ci
npm run check
npm run dev
```

- `npm run check` runs the type checker and all tests. It takes a few minutes and needs no API key.
- `npm run dev` opens the app with its own data folder (`%APPDATA%\elysium-dev`) and port (4300), so an installed copy is not affected.
- To talk to the assistant, add an AI provider key in **Ajustes → Cérebro** (Settings → Brain).

## Pick something

Look for [`good first issue`](https://github.com/ZakWegues/elysium/issues?q=is%3Aissue+is%3Aopen+label%3A%22good+first+issue%22). Each one lists the files involved and how to know it is done. For larger changes, open an issue before writing code. The [roadmap](docs/ROADMAP.md) shows where the project is going.

## Send a pull request

1. Branch from `main`: `fix/...`, `feat/...` or `docs/...`.
2. Keep one subject per pull request and explain the problem it solves.
3. For a bug, add a test that fails without your fix.
4. Run `npm run check`. If you changed `ui-render`, also run its own build and tests, described in the [development guide](docs/DEVELOPMENT.md).
5. Fill in the template, including effects on privacy, security and compatibility.

Changes to RPC methods must be applied to both repositories. See [CONTRATO_RPC.md](CONTRATO_RPC.md).

## Rules

- No credentials, personal data, builds or environment files.
- Do not run `npm run release`; it is for the maintainer.
- Report vulnerabilities privately, as described in [SECURITY.en.md](SECURITY.en.md).
- Follow the [code of conduct](CODE_OF_CONDUCT.md).
