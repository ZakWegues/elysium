# Roadmap

Direction, not a promise. ELYSIUM is maintained by one person, and priorities change with use. *Este é o rumo do projeto, sem data prometida; comentários em português são bem-vindos nas issues.*

## Now

- **3.0**: the desktop and the phone reach the same version number and keep it from then on.
- More reliable Lume: fewer wasted steps, better recovery when a page changes, more simulated tasks.
- Critical flows covered by tests: first start, pairing, updating, restoring a backup.
- Large uploads from the phone over slow Wi-Fi.

## Next

- Split `main.ts` and `rpc.ts` by area, one small pull request at a time.
- Move configuration out of `src/main` and remove the import cycles.
- Recover from a damaged data file at startup instead of failing to open.
- Verify the checksum of the local speech model after download.
- Gradual type checking of the dashboard scripts.

## Later

- Interface in English. Today it exists only in Portuguese.
- An installer signed with a certificate Windows recognizes.
- Wider accessibility work: keyboard, contrast and screen readers.

## Not planned

- A hosted ELYSIUM service or accounts. Data stays on the user's machine.
- Automating payments, banking apps or competitive matches against other people.

## Where to help

Start with [`good first issue`](https://github.com/ZakWegues/elysium/issues?q=is%3Aissue+is%3Aopen+label%3A%22good+first+issue%22). For anything in *Next*, open an issue first so the approach can be agreed on.
