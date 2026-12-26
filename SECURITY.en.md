# Security

[Português](SECURITY.md) · English

## Reporting a vulnerability

Please do not open a public issue. Use GitHub's **private vulnerability reporting** (*Security* tab → *Report a vulnerability*). Include the version, the steps to reproduce and the impact. You should hear back within 7 days.

Only the latest release receives fixes.

## How ELYSIUM protects itself

- The local server answers only private networks and rejects a `Host` header that is not an IP address or the PC's name, which blocks DNS rebinding.
- Each paired phone has its own token. Requests are signed, and failed attempts block the address for 10 minutes. Destructive methods need explicit confirmation.
- After the assistant reads outside content (a page, an invitation, the clipboard), high-impact actions become a question. Code outside the model makes that decision.
- Windows run with `contextIsolation` and `sandbox`, without `nodeIntegration`. Every IPC call is checked for its origin, and Electron fuses disable `RunAsNode`, `NODE_OPTIONS` and `--inspect`.
- Updates come only from the official repository. The Authenticode signature and the installer version are checked before installing.
- `scripts/seguranca/ataque.mjs` probes the local server for known attacks.

## Known limits

- ELYSIUM controls the computer with the permissions of the user who runs it. It is not a sandbox.
- Models make mistakes and can be misled by what they read. Confirmations reduce the risk but do not remove it.
- Anyone with access to your unlocked Windows account can use the app and its data.
- The optional Hermes agent runs its own commands. ELYSIUM asks before the ones it recognizes as dangerous, based on their text.
- The installer is signed with the project's own certificate, so Windows shows a warning on first install.
