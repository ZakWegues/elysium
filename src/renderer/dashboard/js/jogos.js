// dashboard/js/jogos.js — 25/12: a aba Jogos: o destaque, os meus jogos, jogar com o Lume e as ofertas.
// Os dados vêm do PC (services/biblioteca, métodos jogos.*). Prefixo "jg".

const jg = {
  r: null, placares: {}, lume: null,
  /** id → { mime, base64, cores } do PC; null = pedida e ainda não chegou. */
  capas: new Map(),
  ordem: localStorage.getItem("jogosOrdem") === "mais" ? "mais" : "ultimo", busca: "", todos: false, escondidos: false,
  oferta: "", maisOfertas: false, buscandoOfertas: false, pintado: {}, lumeRelogio: 0, lumeVez: 0,
  /** O pedido feito por esta aba: só dele se mostra aqui o que não deu certo. */
  meuPedido: "",
};
const JG_DE_UMA_VEZ = 12, JG_POUCOS = 3, JG_LOJA = { steam: "Steam", epic: "Epic Games", xbox: "Xbox", riot: "Riot", pasta: "Neste PC" };
const jgEl = (id) => document.getElementById("jg-" + id);
const jgCorpo = document.getElementById("jogos-corpo");

async function jgRpc(metodo, params) {
  const r = await window.nx.rpc(metodo, params);
  if (r?.error) throw new Error(typeof r.error === "string" ? r.error : r.error.message || "Não deu certo.");
  return r?.result;
}

// ── textos ──
function jgTempo(ms) {
  const min = Math.round(ms / 60_000), h = Math.floor(min / 60);
  if (min < 1) return "menos de 1 min";
  return h >= 10 ? `${h} h` : h ? `${h} h${min % 60 ? ` ${min % 60} min` : ""}` : `${min} min`;
}
const jgDia = (ms) => { const d = new Date(ms); d.setHours(0, 0, 0, 0); return Math.round(d.getTime() / 86_400_000); };
function jgQuando(ms) {
  const n = jgDia(Date.now()) - jgDia(ms);
  if (n <= 0) return "hoje";
  if (n === 1) return "ontem";
  return n < 30 ? `há ${n} dias` : jgData(ms);
}
function jgData(ms) {
  const d = new Date(ms), ano = d.getFullYear() === new Date().getFullYear() ? {} : { year: "numeric" };
  return d.toLocaleDateString("pt-BR", { day: "numeric", month: "short", ...ano }).replace(/\./g, "");
}
/** "hoje, 13h", "quinta, 13h" ou "5 de jan". */
function jgAte(ms) {
  const n = jgDia(ms) - jgDia(Date.now()), d = new Date(ms), h = `${d.getHours()}h`;
  if (n <= 0) return `hoje, ${h}`;
  if (n === 1) return `amanhã, ${h}`;
  if (n < 7) return `${d.toLocaleDateString("pt-BR", { weekday: "long" }).replace("-feira", "")}, ${h}`;
  return d.toLocaleDateString("pt-BR", { day: "numeric", month: "short" }).replace(/\./g, "");
}
const jgEspaco = (b) => (b >= 1e9 ? `${(b / 2 ** 30).toFixed(b < 10e9 ? 1 : 0).replace(".", ",")} GB` : `${Math.max(1, Math.round(b / 2 ** 20))} MB`);
const jgReais = (v) => (v ? v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" }) : "De graça");
const jgPlural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;
const jgMaiuscula = (t) => t.replace(/^./, (l) => l.toUpperCase());
/** "50", "49,90", "1.000" ou "1.000,50"; vazio → null (qualquer desconto); o resto → NaN. */
function jgAlvo(t) {
  const v = t.replace(/r\$|\s/gi, "");
  return !v ? null : !/^[\d.,]+$/.test(v) ? NaN : Number(v.includes(",") || /^\d{1,3}(\.\d{3})+$/.test(v) ? v.replace(/\./g, "").replace(",", ".") : v) || NaN;
}

// ── cores da capa ──
const jgRgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const jgLuz = (c) => { const [r, g, b] = c.map((v) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
/** A cor no claro que serve: `fundo` aguenta letra branca, `luz` aguenta letra escura. */
function jgTom(hex, tom) {
  let c = jgRgb(hex);
  if (tom === "luz") while (jgLuz(c) < 0.5) c = Math.max(...c) < 250 ? c.map((v) => Math.min(255, v * 1.05 + 1)) : c.map((v) => Math.min(255, v + (255 - v) * 0.1 + 1));
  else while (jgLuz(c) > (tom === "fundo" ? 0.12 : 0.035)) c = c.map((v) => v * 0.93);
  return `rgb(${c.map(Math.round).join(" ")})`;
}
function jgCores(cores) {
  const l = (cores ?? []).filter((c) => /^#[0-9a-f]{6}$/i.test(c)), a = l[0] ?? "#5D6A92", b = l[1] ?? a;
  return `--c1:${jgTom(a, "fundo")};--c2:${jgTom(b, "fundo")};--c3:${jgTom(l[2] ?? a, "escuro")};--luz:${jgTom(a, "luz")}`;
}

// ── desenhos ──
/** Um degradê e um desenho de 96 por 96, com volume, na família dos outros do app. */
const jgSvg = (cores, dentro, lado = 96) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${lado} ${lado}"><defs>${Object.entries(cores).map(([id, [a, b, redondo]]) => (redondo
  ? `<radialGradient id="${id}" cx=".35" cy=".28" r=".8"><stop stop-color="${a}"/><stop offset="1" stop-color="${b}"/></radialGradient>`
  : `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`)).join("")}</defs>${dentro}</svg>`;
const jgChao = (cx = 48, cy = 87, rx = 32) => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="4.5" opacity=".22"/>`;
const jgBloco = (x, y, l, cor, lado, r = 6) => `<rect x="${x}" y="${y + 4}" width="${l}" height="${l}" rx="${r}" fill="${lado}"/><rect x="${x}" y="${y}" width="${l}" height="${l}" rx="${r}" fill="${cor}"/><rect x="${x + 2.5}" y="${y + 1.6}" width="${l - 5}" height="1.8" rx=".9" fill="#fff" opacity=".45"/>`;
const jgLetra = (x, y, t, tam, cor) => `<text x="${x}" y="${y}" font-family="Segoe UI, Arial, sans-serif" font-weight="800" font-size="${tam}" text-anchor="middle" fill="${cor}">${t}</text>`;
function jgTabuleiro(clara, escura, borda) {
  let casas = "";
  for (let i = 0; i < 16; i++) if ((i + (i >> 2)) % 2) casas += `<rect x="${(i % 4) * 14}" y="${(i >> 2) * 14}" width="14" height="14" fill="${escura}"/>`;
  const p = (y) => `translate(48 ${y}) scale(1 .46) rotate(45)`;
  return `${jgChao(48, 87, 38)}<g transform="${p(50)}"><rect x="-2" y="-2" width="60" height="60" rx="5" fill="${borda}"/></g><g transform="${p(45)}"><rect x="-2" y="-2" width="60" height="60" rx="5" fill="${borda}"/><rect width="56" height="56" fill="${clara}"/>${casas}</g>`;
}
const jgFicha = (x, y, rx, cor, lado, risco) => `<path d="M${x - rx} ${y}v6a${rx} ${rx * 0.42} 0 0 0 ${2 * rx} 0v-6z" fill="${lado}"/>${risco ? `<path d="M${x - rx * 0.62} ${y + rx * 0.33}v6M${x} ${y + rx * 0.42}v6M${x + rx * 0.62} ${y + rx * 0.33}v6" stroke="${risco}" stroke-width="4"/>` : ""}<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${rx * 0.42}" fill="${cor}"/><ellipse cx="${x}" cy="${y}" rx="${rx * 0.62}" ry="${rx * 0.25}" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="1.6"/>`;
const jgCarta = (giro, dentro, x = 48, y = 48) => `<g transform="translate(${x} ${y}) rotate(${giro})"><rect x="-17" y="-24" width="34" height="50" rx="5" opacity=".2"/><rect x="-17" y="-25" width="34" height="49" rx="5" fill="url(#carta)" stroke="#c3bdd3" stroke-width="1.2"/>${dentro}</g>`;
const JG_COPAS = "M0 9C-9 3-11-1-11-5a5.6 5.6 0 0 1 11-2 5.6 5.6 0 0 1 11 2c0 4-2 8-11 14z", JG_ESPADAS = "M0-11C8-4 11-1 11 3a5.4 5.4 0 0 1-9 4l2 5h-8l2-5a5.4 5.4 0 0 1-9-4c0-4 3-7 11-14z";

const JG_DESENHOS = {
  xadrez: () => jgSvg({ peca: ["#fbf9ff", "#a795dc"], bola: ["#fff", "#9c88d8", 1] }, jgTabuleiro("#efe7ff", "#7a57d6", "#3b2489")
    + `<ellipse cx="48" cy="73" rx="17" ry="6" opacity=".28"/><path d="M31 68c0-6 6-8 9-11 3-4 4-10 4-17h8c0 7 1 13 4 17 3 3 9 5 9 11v3c-6 6-28 6-34 0z" fill="url(#peca)"/><path d="M37 41c0 5 22 5 22 0v2.4c-1 4.6-21 4.6-22 0z" fill="#8570c4"/><ellipse cx="48" cy="41" rx="11" ry="3.6" fill="#e9e2fb"/><circle cx="48" cy="26" r="13" fill="url(#bola)"/><ellipse cx="43" cy="20" rx="4.4" ry="3" fill="#fff"/>`),
  damas: () => jgSvg({ verm: ["#ff7d73", "#d43a32"], esc: ["#575c78", "#2b2e44"] }, jgTabuleiro("#ffe9cf", "#b4532c", "#6d2a12")
    + `<ellipse cx="33" cy="70" rx="17" ry="7" opacity=".25"/><ellipse cx="66" cy="66" rx="17" ry="7" opacity=".25"/>${jgFicha(66, 57, 16, "url(#esc)", "#191b2b")}${jgFicha(32, 60, 16, "url(#verm)", "#96201b")}${jgFicha(33, 51, 16, "url(#verm)", "#96201b")}${jgFicha(32, 42, 16, "url(#verm)", "#96201b")}`),
  geoguessr: () => jgSvg({ mar: ["#8fd0ff", "#1f62cf", 1], pino: ["#ff8a80", "#d3302b"] }, `${jgChao()}<clipPath id="c"><circle cx="46" cy="50" r="34"/></clipPath><circle cx="46" cy="50" r="34" fill="url(#mar)"/><g clip-path="url(#c)"><path d="M10 40c6-9 13-16 24-18 6 0 9 5 5 9-3 3 1 6-3 9-5 5-10 2-12 8-2 5-9 6-14-2z" fill="#5fd08a"/><path d="M50 52c7-4 17-3 24 3 4 5-1 12-8 15-4 2-4 9-9 9-6 0-3-9-6-14-2-5-5-10-1-13z" fill="#4cbf78"/><path d="M22 62c5 0 9 4 8 9-1 4-5 6-8 4-4-3-5-13 0-13z" fill="#4cbf78"/><path d="M80 36c-2 26-16 42-42 46 34 8 50-20 42-46z" fill="#0b2f77" opacity=".35"/></g><ellipse cx="34" cy="31" rx="9" ry="5.5" fill="#fff" opacity=".5" transform="rotate(-32 34 31)"/><ellipse cx="66" cy="50" rx="7" ry="2.6" opacity=".3"/><path d="M66 50C55 36 51 30 51 22.500a15 15 0 0 1 30 0C81 30 77 36 66 50z" fill="url(#pino)"/><circle cx="66" cy="22" r="6" fill="#fff"/>`),
  poker: () => jgSvg({ carta: ["#fff", "#dfe6ef"], a: ["#ff7d73", "#d43a32"], b: ["#6fb2ff", "#2a62cc"] }, `${jgChao()}${jgCarta(-13, `<path d="${JG_ESPADAS}" fill="#23283d"/>`, 37, 38)}${jgCarta(11, `<path d="${JG_COPAS}" fill="#dc3a34"/>`, 60, 39)}${jgFicha(66, 75, 16, "url(#b)", "#17408f", "#fff")}${jgFicha(66, 67, 16, "url(#b)", "#17408f", "#fff")}${jgFicha(32, 76, 16, "url(#a)", "#96201b", "#fff")}${jgFicha(33, 68, 16, "url(#a)", "#96201b", "#fff")}${jgFicha(32, 60, 16, "url(#a)", "#96201b", "#fff")}`),
  sudoku: () => jgSvg({ base: ["#f0bd6a", "#cf8f33"], viva: ["#ffd766", "#f2a922"], cel: ["#fff", "#f1e6d2"] }, `${jgChao()}<rect x="10" y="12" width="76" height="76" rx="13" fill="#7d4a0a"/><rect x="10" y="7" width="76" height="76" rx="13" fill="url(#base)"/>${["5", "", "9", "", "7", "", "1", "", "4"].map((n, i) => { const x = 16 + (i % 3) * 22, y = 13 + Math.floor(i / 3) * 22; return `<rect x="${x}" y="${y}" width="20" height="20" rx="4.500" fill="url(#${i === 4 ? "viva" : "cel"})"/>${n ? jgLetra(x + 10, y + 15.4, n, 15.5, i === 4 ? "#5a3300" : "#7a4b0c") : ""}`; }).join("")}`),
  2048: () => jgSvg({ a: ["#fff3dc", "#f3dcb2"], b: ["#ffb26b", "#f28a34"], c: ["#ff9a76", "#e9592f"], d: ["#ffd95e", "#f1ae1c"] }, `${jgChao(48, 90)}${[["2", "a", "#c9a870", "#7c5a24"], ["0", "b", "#b3591a", "#fff"], ["4", "c", "#9c3010", "#fff"], ["8", "d", "#b27807", "#5e3c00"]].map(([n, g, lado, cor], i) => { const x = 11 + (i % 2) * 38, y = 8 + (i >> 1) * 39; return jgBloco(x, y, 35, `url(#${g})`, lado, 8) + jgLetra(x + 17.5, y + 25, n, 23, cor); }).join("")}`),
  termo: () => jgSvg({ v: ["#57d08c", "#1f9a58"], a: ["#ffd766", "#e7a51d"], c: ["#8a93ad", "#586079"] }, `${jgChao(48, 90, 36)}${[["T", "c", "#383e54"], ["E", "a", "#a26d05"], ["R", "c", "#383e54"], ["M", "v", "#0f6637"], ["O", "v", "#0f6637"], ["S", "v", "#0f6637"]].map(([l, g, lado], i) => { const x = 5 + (i % 3) * 30, y = 18 + Math.floor(i / 3) * 33; return jgBloco(x, y, 26, `url(#${g})`, lado) + jgLetra(x + 13, y + 19.500, l, 17.500, g === "a" ? "#553600" : "#fff"); }).join("")}`),
  minado: () => jgSvg({ bomba: ["#7d86a8", "#161a2b", 1], fogo: ["#fff2a8", "#ff8a1f", 1], pav: ["#e9d2a6", "#a37b3d"] }, `${jgChao(44, 88, 28)}<path d="M57 28c4-9 13-13 20-8" fill="none" stroke="url(#pav)" stroke-width="4.500" stroke-linecap="round"/><rect x="47" y="24" width="17" height="12" rx="3.500" fill="#3b415c" transform="rotate(32 55 30)"/><circle cx="43" cy="56" r="29" fill="url(#bomba)"/><ellipse cx="33" cy="43" rx="8.500" ry="5.500" fill="#fff" opacity=".6" transform="rotate(-38 33 43)"/><path d="M79 7l2.600 6.600 6.900-1.700-3.700 6 5.200 4.800-7 .8.600 7-5.600-4.300-5 5-.6-7-7-1.300 5.700-4.100-3-6.400 6.700 2.200z" fill="url(#fogo)"/>`),
  paciencia: () => jgSvg({ carta: ["#fff", "#e6e0ee"], verso: ["#ff93c4", "#c93b80"] }, `${jgChao()}${jgCarta(-22, `<rect x="-13" y="-21" width="26" height="41" rx="3" fill="url(#verso)"/><path d="M0-10l7 10-7 10-7-10z" fill="#fff" opacity=".55"/>`, 30, 48)}${jgCarta(-3, `<path d="${JG_ESPADAS}" fill="#23283d"/>`, 47, 45)}${jgCarta(16, `${jgLetra(-9.500, -11, "A", 13, "#dc3a34")}<path d="${JG_COPAS}" fill="#dc3a34" transform="translate(0 3)"/>`, 65, 49)}`),
};
const jgControle = (lado) => `<span class="jg-controle">${uImagem(jgSvg({ corpo: ["#ff9ccb", "#c93b80"], brilho: ["#ffd1e6", "#ff9ccb"], tecla: ["#5b2141", "#36102a"] }, `<ellipse cx="80" cy="136" rx="52" ry="7" opacity=".18"/><path d="M52 47h56c21 0 37 12 41 32l7 33c3 14-6 24-18 24-8 0-14-4-19-11l-10-14H51l-10 14c-5 7-11 11-19 11-12 0-21-10-18-24l7-33c4-20 20-32 41-32z" fill="#7e1f4e"/><path d="M52 40h56c21 0 37 12 41 32l7 33c3 14-6 24-18 24-8 0-14-4-19-11l-10-14H51l-10 14c-5 7-11 11-19 11-12 0-21-10-18-24l7-33c4-20 20-32 41-32z" fill="url(#corpo)"/><path d="M52 43h56c17 0 31 8 37 22-8-9-20-14-37-14H52c-17 0-29 5-37 14 6-14 20-22 37-22z" fill="url(#brilho)" opacity=".8"/><path d="M48 58h12v10h10v12H60v10H48V80H38V68h10z" fill="url(#tecla)" stroke="url(#tecla)" stroke-width="4" stroke-linejoin="round"/><circle cx="110" cy="62" r="7" fill="#ffd45e"/><circle cx="110" cy="88" r="7" fill="#7fe0ae"/><circle cx="97" cy="75" r="7" fill="#8fc4ff"/><circle cx="123" cy="75" r="7" fill="#fff"/>`, 160), lado)}</span>`;

/** Os nove do Lume: nome, cor cheia no Colorido, a linha de quem nunca jogou e o que o placar conta. */
const JG_LUME = {
  xadrez: ["Xadrez", "roxo", "Contra o computador", "vence"], damas: ["Damas", "vermelho", "Contra o computador", "vence"], geoguessr: ["GeoGuessr", "azul", "Adivinha o lugar"],
  poker: ["Pôquer de fichas", "verde", "Fichas de brincadeira"], sudoku: ["Sudoku", "dourado", "Do começo ao fim", "vence"], 2048: ["2048", "laranja", "Junta os números", "recorde"],
  termo: ["Termo", "ciano", "A palavra do dia", "vence"], minado: ["Campo minado", "grafite", "Sem pisar na bomba", "vence"], paciencia: ["Paciência", "rosa", "Ainda aprendendo"],
};
const JG_ORDEM_LUME = ["xadrez", "damas", "geoguessr", "poker", "sudoku", "2048", "termo", "minado", "paciencia"];

// ── pintar sem piscar ──
/** Só troca o pedaço que mudou; as capas entram depois, da memória. */
function jgPintar(id, html) {
  if (jg.pintado[id] === html) return;
  jg.pintado[id] = html;
  const el = jgEl(id);
  // A barra que acabou de deslizar já está certa: refazê-la cortaria o movimento no meio.
  if (el.dataset.fica) { delete el.dataset.fica; return; }
  const foco = el.contains(document.activeElement) ? document.activeElement : null;
  const chave = foco?.dataset.seg ? `[data-seg][data-v="${foco.dataset.v}"]` : foco?.dataset.jg ? `[data-jg="${foco.dataset.jg}"]${foco.dataset.id ? `[data-id="${CSS.escape(foco.dataset.id)}"]` : ""}` : "";
  el.innerHTML = html;
  if (chave) el.querySelector(chave)?.focus({ preventScroll: true });
  jgVestir(el);
}
const jgCapa = (j, cls = "") => `<span class="jg-capa ${cls}" data-capa="${escHtml(j.id)}" data-nome="${escHtml(j.nome)}"></span>`;
/** Capa só é pedida quando está chegando perto da tela: quem tem centenas de jogos não espera por todas. */
const jgPerto = new IntersectionObserver((l) => {
  for (const { isIntersecting, target } of l) if (isIntersecting) {
    jgPerto.unobserve(target);
    const id = target.dataset.capa;
    if (!jg.capas.has(id)) { jg.capas.set(id, null); jgFila.push(id); jgAndarFila(); }
  }
}, { rootMargin: "400px" });
/** Põe a capa em cada lugar da tela; a que falta é pedida ao PC. */
function jgVestir(raiz) {
  for (const el of raiz.querySelectorAll("[data-capa]")) {
    const id = el.dataset.capa, c = jg.capas.get(id);
    if (!jg.capas.has(id)) jgPerto.observe(el);
    if (!c) { el.classList.add("espera"); continue; }
    el.classList.remove("espera");
    if (el.dataset.cores !== undefined) el.style.cssText = jgCores(c.cores);
    if (el.classList.contains("jg-fundo")) continue;
    el.innerHTML = c.base64 ? `<img src="data:${c.mime};base64,${c.base64}" alt="">` : `<span class="jg-sem" style="${jgCores(c.cores)}">${jgControle(96)}<b>${escHtml(el.dataset.nome)}</b></span>`;
  }
}
const jgFila = []; let jgPedindo = 0;
function jgAndarFila() {
  while (jgPedindo < 4 && jgFila.length) {
    const id = jgFila.shift(); jgPedindo++;
    jgRpc("jogos.capa", { id }).catch(() => null).then((c) => {
      jgPedindo--; jg.capas.set(id, c ?? { base64: null, cores: [] });
      for (const el of document.querySelectorAll(`[data-capa="${CSS.escape(id)}"]`)) jgVestir(el.parentElement);
      jgAndarFila();
    });
  }
}
const jgVazio = (desenho, titulo, texto, botao = "") => `<div class="jg-vazio">${desenho}<b>${titulo}</b><p>${texto}</p>${botao}</div>`;

// ── o destaque ──
/** O jogo dele que está no topo; undefined quando quem está lá é o de graça. */
const jgNoTopo = () => (jg.r.destaque?.tipo === "gratis" ? undefined : jg.r.jogos.find((j) => j.id === jg.r.destaque?.id) ?? jg.r.jogos.find((j) => !j.escondido));
function jgDestaque() {
  const r = jg.r, d = r.destaque, g = d?.tipo === "gratis" ? d.jogo : null, j = jgNoTopo();
  if (g) return `<div class="jg-heroi gratis" style="${jgCores(["#C93B80", "#6B43D8", "#2F6BDD"])}"><div class="jg-luz"></div><div class="jg-txt"><small>De graça até ${escHtml(jgAte(g.fim))}</small><h1>${escHtml(g.nome)}</h1><p>${g.de ? `Custa <b>${jgReais(g.de)}</b> nos outros dias` : "Fica seu para sempre"}</p><button class="u-btn acao jg-grande" data-jg="link" data-url="${escHtml(g.url)}">${ico("gift")}Pegar o jogo</button></div>${jgFoto(g.imagem, "jg-cartaz")}</div>`;
  if (!j) return `<div class="jg-heroi nada">${jgVazio(jgControle(132), "Nenhum jogo por aqui ainda", "Instale um pela Steam, Epic, Xbox ou Riot e ele aparece sozinho.", `<button class="u-btn acao jg-grande" data-jg="denovo">${ico("refresh-cw")}Procurar de novo</button>`)}</div>`;
  const agora = d?.tipo === "jogando", ms = r.jogando?.ms ?? 0;
  const linha = agora ? `<b>${jgTempo(ms)}</b> nesta partida` : j.semana ? `<b>${jgTempo(j.semana)}</b> esta semana` : j.total ? `<b>${jgTempo(j.total)}</b> no total` : j.ultimaVez ? `Você jogou <b>${jgQuando(j.ultimaVez)}</b>` : "Ainda não jogado";
  const botao = agora || j.aberto ? `<button class="u-btn acao jg-grande" data-jg="ficha" data-id="${escHtml(j.id)}">${ico("clock")}Ver o tempo</button>` : `<button class="u-btn acao jg-grande" data-jg="jogar" data-id="${escHtml(j.id)}">${ico("play")}Jogar</button>`;
  return `<div class="jg-heroi jg-fundo" data-capa="${escHtml(j.id)}" data-cores><div class="jg-luz"></div><div class="jg-txt"><small>${agora ? `<i class="jg-vivo"></i>Jogando agora` : d ? "Último jogado" : "Pronto para jogar"}</small><h1>${escHtml(j.nome)}</h1><p>${linha}</p>${botao}</div><button class="jg-abre" data-jg="ficha" data-id="${escHtml(j.id)}" aria-label="Ficha de ${escHtml(j.nome)}">${jgCapa(j)}</button></div>`;
}
const jgFoto = (url, cls = "") => `<span class="jg-foto ${cls}">${jgControle(72)}${url ? `<img src="${escHtml(url)}" alt="" loading="lazy">` : ""}</span>`;

// ── meus jogos ──
function jgLista() {
  const b = dobrar(jg.busca.trim()), dado = (j) => (jg.ordem === "mais" ? j.total : j.ultimaVez) ?? 0;
  const l = jg.r.jogos.filter((j) => (b ? dobrar(j.nome).includes(b) : j.escondido === jg.escondidos)), topo = jgNoTopo();
  // Poucos cabem de uma vez: o que já está no topo não se repete.
  return (b || jg.escondidos || l.length > JG_POUCOS ? l : l.filter((j) => j !== topo))
    .sort((a, c) => Number(c.favorito) - Number(a.favorito) || dado(c) - dado(a) || a.nome.localeCompare(c.nome, "pt-BR"));
}
const jgDadoDoJogo = (j) => (j.aberto ? "Aberto agora" : jg.ordem === "mais" ? (j.total ? jgTempo(j.total) : "Sem tempo ainda") : j.ultimaVez ? jgMaiuscula(jgQuando(j.ultimaVez)) : "Ainda não jogado");
function jgPintarMeus() {
  const visiveis = jg.r.jogos.filter((j) => !j.escondido), guardados = jg.r.jogos.length - visiveis.length;
  if (jg.escondidos && !guardados) jg.escondidos = false;
  // A lista encolheu e o campo saiu: a busca sai junto, senão ficaria presa.
  if (visiveis.length <= 7) jg.busca = "";
  const n = jg.escondidos ? guardados : visiveis.length, lista = jgLista(), poucos = !jg.busca && lista.length > 0 && n <= JG_POUCOS;
  const antigo = jgEl("meus-topo").querySelector("input"), cursor = antigo?.selectionStart;
  jgPintar("meus-topo", !lista.length && visiveis.length && !jg.busca ? "" : !jg.r.jogos.length ? "" : `<h2>${jg.escondidos ? "Fora da lista" : poucos && lista.length < n ? "Os outros" : "Meus jogos"}${poucos ? "" : `<small>${n}</small>`}</h2>${visiveis.length > 7 ? `<label class="jg-busca">${ico("search")}<input type="search" placeholder="Procurar" aria-label="Procurar nos meus jogos" data-jg="busca"></label>` : ""}${visiveis.length > 3 ? uSeg("Ordem", [["ultimo", "Últimos"], ["mais", "Mais jogados"]], jg.ordem) : ""}`);
  const campo = jgEl("meus-topo").querySelector("input");
  if (campo && campo.value !== jg.busca) campo.value = jg.busca;
  if (campo && campo !== antigo && campo === document.activeElement) campo.setSelectionRange(cursor, cursor);
  const a = jg.r.achados[0];
  jgPintar("achado", !a ? "" : `<div class="jg-cartao jg-achado">${uDesenho("pastas", 52)}<div class="u-cresce"><b>${escHtml(a.nome)} é um jogo?</b><small>${escHtml(a.pasta)}</small></div><button class="u-btn" data-jg="achado-nao" data-id="${escHtml(a.id)}">Não</button><button class="u-btn acao" data-jg="achado-sim" data-id="${escHtml(a.id)}">É um jogo</button></div>`);
  const mostra = jg.todos || jg.busca ? lista : lista.slice(0, JG_DE_UMA_VEZ);
  const um = (j) => `<div class="jg-jogo"><button class="jg-abre" data-jg="ficha" data-id="${escHtml(j.id)}">${jgCapa(j)}<span><b>${escHtml(j.nome)}</b><small>${jgDadoDoJogo(j)}</small></span></button><button class="jg-coracao" data-jg="favorito" data-id="${escHtml(j.id)}" aria-pressed="${j.favorito}" aria-label="Favoritar ${escHtml(j.nome)}">${ico("star")}</button>${poucos ? `<button class="u-btn jg-tocar" data-jg="jogar" data-id="${escHtml(j.id)}"${j.aberto ? " disabled" : ""}>${ico("play")}Jogar</button>` : ""}</div>`;
  const pe = [lista.length > mostra.length ? `<button class="u-btn" data-jg="todos">Ver todos os ${lista.length}</button>` : "", guardados && !jg.busca ? `<button class="u-btn fantasma" data-jg="escondidos">${jg.escondidos ? "Voltar aos meus jogos" : `Fora da lista: ${guardados}`}</button>` : ""].join("");
  jgPintar("meus", !jg.r.jogos.length ? "" : `${lista.length ? `<div class="jg-grade${poucos ? " poucos" : ""}">${mostra.map(um).join("")}</div>` : visiveis.length && !jg.busca ? "" : jg.busca ? jgVazio(uDesenho("alvo", 76), "Nada com esse nome", "Tente só um pedaço do nome.") : jgVazio(jgControle(96), "Tudo fora da lista", "Os jogos que você tirou estão logo abaixo.")}${pe ? `<div class="jg-pe">${pe}</div>` : ""}`);
  jgEl("meus").parentElement.hidden = !lista.length && !guardados && !a && !jg.busca;
}

function jgAbrirFicha(id) {
  const j = jg.r.jogos.find((x) => x.id === id); if (!j) return;
  const dado = (v, r) => `<div><b>${v}</b><small>${r}</small></div>`, desde = jg.r.contaDesde;
  uFolha({
    titulo: j.nome, larga: true,
    html: `<div class="jg-ficha">${jgCapa(j)}<div><div class="jg-numero"><b>${j.total ? jgTempo(j.total) : "Sem tempo ainda"}</b><small>${j.total ? "de jogo" : "Conta a partir da próxima vez"}${desde && j.total ? `, desde ${jgData(desde)}` : ""}</small></div>
      <div class="jg-dados">${dado(j.semana ? jgTempo(j.semana) : "Nada", "esta semana")}${dado(j.ultimaVez ? jgMaiuscula(jgQuando(j.ultimaVez)) : "Nunca", "última vez")}${dado(j.bytes ? jgEspaco(j.bytes) : "Não sei", "no disco")}${dado(JG_LOJA[j.loja] ?? "Neste PC", "de onde veio")}</div>
      <button class="u-btn acao jg-grande" data-f="jogar"${j.aberto ? " disabled" : ""}>${j.aberto ? "Aberto agora" : `${ico("play")}Jogar`}</button>
      <div class="jg-tres"><button class="u-btn" data-f="favorito">${ico("star")}${j.favorito ? "Desfavoritar" : "Favoritar"}</button><button class="u-btn" data-f="pasta">${ico("folder")}Abrir a pasta</button><button class="u-btn" data-f="esconder">${ico(j.escondido ? "eye" : "eye-off")}${j.escondido ? "Pôr na lista" : "Tirar da lista"}</button></div></div></div>`,
    aoAbrir(el, fechar) {
      jgVestir(el);
      el.addEventListener("click", (e) => {
        const f = e.target.closest("[data-f]")?.dataset.f; if (!f) return;
        if (f === "jogar") { fechar(); void jgJogar(id); }
        else if (f === "pasta") void jgFazer(() => jgRpc("jogos.abrirPasta", { id }));
        else { fechar(); void jgMarcar(id, f === "favorito" ? { favorito: !j.favorito } : { escondido: !j.escondido }); if (f === "esconder" && !j.escondido) showToast("Saiu da lista. O jogo continua instalado."); }
      });
    },
  });
}

// ── com o Lume ──
function jgPlacar(id) {
  const p = jg.placares[id], conta = JG_LUME[id][3];
  if (!p) return JG_LUME[id][2];
  if (conta === "recorde") return p.recorde ? `Recorde: ${p.recorde}` : jgPlural(p.partidas, "partida", "partidas");
  return conta === "vence" ? `Ganhou ${p.vitorias} de ${p.partidas}` : jgPlural(p.partidas, "partida", "partidas");
}
function jgPintarLume() {
  const l = jg.lume, espera = l?.confirma || l?.pergunta, falhou = !l?.trabalhando && jg.meuPedido && l?.pedido === jg.meuPedido && l.fim && l.fim.fim !== "feito" ? l.fim.texto : "";
  const cartao = (sinal, titulo, linha, botoes) => `<div class="jg-cartao jg-agora" role="status">${sinal}<div class="u-cresce"><b>${escHtml(titulo)}</b><small>${escHtml(linha)}</small></div>${botoes}</div>`;
  jgPintar("lume-agora", falhou ? cartao("", "O Lume parou", falhou, `<button class="u-btn" data-jg="lume-ok">Fechar</button>`) : !l?.trabalhando ? ""
    : cartao(`<i class="jg-vivo"></i>`, espera || l.pedido || "O Lume está jogando", espera ? "O Lume está esperando a sua resposta." : l.agora || "Mexer no mouse faz ele parar.", `<button class="u-btn${espera ? " acao" : ""}" data-jg="lume-ver">${espera ? "Responder" : "Ver"}</button><button class="u-btn perigo" data-jg="lume-parar">Parar</button>`));
  jgPintar("lume", JG_ORDEM_LUME.map((id) => `<button class="jg-lume" data-jg="lume" data-id="${id}" style="--cor:var(--cheia-${JG_LUME[id][1]})">${uImagem(JG_DESENHOS[id](), 76)}<span><b>${JG_LUME[id][0]}</b><small>${jgPlacar(id)}</small></span></button>`).join(""));
}
function jgAbrirLume(id) {
  const [nome, cor] = JG_LUME[id], p = jg.placares[id], temForca = id === "xadrez" || id === "damas"; let forca = "normal";
  uFolha({
    titulo: `${nome} com o Lume`,
    html: `<div class="jg-lume-ficha"><div class="jg-palco" style="--cor:var(--cheia-${cor})">${uImagem(JG_DESENHOS[id](), 128)}</div><div class="jg-numero"><b>${jgPlacar(id).replace("Ganhou", "O Lume ganhou")}</b><small>${p ? `${jgMaiuscula(jgQuando(p.ultima.em))}: ${escHtml(p.ultima.texto)}` : "Ele joga na tela, e você assiste."}</small></div>
      ${temForca ? `<div class="jg-forca"><span>Adversário</span>${uSeg("Força", [["facil", "Fácil"], ["normal", "Normal"]], forca)}</div>` : ""}
      <button class="u-btn acao jg-grande" data-f="jogar">${ico("play")}Ver o Lume jogar</button>${id === "paciencia" ? "" : `<button class="u-btn jg-grande" data-f="ensinar">${ico("book-open")}Me ensina</button>`}<small class="jg-nota">Ele usa o seu mouse. Mexa nele para parar.</small></div>`,
    aoAbrir(el, fechar) {
      el.addEventListener("click", (e) => {
        const s = e.target.closest("[data-v]"); if (s) { forca = s.dataset.v; uDeslizar(s); return; }
        const f = e.target.closest("[data-f]")?.dataset.f; if (!f) return;
        fechar();
        void jgFazer(async () => { const r = await jgRpc("jogos.jogarComLume", { jogo: id, ensinar: f === "ensinar", facil: temForca && forca === "facil" }); jg.meuPedido = r.pedido; showToast("O Lume vai começar. Solte o mouse."); jgSeguirLume(); });
      });
    },
  });
}
/** Enquanto ele joga, o andamento de 2 em 2 segundos; no fim, o placar novo. */
function jgSeguirLume() {
  clearTimeout(jg.lumeRelogio);
  const minha = ++jg.lumeVez, olhar = async () => {
    const antes = jg.lume?.trabalhando, l = await jgRpc("lume.estado").catch(() => null);
    if (minha !== jg.lumeVez) return; // outro clique já recomeçou a olhar
    jg.lume = l;
    if (antes && !jg.lume?.trabalhando) jg.placares = (await jgRpc("jogos.placarDoLume").catch(() => null))?.placares ?? jg.placares;
    jgPintarLume();
    if (jg.lume?.trabalhando && layoutEl.dataset.view === "jogos") jg.lumeRelogio = setTimeout(olhar, 2000);
  };
  jg.lumeRelogio = setTimeout(olhar, 300);
}

// ── promoções e grátis ──
const jgNaSteam = (x) => (x.appid ? `https://store.steampowered.com/app/${x.appid}/` : `https://store.steampowered.com/search/?term=${encodeURIComponent(x.nome)}`);
const jgAmei = (appid) => !!appid && jg.r.desejos.some((d) => d.appid === appid);
const jgCoracao = (x) => (x.appid ? `<button class="jg-coracao" data-jg="desejo" data-id="${x.appid}" aria-pressed="${jgAmei(x.appid)}" aria-label="${jgAmei(x.appid) ? `Tirar ${escHtml(x.nome)} da minha lista` : `Pôr ${escHtml(x.nome)} na minha lista`}">${ico("heart")}</button>` : "");
const jgOferta = ({ url, imagem, nome, preco, de, selo, linha, coracao = "", pe = "" }) => `<div class="jg-cartao jg-oferta"><button class="jg-abre" data-jg="link" data-url="${escHtml(url)}">${jgFoto(imagem)}<span><b>${escHtml(nome)}</b>${preco ? `<span class="jg-preco"><strong>${preco}</strong>${de ? `<s>${jgReais(de)}</s>` : ""}${selo ? `<em>${selo}</em>` : ""}</span>` : ""}${linha ? `<small>${linha}</small>` : ""}</span></button>${coracao}${pe}</div>`;
function jgPintarOfertas() {
  const o = jg.r.ofertas, d = jg.r.destaque, noTopo = d?.tipo === "gratis" ? d.jogo.nome : null, gratis = [...o.gratis.filter((g) => g.nome !== noTopo), ...o.emBreve], qual = jg.oferta || (o.gratis.length || !o.promocoes.length ? "gratis" : "promo");
  jgPintar("loja-topo", `<h2>Promoções e grátis</h2>${uSeg("Ofertas", [["gratis", "De graça"], ["promo", "Promoções"], ["lista", "Minha lista"]], qual)}`);
  const semRede = !jg.buscandoOfertas && o.velha, denovo = `<button class="u-btn" data-jg="ofertas">${ico("refresh-cw")}Tentar de novo</button>`;
  jgPintar("loja-aviso", semRede && o.em && qual !== "lista" ? `<div class="jg-cartao jg-aviso">${uDesenho("globo", 40)}<div class="u-cresce"><b>Sem falar com as lojas</b><small>Preços vistos ${jgQuando(o.em)}.</small></div>${denovo}</div>` : "");
  const fora = jgVazio(uDesenho("globo", 84), "Sem internet agora", "As ofertas voltam quando a conexão voltar.", denovo);
  let html;
  if (qual === "lista") {
    const l = jg.r.desejos;
    html = l.length ? `<div class="jg-ofertas">${l.map((d) => jgOferta({ url: jgNaSteam(d), imagem: d.imagem, nome: d.nome, preco: d.preco === null ? "Sem preço" : jgReais(d.preco), de: d.desconto ? d.de : null, selo: d.desconto ? `-${d.desconto}%` : "", coracao: jgCoracao(d), pe: `<button class="jg-alvo" data-jg="alvo" data-id="${d.appid}">${ico("bell")}<span>${d.alvo === null ? "Avisar em qualquer desconto" : `Avisar em ${jgReais(d.alvo)}`}</span></button>` })).join("")}</div><div class="jg-pe"><button class="u-btn" data-jg="procurar">${ico("search")}Procurar outro jogo</button></div>`
      : jgVazio(uDesenho("coracao", 84), "Sua lista está vazia", "Toque no coração de um jogo e eu aviso quando ele baixar.", `<button class="u-btn acao" data-jg="procurar">${ico("search")}Procurar um jogo</button>`);
  } else if (o.em === null) html = semRede ? fora : `<div class="jg-ofertas">${`<div class="jg-cartao jg-oferta espera"><span class="jg-foto"></span><i></i><i></i></div>`.repeat(3)}</div>`;
  else if (qual === "gratis") {
    html = gratis.length ? `<div class="jg-ofertas largas">${gratis.map((g) => { const ja = o.gratis.includes(g); return jgOferta({ url: g.url, imagem: g.imagem, nome: g.surpresa ? "Presente surpresa" : g.nome, preco: ja ? "De graça" : "", de: g.de, linha: ja ? `Até ${jgAte(g.fim)}` : `De graça a partir de ${jgAte(g.inicio)}` }); }).join("")}</div>` : jgVazio(uDesenho("sacola", 84), noTopo ? "Só o do topo por enquanto" : "Nada de graça hoje", "A Epic troca o jogo da semana na quinta.");
  } else {
    const l = o.promocoes, mostra = jg.maisOfertas ? l : l.slice(0, 9);
    html = l.length ? `<div class="jg-ofertas">${mostra.map((x) => jgOferta({ url: jgNaSteam(x), imagem: x.imagem, nome: x.nome, preco: jgReais(x.preco), de: x.de, selo: `-${x.desconto}%`, linha: x.ate ? `Até ${jgAte(x.ate)}` : "", coracao: jgCoracao(x) })).join("")}</div>${l.length > mostra.length ? `<div class="jg-pe"><button class="u-btn" data-jg="mais-ofertas">Ver todas as ${l.length}</button></div>` : ""}` : jgVazio(uDesenho("sacola", 84), "Nenhuma promoção boa agora", "Volte mais tarde.");
  }
  jgPintar("loja", html);
}
async function jgDesejar(appid, nome) {
  const tira = jgAmei(appid);
  await jgFazer(async () => {
    jg.r.desejos = (await jgRpc(tira ? "jogos.tirarDesejo" : "jogos.desejar", { appid })).desejos;
    showToast(tira ? "Saiu da sua lista." : `${nome || "O jogo"} entrou na sua lista. Aviso quando baixar.`);
    jgPintarOfertas();
  });
}
async function jgMudarAlvo(appid) {
  const d = jg.r.desejos.find((x) => x.appid === appid), t = await uPedir("Avisar quando custar até", { valor: d?.alvo ? String(d.alvo).replace(".", ",") : "", max: 8, vazioVale: true, ok: "Guardar" });
  if (t === null) return;
  const alvo = jgAlvo(t);
  if (alvo !== null && !(alvo > 0)) { showToast("Escreva só o valor, como 50.", true); return; }
  await jgFazer(async () => { jg.r.desejos = (await jgRpc("jogos.desejar", { appid, alvo })).desejos; jgPintarOfertas(); });
}
function jgProcurarNaLoja() {
  uFolha({
    titulo: "Procurar um jogo", html: `<label class="jg-busca">${ico("search")}<input type="search" placeholder="Nome do jogo" maxlength="60"></label><div class="jg-achados"></div>`,
    aoAbrir(el) {
      const campo = el.querySelector("input"), saida = el.querySelector(".jg-achados"); let vez = 0, achou = [];
      const pinta = () => { saida.innerHTML = achou.map((x) => `<div class="jg-linha">${jgFoto(x.imagem)}<span class="u-cresce"><b>${escHtml(x.nome)}</b><small>${x.preco === null ? "Sem preço" : jgReais(x.preco)}</small></span>${jgCoracao(x)}</div>`).join(""); };
      const diz = (t) => { saida.innerHTML = `<p class="jg-nota">${t}</p>`; };
      diz("O preço vem da Steam.");
      campo.addEventListener("input", () => {
        const minha = ++vez, termo = campo.value.trim(); if (termo.length < 2) { achou = []; diz("O preço vem da Steam."); return; }
        setTimeout(async () => {
          if (minha !== vez) return;
          diz("Procurando…");
          try { const r = await jgRpc("jogos.buscar", { termo }); if (minha !== vez) return; achou = r.jogos.slice(0, 6); if (achou.length) pinta(); else diz("Não achei nenhum com esse nome."); }
          catch { if (minha === vez) diz("Não consegui falar com a Steam. Tente de novo."); }
        }, 400);
      });
      saida.addEventListener("click", async (e) => { const b = e.target.closest("[data-jg='desejo']"); if (b) { await jgDesejar(Number(b.dataset.id), achou.find((x) => x.appid === Number(b.dataset.id))?.nome); pinta(); } });
    },
  });
}

// ── ações ──
async function jgFazer(f) { try { return await f(); } catch (e) { showToast(e.message, true); return undefined; } }
const jgJogar = (id) => jgFazer(async () => { const r = await jgRpc("jogos.abrir", { id }); showToast(`Abrindo ${r.nome}.`); setTimeout(jgAtualizar, 15_000); });
const jgMarcar = (id, muda) => jgFazer(async () => { jg.r = await jgRpc("jogos.marcar", { id, ...muda }); jgPintarTudo(); });
/** "Ver todos" some ao ser apertado: o foco vai para o primeiro que apareceu. */
const jgFocar = (id, n) => jgEl(id).querySelectorAll(".jg-abre")[n]?.focus();
/** A barra de cima de uma parte: Ordem ou Ofertas. */
function jgEscolher(b) {
  uDeslizar(b);
  if (b.dataset.seg === "Ordem") { jg.ordem = b.dataset.v; try { localStorage.setItem("jogosOrdem", jg.ordem); } catch { /* sem guardar */ } }
  else { jg.oferta = b.dataset.v; jg.maisOfertas = false; }
  const topo = b.closest(".jg-cabeca"); topo.dataset.fica = "1";
  (topo.id === "jg-loja-topo" ? jgPintarOfertas : jgPintarMeus)();
  delete topo.dataset.fica;
}
const JG_ACOES = {
  jogar: (b) => jgJogar(b.dataset.id), ficha: (b) => jgAbrirFicha(b.dataset.id), link: (b) => window.nx.abrirLink(b.dataset.url),
  favorito: (b) => jgMarcar(b.dataset.id, { favorito: b.getAttribute("aria-pressed") !== "true" }),
  todos: () => { jg.todos = true; jgPintarMeus(); jgFocar("meus", JG_DE_UMA_VEZ); }, escondidos: () => { jg.escondidos = !jg.escondidos; jgPintarMeus(); },
  denovo: () => carregarAbaJogos(), "mais-ofertas": () => { jg.maisOfertas = true; jgPintarOfertas(); jgFocar("loja", 9); },
  "achado-sim": (b) => jgFazer(async () => { jg.r = await jgRpc("jogos.confirmarAchado", { id: b.dataset.id, sim: true }); jgPintarTudo(); }),
  "achado-nao": (b) => jgFazer(async () => { jg.r = await jgRpc("jogos.confirmarAchado", { id: b.dataset.id, sim: false }); jgPintarTudo(); }),
  lume: (b) => jgAbrirLume(b.dataset.id), "lume-ver": () => window.nx.abrirLume(), "lume-ok": () => { jg.meuPedido = ""; jgPintarLume(); }, "lume-parar": () => jgFazer(async () => { await jgRpc("lume.parar"); jgSeguirLume(); }),
  desejo: (b) => jgDesejar(Number(b.dataset.id), b.parentElement.querySelector("b")?.textContent), alvo: (b) => jgMudarAlvo(Number(b.dataset.id)), procurar: () => jgProcurarNaLoja(), ofertas: () => jgBuscarOfertas(true),
};
jgCorpo.addEventListener("click", (e) => { const b = e.target.closest("[data-jg], [data-seg]"); if (b?.dataset.seg) jgEscolher(b); else if (b) JG_ACOES[b.dataset.jg]?.(b); });
jgCorpo.addEventListener("input", (e) => { if (!e.target.closest("#jg-meus-topo")) return; jg.busca = e.target.value; jgPintarMeus(); });
// Imagem de loja que não chega some e deixa o desenho do lugar.
document.addEventListener("error", (e) => { if (e.target.closest?.(".jg-foto")) e.target.remove(); }, true);

// ── carregar ──
function jgPintarTudo() { jgPintar("topo", jgDestaque()); jgPintarMeus(); jgPintarLume(); jgPintarOfertas(); }
async function jgAtualizar() {
  if (layoutEl.dataset.view !== "jogos" || document.hidden) return;
  try { jg.r = await jgRpc("jogos.estado"); jgPintarTudo(); } catch { /* fica o que já está na tela */ }
}
async function jgBuscarOfertas(denovo = false) {
  if (jg.buscandoOfertas) return;
  jg.buscandoOfertas = true; if (denovo && jg.r.ofertas.em === null) jgPintarOfertas();
  const o = await jgRpc("jogos.ofertas", denovo ? { denovo } : {}).catch(() => null);
  jg.buscandoOfertas = false; jg.r.ofertas = o ?? { ...jg.r.ofertas, velha: true };
  jgPintarOfertas(); if (denovo && jg.r.ofertas.velha) showToast("Ainda sem falar com as lojas.", true);
}
async function carregarAbaJogos() {
  if (!jgEl("topo")) jgCorpo.innerHTML = `<div id="jg-topo"></div><section><div id="jg-meus-topo" class="jg-cabeca"></div><div id="jg-achado"></div><div id="jg-meus"></div></section><section id="jg-parte-lume"><div class="jg-cabeca"><h2>Jogar com o Lume</h2></div><div id="jg-lume-agora"></div><div id="jg-lume"></div></section><section><div id="jg-loja-topo" class="jg-cabeca"></div><div id="jg-loja-aviso"></div><div id="jg-loja"></div></section>`;
  jgCorpo.classList.toggle("carregando", !jg.r);
  if (!jg.r) jgPintar("topo", `<div class="jg-heroi espera"><div class="jg-txt"><small>Vendo os seus jogos…</small><i></i><i></i></div><span class="jg-capa"></span></div><div class="jg-ossos espera"><i></i><i></i><i></i></div>`);
  try { jg.r = await jgRpc("jogos.estado"); }
  catch { if (!jg.r) { jgPintar("topo", `<div class="jg-heroi nada">${jgVazio(jgControle(132), "Não consegui ver os seus jogos", "Pode ser só uma demora do PC.", `<button class="u-btn acao jg-grande" data-jg="denovo">${ico("refresh-cw")}Tentar de novo</button>`)}</div>`); return; } }
  jgCorpo.classList.remove("carregando");
  // Quem ainda não tinha capa pode ter agora.
  for (const [id, c] of jg.capas) if (c && !c.base64) jg.capas.delete(id);
  jgPintarTudo();
  jgRpc("jogos.placarDoLume").then((r) => { jg.placares = r?.placares ?? {}; jgPintarLume(); }, () => {});
  jgSeguirLume(); void jgBuscarOfertas();
  // Na primeira vez as pastas ainda estão sendo olhadas por trás.
  setTimeout(jgAtualizar, 5000);
}
setInterval(jgAtualizar, 30_000);
