// O motor da varredura visual, igual para os dois apps: abre a janela escondida, tira a foto, mede,
// confere o contraste nos pixels e escreve o relatório. Cada app traz só a lista de telas.
const fs = require("fs"), path = require("path"), os = require("os");
if (!process.versions.electron) {
  // Chamado pelo Node: abre o mesmo script dentro do Electron, com uma pasta de dados só dele, e apaga a pasta no fim.
  const { ELECTRON_RUN_AS_NODE: _, ...env } = process.env, dados = fs.mkdtempSync(path.join(os.tmpdir(), "elysium-fotos-"));
  const r = require("child_process").spawnSync(path.join(__dirname, "..", "..", "node_modules", "electron", "dist", "electron.exe"), process.argv.slice(1), { stdio: "inherit", env: { ...env, DADOS_DA_VARREDURA: dados } });
  fs.rmSync(dados, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 });
  process.exit(r.status ?? 1);
}
const { app, BrowserWindow, nativeImage } = require("electron");
app.setPath("userData", process.env.DADOS_DA_VARREDURA);
app.disableHardwareAcceleration();
// Sem isto um erro solto abriria a janelinha de erro do Electron na tela de quem está usando o PC.
process.on("uncaughtException", (e) => { console.error(e); app.exit(1); });
const MEDIR = fs.readFileSync(path.join(__dirname, "medir.js"), "utf8").trim();
// Os serviços contam tudo o que fazem no console; aqui só interessa a varredura.
for (const k of ["log", "warn"]) { const fala = console[k]; console[k] = (...a) => { if (!/^\[/.test(String(a[0]))) fala(...a); }; }
const pausa = (ms) => new Promise((r) => setTimeout(r, ms));

/** --tela=chat,hoje --pele=basico --modo=claro --tam=1280x800 --estado=vazio. Sem nada, tudo. */
function filtros() {
  const f = Object.fromEntries(process.argv.filter((a) => a.startsWith("--")).map((a) => { const [k, v = "1"] = a.slice(2).split("="); return [k, v.split(",")]; }));
  return { ...f, quer: (k, v) => !f[k] || f[k].some((x) => (x.endsWith("*") ? v.startsWith(x.slice(0, -1)) : v === x)) };
}

// ── cor ──
const luz = ([r, g, b]) => { const c = [r, g, b].map((v) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
const razao = (a, b) => { const [x, y] = [luz(a), luz(b)]; return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
const longe = (a, b) => Math.max(...a.map((v, i) => Math.abs(v - b[i])));
function lerCor(t) {
  const n = (t.match(/-?[\d.]+/g) ?? []).map(Number);
  if (/^rgb/.test(t)) return { cor: n.slice(0, 3), a: n[3] ?? 1 };
  if (/^color\(srgb/.test(t)) return { cor: n.slice(0, 3).map((v) => v * 255), a: n[3] ?? 1 };
  return null;
}
/** O contraste de um texto: a cor dele contra a cor que domina o fundo, na foto. */
function contrasteNaFoto(c, foto) {
  const t = lerCor(c.cor), [x, y, w, h] = c.caixa.map(Math.round); if (!t || w < 3 || h < 3) return null;
  const px = [], conta = new Map(), passo = Math.max(1, Math.floor((w * h) / 4000));
  // Uns pixels em volta, para uma letra sozinha não passar por fundo.
  for (let i = -3, k = 0; i < h + 3; i++) for (let j = -4; j < w + 4; j++, k++) {
    if (k % passo || x + j < 0 || x + j >= foto.w) continue;
    const o = ((y + i) * foto.w + x + j) * 4; if (o < 0 || o + 2 >= foto.bits.length) continue;
    const p = [foto.bits[o + 2], foto.bits[o + 1], foto.bits[o]]; px.push(p);
    const b = p.map((v) => v >> 4).join(); const g = conta.get(b) ?? { n: 0, s: [0, 0, 0] }; g.n++; p.forEach((v, q) => (g.s[q] += v)); conta.set(b, g);
  }
  const grupos = [...conta.values()].sort((a, b) => b.n - a.n).map((g) => g.s.map((v) => v / g.n)); if (!grupos.length) return null;
  const a = t.a * c.opacidade, fundo = grupos.find((g) => a < 0.6 || longe(g, t.cor) > 20) ?? grupos[0], letra = t.cor.map((v, i) => v * a + fundo[i] * (1 - a));
  // A letra desenhada pode estar mais forte que a conta (sombra, mistura): vale a melhor das duas.
  const naFoto = px.reduce((m, p) => (longe(p, letra) < 60 ? Math.max(m, razao(p, fundo)) : m), 0);
  const hex = (v) => "#" + v.map((q) => Math.round(q).toString(16).padStart(2, "0")).join("");
  return { valor: Math.max(razao(letra, fundo), naFoto), letra: hex(letra), fundo: hex(fundo) };
}

// ── a janela ──
async function abrirJanela({ preload, relogio, largura = 1280, altura = 800 }) {
  const j = new BrowserWindow({ width: largura, height: altura, show: false, useContentSize: true, frame: false, enableLargerThanScreen: true,
    webPreferences: { offscreen: true, partition: "fotos-" + Math.random(), backgroundThrottling: false, contextIsolation: true, sandbox: true, ...(preload ? { preload } : {}) } });
  j.webContents.setAudioMuted(true); j.webContents.setFrameRate(20); j.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  const erros = [], cdp = j.webContents.debugger;
  j.webContents.on("console-message", (e) => { if (e.level === "error") erros.push(e.message.slice(0, 200)); });
  await j.loadURL("about:blank"); cdp.attach("1.3"); // sem página ainda não há quem responda ao depurador
  await cdp.sendCommand("Page.enable"); if (relogio) await cdp.sendCommand("Page.addScriptToEvaluateOnNewDocument", { source: relogio });
  const js = (c) => j.webContents.executeJavaScript(c, true);
  /** Espera a tela parar de mudar (até 2,5 s). */
  const assentar = (min = 150) => js(`new Promise((ok) => { let a = "", n = 0; const t0 = performance.now(), f = () => { const b = document.body.innerText.length + "|" + document.getElementsByTagName("*").length + "|" + [...document.images].filter((i) => !i.complete).length + "|" + document.getAnimations().filter((x) => x.playState === "running" && Number.isFinite(x.effect?.getComputedTiming().endTime)).map((x) => Math.round(x.currentTime)); n = b === a ? n + 1 : 0; a = b; const t = performance.now() - t0; if ((n > 2 && t > ${min}) || t > 2500) ok(); else setTimeout(f, 50); }; f(); })`);
  async function tamanho(w, h) { j.setContentSize(w, h); for (let i = 0; i < 40 && !(await js(`innerWidth === ${w} && innerHeight === ${h}`)); i++) await pausa(25); }
  async function foto(arquivo) {
    // Sem redesenhar tudo, a foto às vezes traz pedaços da tela anterior.
    await js("new Promise((ok) => { const r = document.body.style, quadro = (f) => requestAnimationFrame(() => requestAnimationFrame(f)); r.willChange = 'transform'; quadro(() => { r.willChange = ''; quadro(ok); }); })"); j.webContents.invalidate();
    const { data } = await cdp.sendCommand("Page.captureScreenshot", { format: "png" }), png = Buffer.from(data, "base64");
    if (arquivo) { fs.mkdirSync(path.dirname(arquivo), { recursive: true }); fs.writeFileSync(arquivo, png); }
    const img = nativeImage.createFromBuffer(png); return { w: img.getSize().width, bits: img.toBitmap() };
  }
  return { j, js, cdp, erros, assentar, tamanho, foto, fechar: () => j.destroy() };
}

/** Uma foto medida: devolve os defeitos já com o contraste conferido. */
async function fotografar(jan, arquivo, alvoMinimo, raiz) {
  const foto = await jan.foto(arquivo), m = await jan.js(`(${MEDIR})(${alvoMinimo}, ${JSON.stringify(raiz ?? "")})`), achados = m.achados;
  for (const c of m.contraste) {
    const r = contrasteNaFoto(c, foto), minimo = c.grande ? 3 : 4.5; if (!r || r.valor >= minimo - 0.05) continue;
    achados.push({ tipo: "contraste baixo", gravidade: r.valor < (c.grande ? 2 : 3) ? "grave" : r.valor < minimo - 0.6 ? "media" : "leve", seletor: c.seletor, componentes: c.componentes, texto: c.texto, detalhe: `${r.valor.toFixed(1)} para 1, o mínimo é ${minimo} (letra ${r.letra} em ${r.fundo})`, valor: r.valor, caixa: c.caixa.map(Math.round) });
  }
  if (!m.cheio) achados.push({ tipo: "tela em branco", gravidade: "grave", seletor: "(tela inteira)", componentes: [], texto: "", detalhe: "nenhum texto nem figura no meio da tela", caixa: [0, 0, 0, 0] });
  for (const e of jan.erros.splice(0)) achados.push({ tipo: "erro no console", gravidade: "grave", seletor: e.replace(/\d+/g, "0").slice(0, 120), componentes: [], texto: "", detalhe: e, caixa: [0, 0, 0, 0] });
  return { achados, falta: m.falta };
}

/**
 * Uma passada: as `telas` numa pele, num modo e num estado, nos `tamanhos`. Grava as fotos e uma
 * parte do resultado; o relatório junta as partes.
 */
async function passada({ jan, pasta, combo, telas, tamanhos, alvoMinimo, irPara, paginasEm }) {
  const nome = [combo.pele, combo.modo, combo.estado, combo.parte].filter(Boolean).join("-"), t0 = performance.now(), defeitos = []; let fotos = 0;
  // Sem dado não há plano nem treino para abrir.
  if (combo.estado && combo.estado !== "cheio") telas = telas.filter((t) => !t.comDado);
  for (const tela of telas) for (const [i, tam] of tamanhos.entries()) {
    const id = tela.id + (combo.estado && combo.estado !== "cheio" ? "." + combo.estado : ""), marca = (n) => `${id}-${combo.pele}-${combo.modo}-${tam.id}${n ? `-p${n + 1}` : ""}`;
    const junta = (lista, foto) => defeitos.push(...lista.map((d) => ({ ...d, tela: id, pele: combo.pele, modo: combo.modo, tam: tam.id, foto })));
    try {
      if (tam.w) await jan.tamanho(tam.w, tam.h);
      if (!i) { await Promise.race([irPara(tela), pausa(combo.estado === "carregando" ? 1200 : 10000)]); await jan.assentar(tela.espera); } else await jan.assentar(120);
      for (let n = 0; n < (tam.id === paginasEm && combo.estado === "cheio" ? 5 : 1); n++) {
        const r = await fotografar(jan, path.join(pasta, marca(n) + ".png"), alvoMinimo, tela.raiz); fotos++; junta(r.achados, marca(n) + ".png");
        if (r.falta < 40) break;
        await jan.js("void (window.__rola.scrollTop += window.__rola.clientHeight * 0.85)"); await jan.assentar(120);
      }
      await jan.js("void (window.__rola && (window.__rola.scrollTop = 0))");
    } catch (e) { junta([{ tipo: "a tela não abriu", gravidade: "grave", seletor: tela.id, componentes: [], texto: "", detalhe: e.message.slice(0, 200), caixa: [0, 0, 0, 0] }], ""); }
  }
  const segundos = Math.round((performance.now() - t0) / 100) / 10;
  fs.mkdirSync(path.join(pasta, "partes"), { recursive: true });
  fs.writeFileSync(path.join(pasta, "partes", nome + ".json"), JSON.stringify({ nome, em: new Date().toISOString(), segundos, fotos, telas: telas.map((t) => t.id), defeitos }));
  console.log(`${nome}: ${telas.length} telas, ${fotos} fotos, ${defeitos.length} achados, ${segundos} s`);
}

// ── o relatório ──
const PESO = { grave: 0, media: 1, leve: 2 }, NOME = { grave: "Grave", media: "Médio", leve: "Leve" };
const TIPO = ["a tela não abriu", "tela em branco", "erro no console", "texto quebrado", "imagem quebrada", "fora da tela", "coberto", "sobreposto", "texto cortado", "contraste baixo", "rolagem de lado", "botão sem nome", "alvo pequeno", "espaços desiguais"];
/** Junta as partes: o mesmo defeito em várias telas e peles vira uma linha só. `origem(d)` = { chave, arquivo }. */
function relatorio({ app: nome, pasta, origem, comando }) {
  const partes = fs.readdirSync(path.join(pasta, "partes")).map((f) => JSON.parse(fs.readFileSync(path.join(pasta, "partes", f), "utf8"))), juntos = new Map();
  for (const d of partes.flatMap((p) => p.defeitos)) {
    const o = origem(d); if (!o) continue; const k = [d.tipo, o.chave].join("|");
    const g = juntos.get(k) ?? { tipo: d.tipo, gravidade: d.gravidade, onde: o.chave, arquivo: o.arquivo, texto: d.texto, detalhe: d.detalhe, foto: d.foto, caixa: d.caixa, valor: d.valor ?? 99, telas: new Set(), peles: new Set(), tamanhos: new Set(), vezes: 0 };
    if (PESO[d.gravidade] < PESO[g.gravidade] || (d.valor ?? 99) < g.valor) Object.assign(g, { gravidade: PESO[d.gravidade] < PESO[g.gravidade] ? d.gravidade : g.gravidade, detalhe: d.detalhe, texto: d.texto, foto: d.foto, caixa: d.caixa, valor: d.valor ?? 99 });
    g.telas.add(d.tela); g.peles.add(`${d.pele} ${d.modo}`); g.tamanhos.add(d.tam); g.vezes++; juntos.set(k, g);
  }
  const lista = [...juntos.values()].map((g) => ({ ...g, telas: [...g.telas], peles: [...g.peles], tamanhos: [...g.tamanhos] }))
    .sort((a, b) => PESO[a.gravidade] - PESO[b.gravidade] || TIPO.indexOf(a.tipo) - TIPO.indexOf(b.tipo) || b.telas.length - a.telas.length || b.vezes - a.vezes);
  const soma = (k) => partes.reduce((s, p) => s + p[k], 0), telas = new Set(partes.flatMap((p) => p.telas));
  fs.writeFileSync(path.join(pasta, "relatorio.json"), JSON.stringify({ app: nome, partes: partes.map(({ defeitos, telas: _t, ...p }) => ({ ...p, achados: defeitos.length })), defeitos: lista }, null, 1));
  const cel = (t) => String(t).replace(/\\/g, "\\\\").replace(/\|/g, "\\|").replace(/\n/g, " "), curto = (l, n = 3) => l.slice(0, n).join(", ") + (l.length > n ? ` e mais ${l.length - n}` : "");
  const contagem = TIPO.map((t) => [t, ...Object.keys(PESO).map((g) => lista.filter((d) => d.tipo === t && d.gravidade === g).length)]).filter((l) => l[1] + l[2] + l[3]);
  const md = [`# Varredura visual: ${nome}`, "", `${telas.size} telas, ${soma("fotos")} fotos, ${lista.length} defeitos diferentes, ${Math.round(soma("segundos") / 60)} min. Comando: \`${comando}\``, "", "| Tipo | Grave | Médio | Leve |", "|---|---|---|---|", ...contagem.map((l) => `| ${l.join(" | ")} |`), ""];
  for (const g of Object.keys(PESO)) {
    md.push(`## ${NOME[g]}`, "", "| # | O que é | Texto | Medida | Telas | Peles | Tamanhos | Onde | Arquivo provável | Foto |", "|---|---|---|---|---|---|---|---|---|---|");
    lista.forEach((d, i) => { if (d.gravidade === g) md.push(`| ${i + 1} | ${[d.tipo, d.texto, d.detalhe, curto(d.telas), curto(d.peles, 4), d.tamanhos.join(", "), d.onde, d.arquivo, d.foto].map(cel).join(" | ")} |`); }); md.push("");
  }
  fs.writeFileSync(path.join(pasta, "relatorio.md"), md.join("\n"));
  console.log(`${nome}: ${lista.length} defeitos (${Object.keys(PESO).map((g) => `${lista.filter((d) => d.gravidade === g).length} ${g}`).join(", ")}) em ${path.join(pasta, "relatorio.md")}`);
}

module.exports = { pausa, filtros, abrirJanela, passada, relatorio, fotografar, pastaPadrao: path.join(os.tmpdir(), "elysium-varredura") };
