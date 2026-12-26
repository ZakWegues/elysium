// dashboard/js/ui.js — 21/12: menu, folha e pedacinhos de HTML das telas novas (css/ui.css).
// Script clássico: tudo no escopo global, com o prefixo "u".

/** Menu de opções preso ao botão. `opcoes`: { rotulo, icone, detalhe, perigo, fazer }. */
function uMenu(ancora, opcoes, titulo = "") {
  document.querySelector(".u-menu")?.remove();
  const m = document.createElement("div");
  m.className = "u-menu"; m.setAttribute("role", "menu");
  m.innerHTML = (titulo ? `<small>${escHtml(titulo)}</small>` : "") + opcoes.map((o, i) =>
    `<button role="menuitem" data-i="${i}" class="${o.perigo ? "perigo" : ""}">${o.icone ? ico(o.icone, "ico-sm") : ""}<span>${escHtml(o.rotulo)}${o.detalhe ? `<small>${escHtml(o.detalhe)}</small>` : ""}</span></button>`).join("");
  document.body.appendChild(m);
  const r = ancora.getBoundingClientRect(), w = m.offsetWidth, h = m.offsetHeight;
  m.style.left = `${Math.max(8, Math.min(innerWidth - w - 8, r.right - w))}px`;
  m.style.top = `${r.bottom + h + 8 < innerHeight ? r.bottom + 4 : Math.max(8, r.top - h - 4)}px`;
  const controle = new AbortController();
  const fechar = (volta) => { controle.abort(); m.remove(); if (volta) ancora.focus?.(); };
  const botoes = [...m.querySelectorAll("button")];
  botoes[0]?.focus();
  m.addEventListener("click", (e) => { const b = e.target.closest("[data-i]"); if (b) { fechar(true); opcoes[+b.dataset.i].fazer?.(); } });
  document.addEventListener("pointerdown", (e) => { if (!m.contains(e.target)) fechar(false); }, { capture: true, signal: controle.signal });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") { e.stopPropagation(); fechar(true); return; }
    const d = e.key === "ArrowDown" ? 1 : e.key === "ArrowUp" ? -1 : 0;
    if (d) { e.preventDefault(); botoes[(botoes.indexOf(document.activeElement) + d + botoes.length) % botoes.length]?.focus(); }
  }, { capture: true, signal: controle.signal });
}

/** Folha no meio da tela. `aoAbrir(el, fechar)` liga o que tem dentro; Esc e o fundo fecham. */
function uFolha({ titulo, html, larga = false, aoAbrir, aoFechar }) {
  const veu = document.createElement("div");
  veu.className = "u-veu";
  veu.innerHTML = `<div class="u-folha${larga ? " larga" : ""}" role="dialog" aria-modal="true" aria-label="${escHtml(titulo)}"><h3>${escHtml(titulo)}</h3>${html}</div>`;
  const antes = document.activeElement;
  const controle = new AbortController();
  const fechar = () => { if (!veu.isConnected) return; controle.abort(); veu.remove(); aoFechar?.(); if (antes && document.contains(antes)) antes.focus?.({ preventScroll: true }); };
  document.body.appendChild(veu);
  veu.addEventListener("pointerdown", (e) => { if (e.target === veu) fechar(); });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") { e.stopPropagation(); fechar(); return; }
    if (e.key !== "Tab") return;
    // O Tab não sai da folha.
    const f = [...veu.querySelectorAll("button, input, textarea, select, a[href]")].filter((x) => !x.disabled && x.offsetParent);
    if (!f.length) return;
    const i = f.indexOf(document.activeElement);
    if (i < 0 || (e.shiftKey ? i === 0 : i === f.length - 1)) { e.preventDefault(); f[e.shiftKey ? f.length - 1 : 0].focus(); }
  }, { capture: true, signal: controle.signal });
  aoAbrir?.(veu.firstElementChild, fechar);
  if (!veu.contains(document.activeElement)) veu.querySelector("input, textarea, .acao, button")?.focus();
  return fechar;
}

/** Pede um texto. Devolve o que ele digitou, ou null se desistiu. */
function uPedir(titulo, { valor = "", max = 80, vazioVale = false, sugestoes = [], ok = "Ok" } = {}) {
  return new Promise((resolver) => {
    let resposta = null;
    uFolha({
      titulo, aoFechar: () => resolver(resposta),
      html: `<form class="u-pilha"><div class="u-campo"><input name="t" maxlength="${max}" value="${escHtml(valor)}" autocomplete="off" aria-label="${escHtml(titulo)}"></div>
        ${sugestoes.length ? `<div class="u-fila" style="flex-wrap:wrap;gap:6px">${sugestoes.map((s) => `<button type="button" class="u-chip" data-s="${escHtml(s)}">${escHtml(s)}</button>`).join("")}</div>` : ""}
        <div class="pe"><button type="button" class="u-btn fantasma" data-nao>Cancelar</button><button class="u-btn acao">${escHtml(ok)}</button></div></form>`,
      aoAbrir: (el, fechar) => {
        const f = el.querySelector("form");
        f.t.focus(); f.t.select();
        const mandar = (t) => { if (!t.trim() && !vazioVale) return; resposta = t.trim(); fechar(); };
        f.addEventListener("submit", (e) => { e.preventDefault(); mandar(f.t.value); });
        el.addEventListener("click", (e) => { const s = e.target.closest("[data-s]"); if (s) mandar(s.dataset.s); if (e.target.closest("[data-nao]")) fechar(); });
      },
    });
  });
}

/** Confirmação curta. Devolve true só no "sim". */
function uConfirmar(titulo, texto, { sim = "Confirmar", nao = "Cancelar", perigo = false } = {}) {
  return new Promise((resolver) => {
    let r = false;
    uFolha({
      titulo, aoFechar: () => resolver(r),
      html: `${texto ? `<p class="u-leg" style="margin:0">${escHtml(texto)}</p>` : ""}<div class="pe"><button class="u-btn fantasma" data-nao>${escHtml(nao)}</button><button class="u-btn ${perigo ? "perigo" : "acao"}" data-sim>${escHtml(sim)}</button></div>`,
      aoAbrir: (el, fechar) => { el.querySelector("[data-sim]").focus(); el.addEventListener("click", (e) => { if (e.target.closest("[data-sim]")) { r = true; fechar(); } else if (e.target.closest("[data-nao]")) fechar(); }); },
    });
  });
}

const uDado = (valor, rotulo, g = false) => `<div class="u-dado${g ? " g" : ""}"><b>${escHtml(valor)}</b><span>${escHtml(rotulo)}</span></div>`;
/** Escolher um de poucos: a parte clara (o `u`) desliza até o escolhido. */
const uSeg = (nome, opcoes, atual) => `<div class="u-seg" role="group" aria-label="${escHtml(nome)}" style="--n:${opcoes.length};--i:${opcoes.findIndex(([id]) => id === atual)}"><u></u>${opcoes.map(([id, r]) => `<button data-seg="${escHtml(nome)}" data-v="${escHtml(id)}" aria-pressed="${id === atual}">${escHtml(r)}</button>`).join("")}</div>`;
/** Leva a parte clara até o botão apertado, para quem não refaz a barra. */
function uDeslizar(b) {
  const todos = [...b.parentElement.querySelectorAll("button")];
  b.parentElement.style.setProperty("--i", todos.indexOf(b));
  for (const x of todos) x.setAttribute("aria-pressed", String(x === b));
}
const uTrilho = (v, area) => `<div class="u-trilho"${area ? ` style="--area:var(--area-${area})"` : ""}><i style="width:${Math.round(Math.min(1, Math.max(0, v)) * 100)}%"></i></div>`;
/** O cartão que leva a algum lugar. `atrs` = os data-* do clique. */
/** 23/12: um desenho com volume da família do celular (DESENHOS e ARTES em gerado/palco.js), pelo nome. */
const uImagem = (svg, lado) => `<img class="desenho" src="data:image/svg+xml,${encodeURIComponent(svg)}" width="${lado}" height="${lado}" alt="">`;
const uDesenho = (nome, lado) => uImagem(NxPalco.DESENHOS[nome] ?? NxPalco.ARTES[nome], lado);
/** O desenho do emoji; o que ele escolheu e não tem desenho continua emoji. */
function desenhoDoEmoji(emoji, lado) {
  const svg = NxPalco.desenhoDoEmoji(emoji);
  return svg ? uImagem(svg, lado) : `<span class="desenho" style="font-size:${Math.round(lado * 0.75)}px">${escHtml(emoji)}</span>`;
}
const uCartao = ({ area, icone, desenho, titulo, detalhe, selo, seloTom = "", destaque, atrs }) => `<button class="u-cartao${destaque ? " destaque" : ""}" style="--area:var(--area-${area})" ${atrs}>
  ${desenho ? uDesenho(desenho, 42) : `<span class="u-area">${ico(icone)}</span>`}<span class="u-cresce"><span class="u-fila" style="gap:8px"><b>${escHtml(titulo)}</b>${selo ? `<span class="u-selo ${seloTom}">${escHtml(selo)}</span>` : ""}</span>${detalhe ? `<small>${escHtml(detalhe)}</small>` : ""}</span><span class="seta">${ico("chevron-right", "ico-sm")}</span></button>`;
const uLinha = ({ icone, figura = "", area, titulo, detalhe, valor, atrs, extra = "" }) => `<${atrs ? "button" : "div"} class="u-linha" ${atrs ?? ""}>${figura}${icone ? `<span style="color:${area ? `var(--area-${area})` : "var(--muted)"};display:inline-flex">${ico(icone)}</span>` : ""}<span class="u-cresce"><b>${escHtml(titulo)}</b>${detalhe ? `<small>${escHtml(detalhe)}</small>` : ""}</span>${valor ? `<span class="val">${escHtml(valor)}</span>` : ""}${extra}${atrs ? `<span class="seta">${ico("chevron-right", "ico-sm")}</span>` : ""}</${atrs ? "button" : "div"}>`;
/** O topo de uma tela: voltar (os data-* do clique; vazio = raiz), título, o que fica ao lado. */
const uTopo = ({ titulo, sobre = "", voltar = "", dica = "Voltar", meio = "", direita = "" }) => `<header class="u-topo">${voltar ? `<button class="u-ico" ${voltar} aria-label="${escHtml(dica)}" title="${escHtml(dica)} (Esc)">${ico("arrow-left")}</button>` : ""}<div class="u-cresce">${sobre ? `<span class="u-leg">${escHtml(sobre)}</span>` : ""}<h2 class="u-t1">${escHtml(titulo)}</h2></div>${meio}${direita}</header>`;
