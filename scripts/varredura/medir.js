// Roda DENTRO da página (dashboard ou prévia do celular) e devolve o que está torto, medido no DOM.
// O contraste sai como candidato: quem decide é o motor, com os pixels da foto.
(alvoMinimo, daTela) => {
  const W = innerWidth, A = innerHeight, achados = [], contraste = [];
  const est = new Map(), css = (e) => { let s = est.get(e); if (!s) est.set(e, (s = getComputedStyle(e))); return s; };
  const TOCA = 'button,a[href],input:not([type=hidden]),select,textarea,summary,[role=button],[role=tab],[role=switch],[role=radio],[role=checkbox],[role=link],[role=menuitem],[tabindex="0"]';
  const ACAO = 'button,a,[role=button],[role=tab],[role=switch],[role=radio],[role=link],[role=menuitem]';
  const limpo = (t) => String(t ?? "").replace(/\s+/g, " ").trim();
  const pais = function* (e) { for (let p = e.parentElement; p; p = p.parentElement) yield p; };
  const ve = (e) => e.checkVisibility({ opacityProperty: true, visibilityProperty: true, contentVisibilityAuto: true });

  // A folha, gaveta ou janelinha que está por cima manda: o resto está atrás dela.
  let raiz = document.body;
  for (const d of document.querySelectorAll('[aria-modal=true],[role=dialog],dialog[open]')) {
    if (!ve(d)) continue;
    const r = d.getBoundingClientRect(), x = Math.min(W - 2, Math.max(1, r.x + r.width / 2)), y = Math.min(A - 2, Math.max(1, r.y + r.height / 2));
    if (r.width > 40 && r.height > 40 && r.right > 0 && r.bottom > 0 && r.x < W && r.y < A && d.contains(document.elementFromPoint(x, y))) raiz = d;
  }
  if (daTela && document.querySelector(daTela)) raiz = document.querySelector(daTela);

  const classes = (e) => (typeof e.className === "string" ? e.className : e.getAttribute("class") ?? "").split(/\s+/).filter((c) => c && !/^(css-|r-|active|ativo|aberto|open|on|ve$|dentro)/.test(c));
  function seletor(e) {
    const partes = [];
    for (let p = e; p && p !== document.body && partes.length < 4; p = p.parentElement) {
      const id = p.getAttribute("id"); if (id) { partes.unshift("#" + id); break; } // num formulário com um campo "id", `p.id` é o campo
      const c = classes(p); if (c.length) partes.unshift("." + c.slice(0, 2).join(".")); else if (p === e) partes.unshift(p.tagName.toLowerCase());
    }
    return partes.join(" ");
  }
  function componentes(e) {
    const k = Object.keys(e).find((x) => x.startsWith("__reactFiber$")), nomes = [];
    for (let f = k && e[k]; f && nomes.length < 60; f = f.return) { const n = typeof f.type === "function" ? f.type.name : f.type?.displayName ?? f.type?.render?.name ?? f.type?.type?.name; if (n && nomes.at(-1) !== n) nomes.push(n); }
    return nomes;
  }
  const nomeDe = (e) => limpo(e.getAttribute("aria-label") || (e.getAttribute("aria-labelledby") ?? "").split(" ").map((i) => document.getElementById(i)?.textContent ?? "").join(" ") || e.getAttribute("title") || (e.labels?.[0]?.textContent ?? "") || e.getAttribute("placeholder") || e.getAttribute("alt") || e.textContent || e.querySelector("[aria-label],[alt],title")?.getAttribute?.("aria-label"));
  const anotar = (tipo, gravidade, e, detalhe, r = e.getBoundingClientRect(), mais = {}) => achados.push({ tipo, gravidade, seletor: seletor(e), componentes: componentes(e), texto: nomeDe(e).slice(0, 60), detalhe, caixa: [r.x, r.y, r.width, r.height].map(Math.round), ...mais });

  // Quem prende e quem rola cada elemento, subindo até a raiz.
  /** Rolando dá para tirar `e` de debaixo de `outro`? */
  function sai(e, outro) {
    const cima = outro.getBoundingClientRect().y + outro.getBoundingClientRect().height / 2 < A / 2;
    for (const p of pais(e)) { if (p.contains(outro)) return false; if (/auto|scroll/.test(css(p).overflowY) && (cima ? p.scrollTop > 1 : p.scrollTop + p.clientHeight < p.scrollHeight - 2)) return true; }
    return false;
  }
  /** O pedaço de `r` que as caixas de fora deixam ver. */
  function aparado(e, r) {
    let [x0, y0, x1, y1] = [r.x, r.y, r.right, r.bottom];
    for (const p of pais(e)) {
      const s = css(p); if (p === document.body) break;
      if (s.overflowX !== "visible" || s.overflowY !== "visible") { const c = p.getBoundingClientRect(); if (s.overflowX !== "visible") { x0 = Math.max(x0, c.x); x1 = Math.min(x1, c.right); } if (s.overflowY !== "visible") { y0 = Math.max(y0, c.y); y1 = Math.min(y1, c.bottom); } }
      if (s.position === "fixed") break;
    }
    return new DOMRect(x0, y0, Math.max(0, x1 - x0), Math.max(0, y1 - y0));
  }
  const opaco = (h, e) => { for (let p = h; p && !p.contains(e); p = p.parentElement) { const s = css(p), a = /rgba?\(([^)]+)\)/.exec(s.backgroundColor)?.[1].split(/[ ,/]+/)[3]; if (/^(IMG|CANVAS|VIDEO|IFRAME)$/.test(p.tagName) || s.backgroundImage !== "none" || (s.backgroundColor !== "transparent" && Number(a ?? 1) > 0.6)) return true; } return false; };
  /** "sim", "fora" (da janela), "atras" (outra tela por cima) ou quem está em cima dele. */
  function situacao(e, inteiro) {
    const r = aparado(e, inteiro); if (r.height < inteiro.height * 0.6 || r.width < 2) return "fora";
    const x0 = Math.max(0, r.x), x1 = Math.min(W, r.right), y0 = Math.max(0, r.y), y1 = Math.min(A, r.bottom);
    if (x1 - x0 < 2 || y1 - y0 < 2) return "fora";
    if (css(e).pointerEvents === "none") return "sim";
    let quem = null;
    for (const [fx, fy] of [[0.5, 0.5], [0.15, 0.5], [0.85, 0.5], [0.5, 0.2], [0.5, 0.8]]) {
      const h = document.elementFromPoint(x0 + (x1 - x0) * fx, y0 + (y1 - y0) * fy);
      if (!h || h === e || e.contains(h) || h.contains(e) || !opaco(h, e)) return "sim";
      quem = h;
    }
    let topo = quem; while (topo.parentElement && !topo.parentElement.contains(e)) topo = topo.parentElement;
    const t = topo.getBoundingClientRect();
    if (t.width * t.height > W * A * 0.5 || !raiz.contains(e)) return "atras";
    return sai(e, quem) ? "atras" : quem;
  }

  /** Nada por cima, em ponto nenhum: só assim a cor medida na foto é a do fundo dele. */
  const livre = (e, r) => [[0.02, 0.5], [0.25, 0.5], [0.5, 0.1], [0.5, 0.9], [0.75, 0.5], [0.98, 0.5]].every(([fx, fy]) => {
    for (const h of document.elementsFromPoint(r.x + r.width * fx, r.y + r.height * fy)) { if (h === e || e.contains(h) || h.contains(e)) return true; if (opaco(h, e)) return false; }
    return true;
  });
  // O que não recebe o toque também tapa a letra; sem isto o navegador nem conta que ele está ali.
  const tudoToca = document.createElement("style"); tudoToca.textContent = "*{pointer-events:auto!important}";
  /** O mesmo texto desenhado duas vezes no mesmo lugar (a barra que troca a cor da letra ao deslizar). */
  const gemeos = new Map(), chaveDoGemeo = (t, r) => `${t}|${Math.round((r.x + r.width / 2) / 3)}|${Math.round((r.y + r.height / 2) / 3)}`;

  // ── textos ──
  const textos = [], tudo = [...raiz.querySelectorAll("*")].filter((e) => !/^(SCRIPT|STYLE|TEMPLATE|OPTION)$/.test(e.tagName) && !(e.closest("svg") && e.tagName !== "svg"));
  for (const e of tudo) {
    const nos = [...e.childNodes].filter((n) => n.nodeType === 3 && n.data.trim());
    if (!nos.length || !ve(e)) continue;
    const faixa = document.createRange(); faixa.setStart(nos[0], 0); faixa.setEnd(nos.at(-1), nos.at(-1).length);
    const s = css(e), f = parseFloat(s.fontSize), t = limpo(nos.map((n) => n.data).join(" "));
    const caixa = e.getBoundingClientRect(), chave = chaveDoGemeo(t, caixa), corta = s.webkitLineClamp !== "none" || s.textOverflow === "ellipsis";
    // A caixa da letra tem folga em cima e embaixo; o miolo é o que se vê. O que as reticências esconderam não conta.
    const linhas = [...faixa.getClientRects()].filter((r) => r.width > 1).map((r) => new DOMRect(r.x, r.y + r.height / 2 - f * 0.4, r.width, f * 0.8))
      .filter((r) => !corta || (r.bottom <= caixa.bottom + 2 && r.x < caixa.right)).map((r) => (corta && r.right > caixa.right ? new DOMRect(r.x, r.y, caixa.right - r.x, r.height) : r));
    if (!linhas.length || f < 2) continue;
    gemeos.set(chave, (gemeos.get(chave) ?? 0) + 1);
    if (/\b(undefined|NaN|Invalid Date)\b|\[object |^null$/.test(t)) anotar("texto quebrado", "grave", e, `mostra "${t.slice(0, 40)}"`);
    if (caixa.width <= 2 || caixa.height <= 2 || /inset\(50%|rect\(0/.test(s.clipPath + s.clip)) continue; // só para o leitor de tela
    const sit = situacao(e, linhas[0]);
    if (sit === "atras") continue;
    const destaque = f >= 17 || (f >= 15 && Number(s.fontWeight) >= 600) || /^H[1-4]$/.test(e.tagName) || e.closest(ACAO) !== null, numero = /^[^a-zà-ú]*\d[^a-zà-ú]*$/i.test(t) || t.length <= 6;
    const peso = numero || (destaque && t.length <= 28) ? "grave" : destaque ? "media" : "leve";
    let cortou = "";
    if (s.overflowX !== "visible" && !/auto|scroll/.test(s.overflowX) && e.scrollWidth > e.clientWidth + 1) cortou = `${s.textOverflow === "ellipsis" ? "reticências" : "cortado"}: precisa de ${e.scrollWidth} px, tem ${e.clientWidth}`;
    else if (s.webkitLineClamp !== "none" && e.scrollHeight > e.clientHeight + f * 0.5) cortou = `reticências: cabem ${s.webkitLineClamp} linhas, o texto pede ${Math.round(e.scrollHeight / (e.clientHeight / Number(s.webkitLineClamp)))}`;
    else for (const p of pais(e)) {
      const q = css(p); if (q.display === "contents") continue;
      const hx = /hidden|clip/.test(q.overflowX), hy = /hidden|clip/.test(q.overflowY);
      if (/auto|scroll/.test(q.overflowX + q.overflowY)) break;
      if (hx || hy) {
        const c = p.getBoundingClientRect(), ruim = linhas.find((l) => l.right > c.x && l.x < c.right && l.bottom > c.y + 1 && l.y < c.bottom - 1 && ((hx && (l.right > c.right + 2 || l.x < c.x - 2)) || (hy && (l.bottom > c.bottom + 1.5 || l.y < c.y - 1.5))));
        if (ruim) { cortou = `cortado pela borda de ${seletor(p) || "um bloco"} (${Math.round(Math.max(ruim.right - c.right, c.x - ruim.x, ruim.bottom - c.bottom, c.y - ruim.y))} px para fora)`; break; }
      }
      if (p === raiz || q.position === "fixed") break;
    }
    if (cortou) anotar("texto cortado", /cabem [2-9]/.test(cortou) && !numero ? "leve" : peso, e, cortou, caixa, { texto: t.slice(0, 60), chave });
    if (sit instanceof Element) { anotar("coberto", "grave", e, `embaixo de ${seletor(sit) || nomeDe(sit).slice(0, 30)}`, linhas[0], { texto: t.slice(0, 60) }); continue; }
    let opacidade = 1; for (let p = e; p; p = p.parentElement) opacidade *= Number(css(p).opacity);
    if (sit === "sim") {
      textos.push({ e, t, linhas, opacidade });
      const preenche = s.webkitTextFillColor || s.color, apagado = e.closest(":disabled,[aria-disabled=true]");
      const inteiras = linhas.filter((x) => x.y >= 0 && x.bottom <= A && x.x >= 0 && x.right <= W).sort((a, b) => b.width - a.width);
      if (inteiras.length && !apagado && /[\p{L}\p{N}]/u.test(t) && s.backgroundClip !== "text" && s.webkitBackgroundClip !== "text") contraste.push({ cor: preenche, opacidade, grande: f >= 24 || (f >= 18.6 && Number(s.fontWeight) >= 700), e, inteiras, chave, seletor: seletor(e), componentes: componentes(e), texto: t.slice(0, 60) });
    }
  }
  // Campo de texto com a dica cortada.
  const lapis = document.createElement("canvas").getContext("2d");
  for (const e of raiz.querySelectorAll("input[placeholder],textarea[placeholder]")) {
    if (e.value || !ve(e) || e.clientWidth < 4 || e.tagName === "TEXTAREA") continue;
    const s = css(e); lapis.font = `${s.fontWeight} ${s.fontSize} ${s.fontFamily}`;
    const precisa = lapis.measureText(e.placeholder).width, tem = e.clientWidth - parseFloat(s.paddingLeft) - parseFloat(s.paddingRight);
    if (precisa > tem + 2) anotar("texto cortado", "media", e, `dica do campo cortada: precisa de ${Math.round(precisa)} px, tem ${Math.round(tem)}`);
  }

  // ── um texto em cima do outro ──
  const vistos = textos.filter((x) => x.opacidade > 0.35 && !x.e.closest("[aria-hidden=true]"));
  for (let i = 0; i < vistos.length; i++) for (let k = i + 1; k < vistos.length; k++) {
    const a = vistos[i], b = vistos[k]; if (a.e.contains(b.e) || b.e.contains(a.e)) continue;
    const bate = a.linhas.some((p) => b.linhas.some((q) => { const w = Math.min(p.right, q.right) - Math.max(p.x, q.x), h = Math.min(p.bottom, q.bottom) - Math.max(p.y, q.y); return w > 3 && h > 3 && w * h > 0.12 * Math.min(p.width * p.height, q.width * q.height); }));
    if (bate && !sai(a.e, b.e) && !sai(b.e, a.e)) anotar("sobreposto", "grave", a.e, `"${a.t.slice(0, 30)}" em cima de "${b.t.slice(0, 30)}"`, a.linhas[0], { texto: a.t.slice(0, 60) });
  }

  // ── o que se toca ──
  const tocaveis = [...raiz.querySelectorAll(TOCA)].filter((e) => ve(e) && !e.closest("[aria-hidden=true],[inert]"));
  for (const e of tocaveis) {
    const r = e.getBoundingClientRect(); if (r.width < 1 || r.height < 1) continue;
    const s = css(e), sit = situacao(e, r); if (sit === "atras") continue;
    if (!nomeDe(e)) anotar("botão sem nome", "media", e, "o leitor de tela não tem o que dizer", r);
    if (sit instanceof Element) { anotar("coberto", "grave", e, `botão embaixo de ${seletor(sit) || nomeDe(sit).slice(0, 30)}`, r); continue; }
    if (e.matches(":disabled,[aria-disabled=true]") || s.pointerEvents === "none") continue;
    if (e.tagName === "A" && s.display === "inline") continue; // link no meio do texto
    if (e.parentElement?.closest(TOCA)) continue; // o de fora já é o alvo
    const dono = e.closest("label") ?? e.labels?.[0] ?? null, d = dono && dono.contains(e) ? dono.getBoundingClientRect() : r;
    let folga = e.dataset.folga ? JSON.parse(e.dataset.folga) : 0; if (typeof folga === "number") folga = { top: folga, bottom: folga, left: folga, right: folga };
    let w = Math.max(r.width, d.width) + (folga?.left ?? 0) + (folga?.right ?? 0), h = Math.max(r.height, d.height) + (folga?.top ?? 0) + (folga?.bottom ?? 0);
    if (Math.min(w, h) >= alvoMinimo - 0.5) continue;
    // Área esticada por fora do desenho (um ::after): vale o que responde ao toque.
    if (sit === "sim") {
      const cx = r.x + r.width / 2, cy = r.y + r.height / 2, meu = (x, y) => { const q = document.elementFromPoint(x, y); return !!q && (e === q || e.contains(q)); };
      if (h < alvoMinimo && meu(cx, cy - alvoMinimo / 2 + 1) && meu(cx, cy + alvoMinimo / 2 - 1)) h = alvoMinimo;
      if (w < alvoMinimo && meu(cx - alvoMinimo / 2 + 1, cy) && meu(cx + alvoMinimo / 2 - 1, cy)) w = alvoMinimo;
      if (Math.min(w, h) >= alvoMinimo - 0.5) continue;
    }
    anotar("alvo pequeno", Math.min(w, h) < alvoMinimo * 0.62 ? "media" : "leve", e, `${Math.round(w)} × ${Math.round(h)} px, o mínimo é ${alvoMinimo}`, r);
  }

  // ── fora da tela ──
  const jaFora = new Set();
  for (const e of [...textos.map((x) => x.e), ...tocaveis]) {
    if (jaFora.has(e) || [...pais(e)].some((p) => jaFora.has(p))) continue;
    const r = e.getBoundingClientRect(); if (r.width < 2 || r.height < 2 || css(e).textOverflow === "ellipsis") continue;
    const preso = (eixo) => { for (const p of pais(e)) { const q = css(p); if (p === document.documentElement || p === document.body) return false; if (/auto|scroll|hidden|clip/.test(eixo === "x" ? q.overflowX : q.overflowY) && (/auto|scroll/.test(eixo === "x" ? q.overflowX : q.overflowY) || (() => { const c = p.getBoundingClientRect(); return c.right <= W + 1 && c.x >= -1 && c.bottom <= A + 1; })())) return true; } return false; };
    const lado = r.x < W - 1 && r.right > W + 2 ? "direita" : r.right > 1 && r.x < -2 ? "esquerda" : r.y < A - 1 && r.bottom > A + 2 ? "baixo" : r.bottom > 1 && r.y < -2 ? "cima" : "";
    if (!lado || preso(/direita|esquerda/.test(lado) ? "x" : "y")) continue;
    jaFora.add(e); anotar("fora da tela", "grave", e, `passa da borda (${lado}) em ${Math.round(Math.max(r.right - W, -r.x, r.bottom - A, -r.y))} px e não dá para rolar`, r);
  }

  // ── rolagem de lado, imagem quebrada, espaços ──
  for (const e of [document.scrollingElement, ...tudo]) {
    if (!e || !ve(e)) continue;
    const s = css(e), pagina = e === document.scrollingElement;
    if (e.scrollWidth > e.clientWidth + 1 && (pagina ? !/hidden|clip/.test(s.overflowX + css(document.body).overflowX) : /auto|scroll/.test(s.overflowX) && /auto|scroll/.test(s.overflowY) && e.scrollHeight > e.clientHeight + 1 && e.clientWidth > 80)) anotar("rolagem de lado", "media", e, `${e.scrollWidth - e.clientWidth} px sobrando para o lado`, undefined, { texto: "" });
    if (e.tagName === "IMG" && e.getAttribute("src") && e.complete && !e.naturalWidth) anotar("imagem quebrada", "grave", e, "a imagem não carregou");
    if (e.tagName === "svg") for (const u of e.querySelectorAll("use")) { const id = u.getAttribute("href") ?? u.getAttribute("xlink:href"); if (id?.startsWith("#") && !document.getElementById(id.slice(1))) anotar("imagem quebrada", "grave", e, `o ícone ${id} não existe`); }
    const filhos = [...e.children].filter((c) => c.getBoundingClientRect().height > 8 && ve(c) && !/absolute|fixed/.test(css(c).position)); if (filhos.length < 3 || /space-/.test(s.justifyContent)) continue;
    const marca = (c) => c.tagName + (typeof c.className === "string" ? c.className.split(" ").filter((k) => /^r-/.test(k)).join(" ") || classes(c)[0] || "" : "");
    for (const eixo of ["y", "x"]) for (let i = 0; i + 2 < filhos.length; ) {
      const vaos = []; let k = i;
      for (; k + 1 < filhos.length && marca(filhos[k + 1]) === marca(filhos[i]); k++) {
        const a = filhos[k].getBoundingClientRect(), b = filhos[k + 1].getBoundingClientRect();
        if (eixo === "y" ? Math.abs(a.x - b.x) > 1.5 || b.y < a.bottom - 1 : Math.abs(a.y - b.y) > 1.5 || b.x < a.right - 1) break;
        vaos.push(eixo === "y" ? b.y - a.bottom : b.x - a.right);
      }
      if (vaos.length > 1 && Math.max(...vaos) - Math.min(...vaos) > 2.5) anotar("espaços desiguais", "leve", filhos[i], `${vaos.length + 1} itens iguais com vãos de ${[...new Set(vaos.map((v) => Math.round(v)))].join(", ")} px`);
      i = Math.max(k, i + 1);
    }
  }

  // Quanto ainda dá para rolar na tela da frente (o motor fotografa o resto).
  let maior = null; for (const e of [document.scrollingElement, ...tudo]) if (e && ve(e) && /auto|scroll/.test(css(e).overflowY) && e.scrollHeight > e.clientHeight + 40 && e.clientWidth > W * 0.4 && e.clientHeight > A * 0.35 && (!maior || e.clientHeight * e.clientWidth > maior.clientHeight * maior.clientWidth)) maior = e;
  window.__rola = maior;
  /** Rolou, e o topo está passando por baixo da barra flutuante: a cor ali é a do esfumado. */
  const rolado = (e) => [...pais(e)].some((p) => p.scrollTop > 4);
  document.head.append(tudoToca);
  const naFoto = contraste.filter((c) => gemeos.get(c.chave) === 1).flatMap(({ e, inteiras, chave, ...c }) => { const l = inteiras.find((x) => livre(e, x) && !(rolado(e) && x.y < A * 0.1)); return l ? [{ ...c, caixa: [l.x, l.y, l.width, l.height] }] : []; });
  tudoToca.remove();
  return { achados: achados.filter((a) => !a.chave || gemeos.get(a.chave) === 1), contraste: naFoto, falta: maior ? Math.round(maior.scrollHeight - maior.clientHeight - maior.scrollTop) : 0, cheio: daTela || [...textos.map((x) => x.e), ...raiz.querySelectorAll("canvas,img,input,textarea")].some((e) => { const c = e.getBoundingClientRect(), y = (c.top + c.bottom) / 2 / innerHeight; return c.width && y > 0.17 && y < 0.9; }) };
}
