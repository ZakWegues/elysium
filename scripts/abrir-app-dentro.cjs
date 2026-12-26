/**
 * Entra no processo principal antes do app (`electron -r`), só no teste de `abrir-app.mjs`:
 * nada aparece, toca, usa a internet ou mexe no Windows da pessoa. O resto é o app de verdade.
 */
const Module = require("node:module"), cp = require("node:child_process"), fs = require("node:fs"), path = require("node:path");
const real = require("electron");
const pasta = process.env.ELYSIUM_TESTE_SAIDA;
const r = { erros: [], carregouEm: 0, painel: null };
const t0 = Date.now();

// Bandeja e avisos de mentira. O menu da bandeja fica guardado: é por ele que o app fecha, como a pessoa fecha.
let menu = null;
class Tray extends require("node:events") {
  setToolTip() {} setImage() {} setContextMenu(m) { menu = m; } destroy() {} isDestroyed() { return false; } getBounds() { return { x: 0, y: 0, width: 16, height: 16 }; }
}
class Notification extends require("node:events") {
  static isSupported() { return true; }
  show() {} close() {}
}
const atalhos = { register: () => true, registerAll() {}, unregister() {}, unregisterAll() {}, isRegistered: () => false };
const trocados = { Tray, Notification, globalShortcut: atalhos };
const electron = new Proxy(real, { get: (alvo, k) => trocados[k] ?? alvo[k] });
const carregar = Module._load;
Module._load = function (pedido, ...resto) { return pedido === "electron" ? electron : carregar.call(this, pedido, ...resto); };

// Fora da tela e sem foco, mas mostrada: escondida, o Chromium não desenha e a página não termina de abrir.
const p = real.BrowserWindow.prototype, setBounds = p.setBounds, showInactive = p.showInactive;
p.show = p.showInactive = function () { this.setSkipTaskbar(true); setBounds.call(this, { ...this.getBounds(), x: -20000, y: -20000 }); showInactive.call(this); };
for (const m of ["focus", "moveTop", "restore", "maximize", "setPosition", "center", "setFullScreen", "flashFrame"]) p[m] = function () {};

// Sem internet, e sem os programas que leem ou mudam algo fora da pasta do teste.
const buscar = globalThis.fetch;
globalThis.fetch = (u, o) => (/^https?:\/\/(127\.0\.0\.1|localhost)[:/]/.test(String(u?.url ?? u)) && !/:11434\b/.test(String(u?.url ?? u)) ? buscar(u, o) : Promise.reject(new TypeError("fetch failed (teste sem internet)")));
const proibido = /(^|[\\/])(reg|gh|hermes|ollama( app)?|tar)(\.exe)?$/i;
for (const m of ["spawn", "execFile", "spawnSync", "execFileSync"]) {
  const antes = cp[m];
  cp[m] = function (programa, ...resto) { return antes.call(this, proibido.test(String(programa)) ? "programa-que-nao-existe-no-teste" : programa, ...resto); };
}

const fim = () => {
  fs.writeFileSync(path.join(pasta, "resultado.json"), JSON.stringify(r));
  const sair = menu?.items.find((i) => /\bsair$/i.test(i.label));
  if (sair) sair.click(); else { console.error("[teste] a bandeja não tem Sair"); real.app.exit(3); }
};
real.app.on("web-contents-created", (_e, wc) => {
  const onde = () => path.basename(wc.getURL().split("?")[0]) || "janela";
  wc.on("console-message", (e) => { if (e.level === "error") r.erros.push(`${onde()}: ${e.message} (${path.basename(e.sourceId || "")}:${e.lineNumber})`); });
  wc.on("preload-error", (_x, arq, e) => r.erros.push(`${path.basename(arq)}: ${e.message}`));
  wc.on("render-process-gone", (_x, d) => r.erros.push(`${onde()}: o processo da tela caiu (${d.reason})`));
  wc.on("did-fail-load", (_x, codigo, desc, url) => { if (codigo !== -3) r.erros.push(`não carregou ${url}: ${desc}`); });
  wc.on("did-finish-load", () => {
    if (onde() !== "dashboard.html" || r.carregouEm) return;
    r.carregouEm = Date.now() - t0;
    // Um respiro para o que a página pede ao abrir (histórico, ajustes, cartões) responder.
    setTimeout(async () => {
      try {
        r.painel = await wc.executeJavaScript(`({ titulo: document.title, botoes: document.querySelectorAll("button").length, texto: document.body.innerText.trim().length, primeiraVez: !!document.getElementById("pvez") })`);
        const foto = process.env.ELYSIUM_TESTE_FOTO;
        if (foto) fs.writeFileSync(foto, (await wc.capturePage()).toPNG());
      } catch (e) { r.erros.push(`painel: ${e.message}`); }
      fim();
    }, 4000);
  });
});
