# Licenças de terceiros

O ELYSIUM usa os programas e pacotes abaixo, cada um sob a própria licença. O texto completo de cada pacote vem dentro dele: no código, em `node_modules` depois de `npm ci`; no aplicativo instalado, dentro de `resources`.

## Programas e modelos

| O quê | Licença | Como chega |
|---|---|---|
| Electron, com Chromium e Node.js | MIT, e as licenças do Chromium | Vem no instalador. Os textos ficam na pasta do aplicativo, em `LICENSE.electron.txt` e `LICENSES.chromium.html` |
| Modelo de voz Parakeet TDT 0.6B v3, da NVIDIA, convertido pelo projeto sherpa-onnx | CC BY 4.0 | Baixado sozinho depois da primeira abertura, do GitHub do sherpa-onnx |
| Telas do open-intelligent-ui, adaptadas em `ui-render` | [ui-render/LICENSE-THIRD-PARTY](ui-render/LICENSE-THIRD-PARTY) | Vem no instalador |

As listas a seguir saem dos arquivos `package-lock.json`. Mudou uma dependência, rode `node scripts/gerar-licencas.mjs`.

<!-- lista gerada por scripts/gerar-licencas.mjs -->

## Aplicativo

### MIT

@noble/hashes 1.8.0, @peculiar/asn1-cms 2.11.1, @peculiar/asn1-csr 2.11.1, @peculiar/asn1-ecc 2.11.1, @peculiar/asn1-pfx 2.11.1, @peculiar/asn1-pkcs8 2.11.1, @peculiar/asn1-pkcs9 2.11.1, @peculiar/asn1-rsa 2.11.1, @peculiar/asn1-schema 2.11.1, @peculiar/asn1-x509 2.11.1, @peculiar/asn1-x509-attr 2.11.1, @peculiar/utils 2.0.3, @peculiar/x509 1.14.3, agent-base 6.0.2, ajv 8.20.0, ajv-formats 2.1.1, ansi-regex 5.0.1, ansi-styles 4.3.0, asynckit 0.4.0, atomically 1.7.0, auto-launch 5.0.6, axios 1.23.0, base64-js 1.5.1, buffer 6.0.3, call-bind-apply-helpers 1.0.2, camelcase 5.3.1, color-convert 2.0.1, color-name 1.1.4, combined-stream 1.0.8, conf 10.2.0, debounce-fn 4.0.0, debug 4.4.3, decamelize 1.2.0, delayed-stream 1.0.0, dijkstrajs 1.0.3, dot-prop 6.0.1, dunder-proto 1.0.1, electron-store 8.2.0, emoji-regex 8.0.0, env-paths 2.2.1, es-define-property 1.0.1, es-errors 1.3.0, es-object-atoms 1.1.2, es-set-tostringtag 2.1.0, fast-deep-equal 3.1.3, find-up 3.0.0, find-up 4.1.0, follow-redirects 1.16.3, form-data 4.0.6, function-bind 1.1.2, get-intrinsic 1.3.0, get-proto 1.0.1, gopd 1.2.0, has-symbols 1.1.0, has-tostringtag 1.0.2, hasown 2.0.4, https-proxy-agent 5.0.1, is-fullwidth-code-point 3.0.0, is-obj 2.0.0, isomorphic-ws 5.0.0, json-schema-traverse 1.0.0, locate-path 3.0.0, locate-path 5.0.0, math-intrinsics 1.1.0, mime-db 1.52.0, mime-types 2.1.35, mimic-fn 2.1.0, mimic-fn 3.1.0, minimist 1.2.8, mkdirp 0.5.6, ms 2.1.3, msedge-tts 2.1.1, onetime 5.1.2, p-limit 2.3.0, p-locate 3.0.0, p-locate 4.1.0, p-try 2.2.0, path-exists 3.0.0, path-exists 4.0.0, path-is-absolute 1.0.1, pkg-up 3.1.0, pngjs 5.0.0, pvtsutils 1.3.6, pvutils 1.2.0, qrcode 1.5.4, readable-stream 3.6.2, require-directory 2.1.1, require-from-string 2.0.2, safe-buffer 5.2.1, selfsigned 5.5.0, stream-browserify 3.0.0, string-width 4.2.3, string_decoder 1.3.0, strip-ansi 6.0.1, tsyringe 4.10.0, untildify 3.0.3, util-deprecate 1.0.2, wrap-ansi 6.2.0, ws 8.23.4, yargs 15.4.1, zod 4.6.7

### Apache-2.0

reflect-metadata 0.2.2, sherpa-onnx-darwin-arm64 2.0.4, sherpa-onnx-darwin-x64 2.0.4, sherpa-onnx-linux-arm64 2.0.4, sherpa-onnx-linux-x64 2.0.4, sherpa-onnx-node 2.0.4, sherpa-onnx-win-arm64 2.0.4, sherpa-onnx-win-ia32 2.0.4, sherpa-onnx-win-x64 2.0.4

### ISC

cliui 6.0.0, get-caller-file 2.0.5, inherits 2.0.4, require-main-filename 2.0.0, semver 7.8.6, set-blocking 2.0.0, which-module 2.0.1, y18n 4.0.3, yargs-parser 18.1.3

### BSD-3-Clause

asn1js 3.0.10, bytestreamjs 2.0.1, fast-uri 3.1.9, ieee754 1.2.1, pkijs 3.4.1

### 0BSD

tslib 1.14.1, tslib 2.8.1

### BSD-2-Clause

json-schema-typed 7.0.3, winreg 1.2.4

### (MIT OR CC0-1.0)

type-fest 2.19.0

### Ver o pacote

applescript 1.0.0

## Telas inteligentes (`ui-render`)

### MIT

@openuidev/devtools 0.3.0, @openuidev/lang-core 1.0.1, @openuidev/observability 0.0.4, @openuidev/react-lang 1.0.1, ci-info 4.4.0, commander 8.3.0, katex 0.18.2, react 19.2.3, react-dom 19.2.3, scheduler 0.27.0, zod 4.6.6

### ISC

lucide-react 0.562.0, lucide-react 0.575.0
