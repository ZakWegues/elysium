/**
 * Gera o ícone do ELYSIUM (o planeta vivo, 23/12) nos dois apps a partir de um desenho só, em SVG.
 *
 *   node scripts/gerar-icone.mjs
 *
 * PC: `build/icon.png` (512) e `build/icon.ico` (16 a 256). Celular: ícone, frente e fundo do ícone
 * adaptativo, abertura e favicon em `../elysium-m/assets`. Quem desenha é o próprio Electron, numa
 * janela que nunca aparece: nenhuma biblioteca de imagem a mais.
 *
 * Cada tamanho sai desenhado no seu tamanho. De 16 a 32 px o planeta cresce, o anel engrossa e as
 * estrelas somem: encolher o grande vira um borrão, e é nesse tamanho que o ícone mais aparece.
 *
 * O monocromático e o de notificação do Android ficam de fora: o sistema pinta esses de uma cor só.
 * ⚠️ Ícone novo no Android só chega com APK novo (npm run build:local).
 */
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const aqui = fileURLToPath(import.meta.url);
const raiz = path.join(path.dirname(aqui), "..");

// ── o desenho (200 × 200) ─────────────────────────────────────────────────────

const CORES = `<defs>
<radialGradient id="bgA" cx=".3" cy=".22" r="1"><stop offset="0" stop-color="#3d3560"/><stop offset=".4" stop-color="#1a1a38"/><stop offset="1" stop-color="#05060f"/></radialGradient>
<radialGradient id="nebA" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#ffb45a" stop-opacity=".55"/><stop offset="1" stop-color="#ffb45a" stop-opacity="0"/></radialGradient>
<radialGradient id="plA" cx=".32" cy=".27" r=".8"><stop offset="0" stop-color="#fffae6"/><stop offset=".22" stop-color="#f9dc9a"/><stop offset=".5" stop-color="#d99a45"/><stop offset=".76" stop-color="#7d4519"/><stop offset="1" stop-color="#241008"/></radialGradient>
<linearGradient id="anA" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#a86a28"/><stop offset=".25" stop-color="#fff0c2"/><stop offset=".55" stop-color="#e0aa5a"/><stop offset=".8" stop-color="#fbe0a0"/><stop offset="1" stop-color="#7c4a1c"/></linearGradient>
<linearGradient id="anAt" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#6e431b"/><stop offset=".5" stop-color="#3b2413"/><stop offset="1" stop-color="#5a3617"/></linearGradient>
<clipPath id="cp"><circle cx="100" cy="100" r="49"/></clipPath>
<clipPath id="sq"><rect width="200" height="200" rx="46"/></clipPath>
</defs>`;

const CEU = `<rect width="200" height="200" fill="url(#bgA)"/><circle cx="150" cy="160" r="85" fill="url(#nebA)" opacity=".6"/><circle cx="100" cy="100" r="82" fill="url(#nebA)"/>`;
const ESTRELAS = `<g fill="#fff"><circle cx="38" cy="40" r="1.6"/><circle cx="160" cy="34" r="2"/><circle cx="172" cy="82" r="1"/><circle cx="30" cy="150" r="1.2"/><circle cx="120" cy="22" r="1"/><circle cx="66" cy="176" r="1.6"/></g>`;
const PLANETA = `<g transform="rotate(20 100 100)"><path d="M12 100A88 25 0 0 1 188 100L162 100A62 15 0 0 0 38 100Z" fill="url(#anAt)"/><circle cx="100" cy="100" r="49" fill="url(#plA)"/><g clip-path="url(#cp)" fill="none"><path d="M48 76Q100 92 152 76" stroke="#8a4f1e" stroke-width="6" opacity=".35"/><path d="M48 88Q100 105 152 88" stroke="#fff0c4" stroke-width="4" opacity=".4"/><path d="M48 122Q100 142 152 122" stroke="#5a2c10" stroke-width="7" opacity=".4"/><path d="M40 98A62 15 0 0 0 160 98" stroke="#2a1206" stroke-width="9" opacity=".55"/></g><path d="M12 100A88 25 0 0 0 188 100L162 100A62 15 0 0 1 38 100Z" fill="url(#anA)"/><path d="M22 100A78 21 0 0 0 178 100" fill="none" stroke="#5a3212" stroke-width="2" opacity=".7"/><path d="M12 100A88 25 0 0 0 188 100" fill="none" stroke="#fff6d8" stroke-width="1.2"/></g><path d="M62 72A48 48 0 0 1 104 52" fill="none" stroke="#fffbe8" stroke-width="2.5" stroke-linecap="round" opacity=".8"/>`;
/** De 16 a 32 px: sem faixas nem estrelas, com o anel largo o bastante para sobrar um pixel dele. */
const PLANETA_MIUDO = `<g transform="rotate(20 100 100)"><path d="M6 100A94 34 0 0 1 194 100L160 100A60 15 0 0 0 40 100Z" fill="url(#anAt)"/><circle cx="100" cy="100" r="60" fill="url(#plA)"/><path d="M6 100A94 34 0 0 0 194 100L160 100A60 15 0 0 1 40 100Z" fill="url(#anA)"/></g>`;

const svg = (corpo) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200">${CORES}${corpo}</svg>`;
const escala = (e, corpo) => `<g transform="translate(100 100) scale(${e}) translate(-100 -100)">${corpo}</g>`;

const INTEIRO = svg(`<g clip-path="url(#sq)">${CEU}${ESTRELAS}${PLANETA}</g>`);
const MIUDO = svg(`<g clip-path="url(#sq)">${CEU}${PLANETA_MIUDO}</g>`);
// O launcher recorta o ícone adaptativo; só os 66% do meio são garantidos.
const FRENTE = svg(escala(0.63, PLANETA));
const FUNDO = svg(CEU + escala(0.68, ESTRELAS));

const TAMANHOS_ICO = [16, 24, 32, 48, 64, 128, 256];
const celular = path.join(raiz, "..", "elysium-m", "assets");

// 24/12: o do Lume, para o atalho que abre só ele: a seta dourada na noite galática.
const LUME = (miudo) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200"><defs>
<linearGradient id="n" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#0b1236"/><stop offset=".55" stop-color="#2a2272"/><stop offset="1" stop-color="#5a2f86"/></linearGradient>
<radialGradient id="d" cx=".36" cy=".28" r=".9"><stop offset="0" stop-color="#fff3cf"/><stop offset=".45" stop-color="#f0b955"/><stop offset="1" stop-color="#c9762a"/></radialGradient>
<radialGradient id="h"><stop offset=".55" stop-color="#f0b955" stop-opacity=".55"/><stop offset="1" stop-color="#f0b955" stop-opacity="0"/></radialGradient></defs>
<rect width="200" height="200" rx="46" fill="url(#n)"/>${miudo ? "" : `<circle cx="100" cy="100" r="96" fill="url(#h)"/><g fill="#fff"><circle cx="34" cy="42" r="4"/><circle cx="166" cy="34" r="3"/><circle cx="172" cy="150" r="4.5"/><circle cx="30" cy="156" r="3"/></g>`}
<circle cx="100" cy="100" r="${miudo ? 82 : 66}" fill="url(#d)"/><g transform="translate(100 100) scale(${miudo ? 5.4 : 4.3}) translate(-11.2 -11.2)"><path d="M4 3l16 7-7 2.5L10 20z" fill="#2b1a4d" stroke="#2b1a4d" stroke-width="1.4" stroke-linejoin="round"/></g></svg>`;

// ── ICO: os quadros em PNG, aceitos do Windows Vista em diante ────────────────

function paraIco(quadros) {
  const cabecalho = Buffer.alloc(6);
  cabecalho.writeUInt16LE(1, 2); // 1 = ícone
  cabecalho.writeUInt16LE(quadros.length, 4);
  const entradas = Buffer.alloc(16 * quadros.length);
  let deslocamento = 6 + entradas.length;
  quadros.forEach(({ tamanho, png }, i) => {
    const e = i * 16;
    entradas[e] = entradas[e + 1] = tamanho >= 256 ? 0 : tamanho; // 256 é gravado como 0
    entradas.writeUInt16LE(1, e + 4);
    entradas.writeUInt16LE(32, e + 6);
    entradas.writeUInt32LE(png.length, e + 8);
    entradas.writeUInt32LE(deslocamento, e + 12);
    deslocamento += png.length;
  });
  return Buffer.concat([cabecalho, entradas, ...quadros.map((q) => q.png)]);
}

// ── principal ─────────────────────────────────────────────────────────────────

async function gerar() {
  const { app, BrowserWindow } = await import("electron");
  await app.whenReady();
  const janela = new BrowserWindow({ show: false });
  await janela.loadURL("about:blank");
  const desenhar = async (desenho, tamanho) => {
    const url = await janela.webContents.executeJavaScript(`new Promise((ok, erro) => {
      const i = new Image();
      i.onload = () => { const c = document.createElement("canvas"); c.width = c.height = ${tamanho}; c.getContext("2d").drawImage(i, 0, 0, ${tamanho}, ${tamanho}); ok(c.toDataURL("image/png")); };
      i.onerror = () => erro(new Error("SVG inválido"));
      i.src = "data:image/svg+xml;base64,${Buffer.from(desenho.replace("<svg ", `<svg width="${tamanho}" height="${tamanho}" `)).toString("base64")}";
    })`);
    return Buffer.from(url.split(",")[1], "base64");
  };
  const gravar = (arquivo, dados) => { fs.writeFileSync(arquivo, dados); console.log(`${path.relative(path.join(raiz, ".."), arquivo)}  ${dados.length} bytes`); };

  const quadros = [];
  for (const tamanho of TAMANHOS_ICO) quadros.push({ tamanho, png: await desenhar(tamanho <= 32 ? MIUDO : INTEIRO, tamanho) });
  gravar(path.join(raiz, "build", "icon.ico"), paraIco(quadros));
  const doLume = [];
  for (const tamanho of TAMANHOS_ICO) doLume.push({ tamanho, png: await desenhar(LUME(tamanho <= 32), tamanho) });
  gravar(path.join(raiz, "build", "lume.ico"), paraIco(doLume));
  gravar(path.join(raiz, "build", "icon.png"), await desenhar(INTEIRO, 512));
  if (fs.existsSync(celular)) {
    gravar(path.join(celular, "icon.png"), await desenhar(INTEIRO, 1024));
    gravar(path.join(celular, "android-icon-foreground.png"), await desenhar(FRENTE, 1024));
    gravar(path.join(celular, "android-icon-background.png"), await desenhar(FUNDO, 1024));
    gravar(path.join(celular, "splash-icon.png"), await desenhar(svg(PLANETA), 1024));
    gravar(path.join(celular, "favicon.png"), await desenhar(INTEIRO, 256));
  }
  app.quit();
}

if (process.versions.electron) {
  gerar().catch((e) => { console.error(e); process.exit(1); });
} else {
  const ambiente = { ...process.env };
  delete ambiente.ELECTRON_RUN_AS_NODE;
  const r = spawnSync(createRequire(import.meta.url)("electron"), [aqui], { stdio: "inherit", env: ambiente });
  process.exit(r.status ?? 1);
}
