// dashboard/js/temas.js — THEMES, applyTheme, amostras, fundo.
//
// Era um trecho do <script> único do dashboard.html (bloco 76). Scripts clássicos, não
// módulos: o escopo global é um só, e a ORDEM dos <script> no HTML é a ordem em que o
// código estava. Função declarada aqui pode ser chamada de qualquer arquivo em tempo de
// execução; chamada SÍNCRONA no nível do arquivo só pode apontar para arquivo anterior.

// ─────────────────────────────────────────────────
// THEME SYSTEM
// ─────────────────────────────────────────────────
// 12/11: a tabela THEMES mora em temas-paleta.js (o Lume usa as mesmas cores).

// 21/12: "Dark" passou a se chamar Noite na tela: o escuro chapado agora é o Básico.
const NOME_DO_ESTILO = { basico: "Básico", dark: "Noite", glass: "Soft Glass", stark: "Stark" };
/** Automático, claro ou escuro: só o Básico tem os dois. */
const pcClaro = window.matchMedia("(prefers-color-scheme: light)");
let modoDoTema = "auto";
pcClaro.addEventListener("change", () => { if (modoDoTema === "auto") applyTheme(currentTheme); });

/** Todas as famílias existentes, para limpar a classe anterior sem adivinhação. */
const THEME_FAMILIES = ["ely"];

const FALLBACK_THEME = "dark-elisio";

/**
 * 🔴 Temas que saíram, mas cuja escolha ficou gravada em disco.
 *
 * Sem esta tabela, um id antigo faria `THEMES[id]` devolver undefined, `p.purple` estourar e
 * **o JS do dashboard inteiro morrer na abertura** — janela em branco, sem erro visível.
 */
const TEMAS_APOSENTADOS = {
  default: "dark-elisio", ocean: "dark-mare", ember: "dark-crepusculo", forest: "dark-elisio",
  ely: "dark-elisio", "ely-dusk": "dark-crepusculo", "ely-ether": "dark-mare",
  lg: "glass-crepusculo", "lg-tide": "glass-mare", "lg-amber": "glass-elisio",
  renascenca: "dark-elisio", "renascenca-veneza": "dark-mare", "renascenca-roma": "dark-crepusculo",
  minimal: "dark-mare", dark: "dark-elisio", glass: "glass-crepusculo",
};

let currentTheme = FALLBACK_THEME;

/**
 * Converte "#6d4aff" em "109,74,255".
 *
 * As variáveis `--purple-rgb`/`--cyan-rgb` existem porque `rgba()` precisa dos
 * componentes separados para receber alfa. Valor não-hex devolve null e a variável não é mexida.
 */
function hexToRgbList(hex) {
  const m = /^#?([0-9a-f]{6})$/i.exec(String(hex).trim());
  if (!m) return null;
  const n = parseInt(m[1], 16);
  return `${(n >> 16) & 255},${(n >> 8) & 255},${n & 255}`;
}

function getThemeColor(varName) {
  return getComputedStyle(document.documentElement).getPropertyValue(varName).trim();
}

function applyTheme(id) {
  // Tema aposentado é traduzido e REGRAVADO, para o disco parar de carregar um id morto.
  if (TEMAS_APOSENTADOS[id]) {
    const novo = TEMAS_APOSENTADOS[id];
    console.log(`[tema] "${id}" saiu; usando "${novo}".`);
    window.nx?.setConfig({ theme: novo }).catch(() => {});
    id = novo;
  }

  const t = THEMES[id] ? id : FALLBACK_THEME;
  const claro = !!THEMES[t].claro && (modoDoTema === "claro" || (modoDoTema === "auto" && pcClaro.matches));
  const p = claro ? THEMES[t].claro : THEMES[t];
  currentTheme = t;
  const root = document.documentElement.style;
  root.setProperty("--purple", p.purple);
  root.setProperty("--purple-bright", p.purpleBright);
  root.setProperty("--cyan", p.cyan);
  root.setProperty("--cyan-dark", p.cyanDark);
  root.setProperty("--bg", p.bg);
  root.setProperty("--surface", p.surface);
  root.setProperty("--surface2", p.surface2);
  // A tinta do vidro sai da PALETA do tema, nunca de branco puro: branco puro é o "leitoso".
  root.setProperty("--glass-ink", p.glassInk);

  const purpleRgb = hexToRgbList(p.purple);
  const cyanRgb   = hexToRgbList(p.cyan);
  if (purpleRgb) root.setProperty("--purple-rgb", purpleRgb);
  if (cyanRgb)   root.setProperty("--cyan-rgb", cyanRgb);

  for (let i = 0; i < 3; i++) root.setProperty(`--blob-${i + 1}`, p.blobs[i]);
  if (p.shaft) root.setProperty("--shaft", p.shaft);
  else root.removeProperty("--shaft");

  for (const fam of THEME_FAMILIES) {
    document.body.classList.toggle(`theme-${fam}`, fam === p.family);
  }
  document.body.classList.toggle("theme-stark", !!p.stark);
  document.body.classList.toggle("theme-gl", !!p.gl);
  document.body.classList.toggle("theme-basico", !!p.basico);
  document.body.classList.toggle("theme-claro", claro);
  // Classe comum: só o que é movimento — molas, entradas, a camada de manchas.
  document.body.classList.add("theme-rich");

  renderThemeSwatches();
}

// ── Fundo (30/10): o animado do tema, um papel colorido ou uma imagem do dono ──
const PAPEIS = { nebulosa: "Nebulosa", "por-do-sol": "Pôr do sol", oceano: "Oceano" };
let fundoAtual = { tipo: "animado" };

function lerFundoDash(bruto) {
  try {
    const f = JSON.parse(bruto || "");
    if (f?.tipo === "papel" && PAPEIS[f.id]) return f;
    if (f?.tipo === "imagem" && typeof f.uri === "string" && f.uri.startsWith("file:")) return f;
  } catch { /* cai no animado */ }
  return { tipo: "animado" };
}

function aplicarFundo(bruto) {
  fundoAtual = lerFundoDash(bruto);
  const html = document.documentElement;
  for (const id of Object.keys(PAPEIS)) html.classList.toggle(`fundo-papel-${id}`, fundoAtual.tipo === "papel" && fundoAtual.id === id);
  html.classList.toggle("fundo-imagem", fundoAtual.tipo === "imagem");
  document.body.classList.toggle("fundo-proprio", fundoAtual.tipo !== "animado");
  if (fundoAtual.tipo === "imagem") html.style.setProperty("--fundo-img", `url("${fundoAtual.uri.replace(/"/g, "%22")}")`);
  else html.style.removeProperty("--fundo-img");
}

function gravarFundo(f) {
  const bruto = JSON.stringify(f);
  aplicarFundo(bruto);
  cfgAtual.fundoDash = bruto;
  window.nx.setConfig({ fundoDash: bruto }).catch(() => showToast("Não consegui salvar.", true));
  renderThemeSwatches();
}

// ── O design de cada lugar (24/12): muda só a aparência, as funções são as mesmas ──
const LUGARES_DO_PC = [["designInicio", "Início", ["basico", "colorido"], "colorido"], ["designCentral", "Central de controle", ["basico", "colorido"], "colorido"], ["designIcones", "Resto do app", ["basico", "colorido"], null], ["lumeDesign", "Lume", ["galatico", "basico", "colorido"], "galatico"]];
const NOME_DO_DESIGN = { basico: "Básico", colorido: "Colorido", galatico: "Galático" };
const designDe = (chave) => { const l = LUGARES_DO_PC.find(([c]) => c === chave); return l[2].includes(cfgAtual?.[chave]) ? cfgAtual[chave] : l[3] ?? designDe("designInicio"); };

function aplicarDesigns() {
  document.body.classList.toggle("inicio-basico", designDe("designInicio") === "basico");
  document.body.classList.toggle("central-basico", designDe("designCentral") === "basico");
  document.body.classList.toggle("icones-coloridos", designDe("designIcones") === "colorido");
}
async function escolherDesigns(patch) {
  Object.assign(cfgAtual, patch);
  aplicarDesigns();
  document.querySelectorAll(".design-lugares").forEach(desenharDesigns);
  desenharHub();
  await window.nx.setConfig(patch).catch(() => showToast("Não consegui salvar."));
}
const miniDoLugar = (chave) => (chave === "lumeDesign" ? `<span class="mini-cap">${SETA_DO_LUME}<i></i><b></b></span>`
  : chave === "designIcones" ? `<span class="mini-icones">${["home", "music", "bell", "cloud"].map((n) => ico(n)).join("")}</span>`
  : `<span class="mini-lugar${chave === "designCentral" ? " teclas" : ""}"><i></i><i></i><i></i>${chave === "designCentral" ? "<i></i><i></i><i></i>" : ""}</span>`);
function desenharDesigns(el) {
  el.innerHTML = LUGARES_DO_PC.map(([chave, nome, designs]) => `<h4>${nome}</h4><div class="lume-minis" role="group" aria-label="Design: ${nome}">${designs.map((d) =>
    `<button type="button" class="lume-mini" data-lugar="${chave}" data-lume-design="${d}" aria-pressed="${d === designDe(chave)}">${miniDoLugar(chave)}<em>${NOME_DO_DESIGN[d]}</em></button>`).join("")}</div>`).join("")
    + `<div class="design-todos"><button type="button" class="u-btn" data-todos="basico">Tudo Básico</button><button type="button" class="u-btn" data-todos="colorido">Tudo Colorido</button></div>`;
}
document.addEventListener("click", (e) => {
  const um = e.target.closest?.("[data-lugar]"), todos = e.target.closest?.("[data-todos]");
  if (um) void escolherDesigns({ [um.dataset.lugar]: um.dataset.lumeDesign });
  else if (todos) void escolherDesigns(Object.fromEntries(LUGARES_DO_PC.map(([c]) => [c, todos.dataset.todos])));
});

function renderThemeSwatches() {
  const wrap = document.getElementById("theme-swatches");
  if (!wrap) return;
  wrap.innerHTML = "";
  const atual = THEMES[currentTheme], doGrupo = (g) => Object.keys(THEMES).filter(id => THEMES[id].grupo === g);
  const escolher = (id) => { applyTheme(id); cfgAtual.theme = id; window.nx.setConfig({ theme: id }).catch(() => showToast("Não consegui salvar.", true)); desenharHub(); };
  const bloco = (titulo, html) => { const el = document.createElement("div"); el.className = "theme-bloco"; el.innerHTML = `<h3 class="u-sec theme-familia">${titulo}</h3>${html}`; wrap.appendChild(el); return el; };

  // Estilo: um cartão por família, com uma miniatura dela. Trocar de estilo mantém a posição da cor.
  const pos = Math.max(0, doGrupo(atual.grupo).indexOf(currentTheme));
  const estilos = bloco("Estilo", `<div class="theme-estilos">${Object.entries(NOME_DO_ESTILO).map(([g, nome]) => {
    const t = THEMES[doGrupo(g)[pos]], v = t.claro && document.body.classList.contains("theme-claro") ? t.claro : t;
    return `<button type="button" class="theme-estilo e-${g}" data-estilo="${g}" aria-pressed="${g === atual.grupo}" style="--p-bg:${v.bg};--p-s:${v.surface};--p-a:${v.purpleBright};--p-b:${v.blobs[0]};--p-c:${v.cyan}"><i></i><span>${nome}</span></button>`;
  }).join("")}</div>`);
  estilos.addEventListener("click", (e) => { const b = e.target.closest("[data-estilo]"); if (b) escolher(doGrupo(b.dataset.estilo)[pos]); });

  if (atual.claro) bloco("Claro ou escuro", uSeg("tema-modo", [["auto", "Automático"], ["claro", "Claro"], ["escuro", "Escuro"]], modoDoTema)).addEventListener("click", (e) => {
    const b = e.target.closest("[data-v]"); if (!b) return;
    modoDoTema = cfgAtual.temaModo = b.dataset.v;
    window.nx.setConfig({ temaModo: modoDoTema }).catch(() => showToast("Não consegui salvar.", true));
    applyTheme(currentTheme);
  });

  bloco("Cor de destaque", `<div class="theme-cores">${doGrupo(atual.grupo).map(id => {
    const t = THEMES[id]; return `<button type="button" data-cor="${id}" aria-pressed="${id === currentTheme}"><i style="background:linear-gradient(135deg, ${t.purpleBright} 50%, ${t.basico ? t.claro.purple : t.cyan} 50%)"></i>${escHtml(t.name)}</button>`;
  }).join("")}</div>`).addEventListener("click", (e) => { const b = e.target.closest("[data-cor]"); if (b) escolher(b.dataset.cor); });

  desenharDesigns(bloco("Design de cada lugar", `<div class="design-lugares"></div>`).lastElementChild);

  // Fundo: animado, os três papéis e uma imagem do PC.
  const grade = bloco("Fundo", `<div class="theme-grade"></div>`).querySelector(".theme-grade");
  const opcoes = [["animado", atual.basico ? "Liso" : "Animado do tema", null], ...Object.entries(PAPEIS).map(([id, nome]) => [id, nome, id])];
  for (const [chave, nome, papel] of opcoes) {
    const ativo = papel ? fundoAtual.tipo === "papel" && fundoAtual.id === papel : fundoAtual.tipo === "animado";
    const div = document.createElement("div");
    div.className = "theme-swatch fundo-amostra" + (ativo ? " active" : "");
    div.innerHTML = `<div class="theme-previa ${papel ? `previa-papel-${papel}` : ""}"></div><span class="theme-swatch-name">${escHtml(nome)}</span>`;
    div.addEventListener("click", () => gravarFundo(papel ? { tipo: "papel", id: papel } : { tipo: "animado" }));
    grade.appendChild(div);
    void chave;
  }
  const img = document.createElement("div");
  img.className = "theme-swatch fundo-amostra" + (fundoAtual.tipo === "imagem" ? " active" : "");
  img.innerHTML = `<div class="theme-previa previa-imagem"></div><span class="theme-swatch-name">${fundoAtual.tipo === "imagem" ? "Trocar imagem" : "Imagem do PC"}</span>`;
  img.addEventListener("click", async () => {
    const uri = await window.nx.escolherFundo?.().catch(() => null);
    if (uri) gravarFundo({ tipo: "imagem", uri });
  });
  grade.appendChild(img);
}

// 26/12: trocado no celular, aparece aqui na hora (Ajustes, Aparência, "Mesmo visual no celular").
window.nx?.onVisual?.((patch) => {
  Object.assign(cfgAtual, patch);
  modoDoTema = cfgAtual.temaModo ?? "auto";
  aplicarDesigns();
  applyTheme(cfgAtual.theme);
  if (layoutEl.dataset.view === "ajustes") desenharHub();
});

// Os insights do sistema e a faixa de estabilidade de 24 h saíram daqui: os primeiros
// viraram card da tela Início, a segunda foi removida junto com a gaveta de sistema no
// bloco 35 — era um gráfico bonito que não levava a lugar nenhum.
