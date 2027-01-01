// dashboard/js/lume.js — o Lume por cima da tela (24/12): a cápsula com o que ele está fazendo, o
// caminho do cursor, as marcas do guia e os cartões soltos (arrastar, minimizar, fixar, fechar).
//
// Carregado SÓ pelo lume.html (não pelo dashboard), mas mora aqui para ir junto no build.
// Tudo dentro de uma função: os scripts do dashboard dividem um escopo global, e um nome solto
// daqui colidiria com o de lá (o teste de sintaxe carrega a pasta inteira junta).
//
// Fluidez acima de tudo: só `transform`/`opacity` animam, o nível do microfone entra uma vez por
// quadro, e cada cartão é desenhado uma vez (o texto que chega aos poucos só ganha um nó novo).
(() => {
  if (!window.ely) return;
  const $ = (id) => document.getElementById(id);
  const palco = $("palco"), ely = $("ely"), bola = $("bola"), estadoEl = $("estado"), campo = $("campo"), cartoes = $("cartoes");
  const aoVivoEl = $("aovivo"), nivelEl = $("nivel");
  // A resposta vai num balão colado na cápsula; clique nela = escrever; segurar = arrastar.
  const balao = $("balao"), balaoTexto = $("balaoTexto");
  // 13/11 (pedido do dono): parada 7 s — sem ouvir, pensar, falar e sem o mouse em cima — some sozinha.
  const ESPERA_FECHAR_MS = 7_000;
  /**
   * O próximo quadro — com reserva de 50 ms: janela recém-mostrada (ou que o Windows acha
   * coberta) pode segurar o requestAnimationFrame, e aí nada aparecia (medido em 12/11).
   */
  function noQuadro(fn) {
    let feito = false;
    const uma = () => { if (!feito) { feito = true; fn(); } };
    requestAnimationFrame(uma);
    setTimeout(uma, 50);
  }

  // ── movimento ──────────────────────────────────────────────────────────────────────────
  // 13/11, medido: com "Efeitos de animação" desligado no Windows, os
  // cartões não animavam — mas o ELYSIUM tem o ajuste dele (Movimento: sempre/nunca/sistema), que o
  // dashboard já respeita. O Lume segue o mesmo ajuste (vem no `lume:abrir`).
  let movimento = "";
  function reduzir() {
    if (movimento === "sempre") return false;
    if (movimento === "nunca") return true;
    return matchMedia("(prefers-reduced-motion: reduce)").matches;
  }

  // ── aparência ──────────────────────────────────────────────────────────────────────────
  // Três designs: Galático (o dele, padrão), Básico e Colorido (com as cores do tema do ELYSIUM).
  const GALATICO = { purple: "#f0b955", purpleBright: "#ffe0a0", cyan: "#9db8ff", bg: "#0a0f2a", surface: "#121a42", glassInk: "16,22,60", blobs: ["#9db8ff", "#f0b955", "#c49bff"] };
  let tema = GALATICO;
  function aplicarTema(o) {
    const design = ["basico", "colorido"].includes(o?.design) ? o.design : "galatico";
    const base = THEMES[o?.tema] || THEMES["basico-elisio"], claro = o?.claro === true;
    tema = design === "galatico" ? GALATICO : design === "colorido" ? { ...GALATICO, purple: "#ffc93d", purpleBright: "#ffe79a", cyan: "#ff9dbb", glassInk: "58,34,120" } : claro && base.claro ? { ...base, ...base.claro } : base;
    const h = document.documentElement, r = h.style;
    h.dataset.design = design; h.classList.toggle("claro", claro);
    r.setProperty("--a", tema.purple); r.setProperty("--a2", design === "galatico" && claro ? "#a8650f" : tema.purpleBright); r.setProperty("--b", tema.cyan);
    if (/^#[0-9a-f]{6}$/i.test(o?.cor)) r.setProperty("--cursor", o.cor);
    if (o?.ms > 0) r.setProperty("--ms", `${Math.max(250, o.ms)}ms`);
    r.setProperty("--ink", claro ? "255,255,255" : design === "basico" ? "28,28,30" : tema.glassInk); r.setProperty("--bg", claro ? "#fff" : tema.bg);
  }
  const COR = { a: () => tema.purple, b: () => tema.cyan, ambar: () => "#f2b44e", coral: () => "#ff7a6b", lilas: () => "#b9a3ff", branco: () => "#f2f4f8", preto: () => "#05060b" };
  const cor = (t, reserva = "a") => (COR[t] || COR[reserva])();

  // ── a cápsula: onde fica, e o que é clicável ───────────────────────────────────────────
  // Nasce embaixo, no meio; ele arrasta e ela lembra o lugar (em fração da tela: vale em qualquer
  // monitor). O main manda a posição do cursor: a camada só recebe o mouse em cima de algo clicável.
  const cursor = { x: -999, y: -999 };
  let telaW = innerWidth, telaH = innerHeight, pe = 0;
  const pos = { x: 0, y: 0 }, LARGURA = 440, ALTURA = 60;
  let lugar = { x: 0.5, y: 1 };
  try { const v = JSON.parse(localStorage.getItem("lume.lugar")); if (v && v.x >= 0 && v.x <= 1 && v.y >= 0 && v.y <= 1) lugar = v; } catch { /* começa embaixo */ }
  function porCapsula(x, y) {
    pos.x = Math.max(LARGURA / 2 + 12, Math.min(telaW - LARGURA / 2 - 12, x));
    pos.y = Math.max(ALTURA / 2 + 12, Math.min(telaH - ALTURA / 2 - 16 - pe, y));
    ely.style.transform = `translate3d(${Math.round(pos.x)}px, ${Math.round(pos.y)}px, 0)`;
    ely.classList.toggle("baixo", pos.y < telaH * 0.45); // sem espaço em cima, a resposta desce
  }
  /** O que ela não pode tapar enquanto a tarefa dura (o tabuleiro do jogo). */
  let evitar = null;
  function voltarAoLugar() {
    porCapsula(lugar.x * telaW, lugar.y * telaH);
    if (!evitar) return;
    const tapa = () => { const w = Math.min(pos.x + LARGURA / 2, evitar.l + evitar.w) - Math.max(pos.x - LARGURA / 2, evitar.l), h = Math.min(pos.y + ALTURA / 2, evitar.t + evitar.h) - Math.max(pos.y - ALTURA / 2, evitar.t); return w > 0 && h > 0 ? w * h : 0; };
    let melhor = { ...pos, n: tapa() };
    for (const [x, y] of [[telaW, telaH], [0, telaH], [telaW, 0], [0, 0], [telaW / 2, telaH], [telaW / 2, 0]]) { if (!melhor.n) break; porCapsula(x, y); const n = tapa(); if (n < melhor.n) melhor = { ...pos, n }; }
    porCapsula(melhor.x, melhor.y);
  }
  const medir = (t) => { telaW = t.w; telaH = t.h; pe = t.pe || 0; };

  let ultimoSobre = null, atravessa = 0;
  function sobreClicavel() {
    if (Date.now() < atravessa) return false;
    if (arrastando || toque) return true;
    const e = document.elementFromPoint(cursor.x, cursor.y);
    ultimoSobre = e && e.closest(".interativo");
    return !!ultimoSobre;
  }
  let dentro = false;
  function marcarMouse(v) { if (v !== dentro) { dentro = v; window.ely.mouse(v); } if (v) adiarFechar(); }

  // ── fechar sozinho ─────────────────────────────────────────────────────────────────────
  let timerFechar = null, ocupada = false, falando = false, trabalhando = false;
  function adiarFechar() {
    clearTimeout(timerFechar);
    timerFechar = setTimeout(() => {
      // Cartão fixado: a camada fica (com ele); a cápsula some sozinha só sem nada fixado.
      if (dentro || ocupada || falando || trabalhando || vivo || pilulaId || document.activeElement === campo || cartoes.querySelector(".cartao.fixo")) { adiarFechar(); return; }
      window.ely.fechar();
    }, ESPERA_FECHAR_MS);
  }

  // ── estado: o que ela está fazendo, o nível da voz e a fala ao vivo ────────────────────
  const ROTULOS = { listening: "Ouvindo…", processing: "Pensando…", speaking: "", idle: "" };
  let estadoAtual = "idle", ultimoStatus = "";
  /** Troca o texto do chip com um esmaecer curto (o texto novo entra por cima). */
  let vivo = false;
  function mostrarStatus(texto) {
    if (!texto && vivo && !resposta) texto = ely.classList.contains("olhando") ? "Vendo sua tela" : "Ao vivo, pode falar";
    if (texto === ultimoStatus) return;
    ultimoStatus = texto;
    estadoEl.classList.toggle("ve", !!texto);
    ely.classList.toggle("comtexto", !!texto);
    if (!texto) return;
    const novo = el("span", "st", texto);
    estadoEl.querySelector(".st:not(.sai)")?.classList.add("sai");
    estadoEl.appendChild(novo);
    setTimeout(() => { for (const v of estadoEl.querySelectorAll(".st.sai")) v.remove(); }, 260);
  }
  function mostrarEstado(s) {
    estadoAtual = s;
    ocupada = s === "listening" || s === "processing";
    nivelEl.classList.toggle("ve", s === "listening" || vivo);
    ely.classList.toggle("ouvindo", s === "listening");
    if (s === "listening") { clearTimeout(timerFala); falaParcial(""); }
    // "Pensando…" não apaga um estado mais específico que acabou de chegar ("Pesquisando…").
    if (s === "listening" || (s === "processing" && (!ultimoStatus || ultimoStatus === ROTULOS.listening)) || s === "idle" || s === "speaking") mostrarStatus(ROTULOS[s] ?? "");
    adiarFechar();
  }

  // Nível da voz: 5 barrinhas, cada uma com um "jeito" (a do meio mais alta), subindo rápido e caindo devagar.
  const barras = [...nivelEl.children];
  const nivelBarras = new Float32Array(barras.length);
  let nivelAlvo = 0, nivelLigado = false;
  function quadroNivel() {
    if (!nivelEl.classList.contains("ve")) { nivelLigado = false; for (const b of barras) b.style.transform = "scaleY(0.15)"; return; }
    const t = performance.now() / 1000;
    barras.forEach((b, i) => {
      const forma = [0.55, 0.85, 1, 0.8, 0.6][i] ?? 0.7;
      const alvo = Math.min(1, 0.12 + nivelAlvo * 7 * forma * (0.8 + 0.2 * Math.sin(t * 13 + i * 1.7)));
      nivelBarras[i] += (alvo - nivelBarras[i]) * (alvo > nivelBarras[i] ? 0.55 : 0.18);
      b.style.transform = `scaleY(${nivelBarras[i].toFixed(3)})`;
    });
    requestAnimationFrame(quadroNivel);
  }
  function nivelDaVoz(v) {
    nivelAlvo = v;
    if (!nivelLigado && nivelEl.classList.contains("ve")) { nivelLigado = true; requestAnimationFrame(quadroNivel); }
  }

  // Fala ao vivo (Parakeet) na cápsula: SÓ o que ele está dizendo agora (13/11, o dono não
  // quer histórico). Some 1,2 s depois que ele termina (a pergunta já vai no cartão da resposta).
  function falaParcial(t) {
    aoVivoEl.textContent = t;
    ely.classList.toggle("falou", !!t);
  }
  let timerFala = 0;
  function falaFinal(t) {
    if (t) falaParcial(t);
    clearTimeout(timerFala);
    timerFala = setTimeout(() => falaParcial(""), 1200);
  }

  // ── cartões soltos ─────────────────────────────────────────────────────────────────────
  function el(tag, cls, texto) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (texto != null) e.textContent = texto;
    return e;
  }

  /**
   * Onde um cartão novo nasce: do lado da cápsula que tem espaço, empilhado abaixo dos outros desta
   * resposta, e sempre inteiro na tela. Depois ele fica onde estiver (ou onde ele arrastar).
   */
  // 13/11: os cartões de uma resposta vão numa COLUNA (flex): o da resposta cresce com o texto e
  // os de baixo descem junto, sem se sobrepor. Arrastar um cartão tira ele da coluna (fica solto).
  let coluna = null;
  function novaPilha() {
    if (coluna && !coluna.children.length) coluna.remove();
    coluna = el("div", "coluna");
    // Do lado da cápsula que tem espaço, sempre inteira na tela.
    const L = 400, x = pos.x + LARGURA / 2 + 16 + L < telaW - 16 ? pos.x + LARGURA / 2 + 16 : Math.max(16, pos.x - LARGURA / 2 - 16 - L);
    const y = Math.max(16, Math.min(pos.y - 380, telaH - 436));
    coluna.style.left = `${x}px`; coluna.style.top = `${y}px`;
    coluna.style.maxHeight = `${telaH - y - 16}px`;
    cartoes.appendChild(coluna);
  }

  /** Um cartão solto: cabeçalho (arrastar, minimizar, fixar, fechar) e o corpo. Devolve o corpo. */
  function novoCartao(titulo = "") {
    const c = el("div", "cartao vidro interativo");
    const cab = el("div", "cab");
    const tit = el("span", "tit", titulo);
    const bMin = el("button", "bt min"); bMin.title = "Minimizar"; bMin.innerHTML = '<svg viewBox="0 0 16 16"><path d="M3 8h10"/></svg>';
    const bFix = el("button", "bt fix"); bFix.title = "Fixar (fica na tela)"; bFix.innerHTML = '<svg viewBox="0 0 16 16"><path d="M10 2l4 4-2.5 1-2.5 2.5.5 3-1.5 1.5L5.5 11 2 14.5 1.5 14 5 10.5 2.5 8 4 6.5l3 .5L9.5 4.5z"/></svg>';
    const bX = el("button", "bt x"); bX.title = "Fechar"; bX.innerHTML = '<svg viewBox="0 0 16 16"><path d="M4 4l8 8M12 4l-8 8"/></svg>';
    cab.append(tit, bMin, bFix, bX);
    const corpo = el("div", "corpo");
    c.append(cab, corpo);
    if (!coluna || !coluna.isConnected) novaPilha();
    // 14/11 (como o Roamies): no máximo 3 cartões soltos na tela — o mais antigo (não fixado) sai.
    const soltos = [...cartoes.querySelectorAll(".cartao:not(.fixo):not(.sai)")];
    if (soltos.length >= 3) fecharCartao(soltos[0]);
    coluna.appendChild(c);
    bMin.addEventListener("click", () => { c.classList.toggle("mini"); bMin.title = c.classList.contains("mini") ? "Abrir" : "Minimizar"; });
    bFix.addEventListener("click", () => { c.classList.toggle("fixo"); adiarFechar(); });
    bX.addEventListener("click", () => fecharCartao(c));
    // Duplo clique no cabeçalho também minimiza (como janela).
    cab.addEventListener("dblclick", (e) => { if (!e.target.closest(".bt")) c.classList.toggle("mini"); });
    arrastavel(c, cab);
    return corpo;
  }
  function tituloDo(corpo, t) { const tit = corpo?.parentElement?.querySelector(".tit"); if (tit && t) tit.textContent = t; }
  function fecharCartao(c) {
    if (resposta && resposta.c === c) resposta = null;
    c.classList.add("sai");
    setTimeout(() => { const col = c.parentElement; c.remove(); if (col?.classList.contains("coluna") && !col.children.length && col !== coluna) col.remove(); }, 170);
  }

  // Arrastar pelo cabeçalho (pointer capture: não perde o cartão se o mouse correr).
  let arrastando = false;
  function arrastavel(c, cab) {
    let ox = 0, oy = 0, id = null;
    cab.addEventListener("pointerdown", (e) => {
      if (e.button !== 0 || e.target.closest(".bt")) return;
      id = e.pointerId; cab.setPointerCapture(id);
      const r = c.getBoundingClientRect();
      ox = e.clientX - r.left; oy = e.clientY - r.top;
      arrastando = true;
      c.classList.add("arrastando", "solto");
      // Sai da coluna (se estava) e vem para a frente, no mesmo lugar da tela.
      c.style.left = `${r.left}px`; c.style.top = `${r.top}px`;
      cartoes.appendChild(c);
    });
    cab.addEventListener("pointermove", (e) => {
      if (e.pointerId !== id) return;
      const x = Math.max(-c.offsetWidth + 80, Math.min(telaW - 80, e.clientX - ox));
      const y = Math.max(0, Math.min(telaH - 40, e.clientY - oy));
      c.style.left = `${x}px`; c.style.top = `${y}px`;
    });
    const soltar = (e) => {
      if (e.pointerId !== id) return;
      id = null; arrastando = false;
      c.classList.remove("arrastando");
      c.classList.add("movido");
    };
    cab.addEventListener("pointerup", soltar);
    cab.addEventListener("pointercancel", soltar);
    cab.addEventListener("lostpointercapture", soltar);
  }

  /** Pergunta nova: some o que não está fixado. */
  function limpar() {
    for (const c of [...cartoes.children]) if (!c.classList.contains("fixo")) fecharCartao(c);
    esconderBalao();
    esperando.clear();
    coluna = null;
    limparMarcas();
  }

  /**
   * A resposta: 14/11 (o dono: "o texto fica muito longe") — num balão colado na cápsula, como
   * no Roamies, e não mais num cartão lá do lado. O texto chega aos poucos; os desenhos e telas
   * continuam em cartões (arrastáveis).
   */
  let resposta = null;
  function cartaoResposta() {
    if (resposta) return resposta;
    balaoTexto.textContent = "";
    balaoTexto.appendChild(el("span", "cursor"));
    balao.classList.add("ve");
    resposta = { c: balao, t: balaoTexto, bruto: "", fechado: false };
    return resposta;
  }
  function esconderBalao() {
    balao.classList.remove("ve");
    balaoTexto.textContent = "";
    resposta = null;
  }
  /** Negrito do markdown vira <b>; o resto entra como texto (nada de HTML vindo do modelo). */
  function pintarTexto(alvo, bruto, comCursor) {
    alvo.textContent = "";
    // As cercas de código (```) não aparecem cruas no balão.
    const limpo = bruto.replace(/^#{1,6}\s+/gm, "").replace(/^\s*[-*]\s+/gm, "• ").replace(/^\s*```\w*\s*$/gm, "");
    for (const [i, parte] of limpo.split(/\*\*/).entries()) {
      if (!parte) continue;
      alvo.appendChild(i % 2 ? el("b", null, parte) : document.createTextNode(parte));
    }
    if (comCursor) alvo.appendChild(el("span", "cursor"));
    // O balão rola sozinho junto com o texto novo.
    if (alvo === balaoTexto) balao.scrollTop = balao.scrollHeight;
  }
  let pintura = 0;
  function chegouPedaco(token) {
    const r = cartaoResposta("");
    // Pedaço atrasado de uma resposta que já fechou: ignora (ele repintava o cursor no fim).
    if (r.fechado) return;
    r.bruto += token;
    if (!pintura) { pintura = 1; noQuadro(() => { pintura = 0; pintarTexto(r.t, r.bruto, !r.fechado); }); }
  }
  function respostaFinal(texto) {
    const r = cartaoResposta("");
    r.bruto = String(texto || r.bruto);
    r.fechado = true;
    pintarTexto(r.t, r.bruto, false);
    mostrarStatus("");
  }

  // Esqueleto enquanto o desenho ou a tela vem.
  const esperando = new Map();
  function esqueleto(chave) {
    if (esperando.has(chave)) return esperando.get(chave);
    const corpo = novoCartao(chave === "desenho" ? "Desenhando…" : "Montando a tela…");
    corpo.appendChild(el("div", "esqueleto"));
    esperando.set(chave, corpo);
    return corpo;
  }
  function soltarEsqueleto(chave) {
    const corpo = esperando.get(chave);
    esperando.delete(chave);
    if (corpo) fecharCartao(corpo.parentElement);
  }
  function lugarDe(chave, titulo) {
    const corpo = esperando.get(chave);
    esperando.delete(chave);
    if (!corpo) return novoCartao(titulo);
    corpo.textContent = "";
    tituloDo(corpo, titulo);
    return corpo;
  }

  // ── modelo 3D em pontos (13/11): cada peça vira uma nuvem de pontos
  // na superfície, a cena gira devagar e cada peça faz o movimento dela (gira, orbita, desliza, pulsa).
  function pontosDaForma(forma, n) {
    const p = [], ouro = Math.PI * (3 - Math.sqrt(5));
    for (let i = 0; i < n; i++) {
      const u = i / n, th = ouro * i;
      if (forma === "esfera") { const y = 1 - 2 * u, r = Math.sqrt(1 - y * y); p.push([Math.cos(th) * r, y, Math.sin(th) * r]); }
      else if (forma === "caixa") { const f = i % 6, a = ((i * 0.618) % 1) * 2 - 1, b = ((i * 0.382 + u) % 1) * 2 - 1; const s = f % 2 ? 1 : -1; p.push(f < 2 ? [s, a, b] : f < 4 ? [a, s, b] : [a, b, s]); }
      else if (forma === "cilindro") { const y = u * 2 - 1; p.push([Math.cos(th), i % 7 === 0 ? (i % 14 ? 1 : -1) : y, Math.sin(th)]); }
      else if (forma === "cone") { const y = u * 2 - 1, r = (1 - y) / 2; p.push([Math.cos(th) * r, y, Math.sin(th) * r]); }
      else { const a = th, b = (i * 2.399) % (Math.PI * 2); p.push([(1 + 0.3 * Math.cos(b)) * Math.cos(a) / 1.3, 0.3 * Math.sin(b) / 1.3, (1 + 0.3 * Math.cos(b)) * Math.sin(a) / 1.3]); }
    }
    return p;
  }
  function modelo3d(c, d) {
    const tela = el("canvas", "modelo3d");
    c.appendChild(tela);
    const ctx = tela.getContext("2d");
    const pecas = d.partes.map((q, i) => ({ ...q, pts: pontosDaForma(q.forma, Math.round(90 + Math.min(1, (q.sx + q.sy + q.sz) / 1.5) * 160)), cor: cor(q.tom, i % 2 ? "b" : "a"), fase: i * 1.7 }));
    const legenda = el("div", "legenda");
    for (const q of pecas) if (q.rotulo) { const s = el("span"); const b = el("i"); b.style.background = q.cor; s.append(b, document.createTextNode(q.rotulo)); legenda.appendChild(s); }
    if (legenda.childNodes.length) c.appendChild(legenda);
    if (d.legenda) c.appendChild(el("p", "nota", d.legenda));
    let t0 = performance.now(), ativo = true;
    function quadro(agora) {
      if (!tela.isConnected || !palco.classList.contains("aberto")) { ativo = false; return; }
      const dpr = Math.min(2, devicePixelRatio || 1), W = Math.round(tela.clientWidth * dpr), H = Math.round(tela.clientHeight * dpr);
      if (tela.width !== W || tela.height !== H) { tela.width = W; tela.height = H; }
      ctx.clearRect(0, 0, W, H);
      const t = (agora - t0) / 1000, devagar = reduzir();
      const rot = devagar ? 0.6 : t * 0.35, cr = Math.cos(rot), sr = Math.sin(rot), inc = 0.42, ci = Math.cos(inc), si = Math.sin(inc);
      const esc = Math.min(W, H) * 0.36;
      const lista = [];
      for (const q of pecas) {
        let ox = q.x, oy = q.y, oz = q.z, s = 1, giro = 0;
        if (!devagar) {
          if (q.movimento === "orbita") { const a = t * 0.9 + q.fase, cx = Math.cos(a), sx = Math.sin(a); [ox, oz] = [q.x * cx - q.z * sx, q.x * sx + q.z * cx]; if (!q.x && !q.z) ox = 0.6 * cx, oz = 0.6 * sx; }
          else if (q.movimento === "desliza") { const k = Math.sin(t * 2.2 + q.fase) * 0.35; if (q.eixo === "x") ox += k; else if (q.eixo === "z") oz += k; else oy += k; }
          else if (q.movimento === "pulsa") s = 1 + 0.12 * Math.sin(t * 4 + q.fase);
          else if (q.movimento === "gira") giro = t * 1.6;
        }
        const cg = Math.cos(giro), sg = Math.sin(giro);
        for (const [px, py, pz] of q.pts) {
          let x = px * q.sx * s, y = py * q.sy * s, z = pz * q.sz * s;
          [x, z] = [x * cg - z * sg, x * sg + z * cg];
          x += ox; y += oy; z += oz;
          const x1 = x * cr + z * sr, z1 = -x * sr + z * cr;
          const y2 = y * ci - z1 * si, z2 = y * si + z1 * ci;
          const f = 3 / (3 - z2);
          lista.push([W / 2 + x1 * esc * f, H / 2 - y2 * esc * f, z2, f, q.cor]);
        }
      }
      lista.sort((a, b) => a[2] - b[2]);
      for (const [x, y, z, f, c2] of lista) {
        const prof = Math.max(0, Math.min(1, (z + 1.4) / 2.8));
        ctx.globalAlpha = 0.25 + prof * 0.75;
        ctx.fillStyle = c2;
        ctx.beginPath(); ctx.arc(x, y, (0.8 + prof * 1.5) * f * dpr, 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalAlpha = 1;
      requestAnimationFrame(quadro);
    }
    requestAnimationFrame(quadro);
    void ativo;
  }

  const DESENHOS = {
    modelo: modelo3d,
    foto(c, d) {
      if (!d.src) return;
      const img = el("img", "foto");
      img.src = d.src; img.alt = d.legenda || d.busca || "";
      c.appendChild(img);
      if (d.legenda) c.appendChild(el("p", "nota", d.legenda));
    },
    conta(c, d) {
      const lista = el("div", "conta");
      d.passos.forEach((p, i) => {
        const linha = el("div", "linha-conta"); linha.style.animationDelay = `${i * 260}ms`;
        linha.append(el("div", "expr", p.expr));
        if (p.nota) linha.append(el("div", "nota", p.nota));
        lista.appendChild(linha);
      });
      c.appendChild(lista);
    },
    quiz(c, d) {
      let certos = 0, feitos = 0;
      const placar = el("div", "placar", `0 de ${d.perguntas.length}`);
      d.perguntas.forEach((q, k) => {
        const bloco = el("div", "pergunta-quiz");
        bloco.appendChild(el("div", "enunciado", `${k + 1}. ${q.texto}`));
        const ops = el("div", "opcoes");
        for (const o of q.opcoes) {
          const b = el("button", "opcao", o);
          b.addEventListener("click", () => {
            if (bloco.classList.contains("respondida")) return;
            bloco.classList.add("respondida");
            const certo = o === q.resposta;
            b.classList.add(certo ? "certa" : "errada");
            if (!certo) for (const x of ops.children) if (x.textContent === q.resposta) x.classList.add("certa");
            if (q.explica) bloco.appendChild(el("div", "explica", q.explica));
            feitos++; if (certo) certos++;
            placar.textContent = `${certos} de ${d.perguntas.length}${feitos === d.perguntas.length ? (certos === feitos ? " — mandou bem!" : "") : ""}`;
          });
          ops.appendChild(b);
        }
        bloco.appendChild(ops);
        c.appendChild(bloco);
      });
      c.appendChild(placar);
    },
    botoes(c, d) {
      const linha = el("div", "botoes-acao");
      for (const b of d.itens) {
        const bt = el("button", "acao", b.texto);
        bt.addEventListener("click", () => {
          if (b.faz === "perguntar") perguntar(b.valor);
          else if (b.faz === "abrir") window.ely.abrir(b.valor);
          else navigator.clipboard.writeText(b.valor).then(() => { bt.textContent = "Copiado"; setTimeout(() => (bt.textContent = b.texto), 1200); }).catch(() => { bt.textContent = "Não copiou"; setTimeout(() => (bt.textContent = b.texto), 1600); });
        });
        linha.appendChild(bt);
      }
      c.appendChild(linha);
    },
    cartao(c, d) {
      if (d.titulo) c.appendChild(el("h3", null, d.titulo));
      if (d.texto) c.appendChild(el("p", null, d.texto));
      if (d.itens?.length) { const ul = el("ul"); for (const i of d.itens) ul.appendChild(el("li", null, i)); c.appendChild(ul); }
    },
    passos(c, d) {
      if (d.titulo) c.appendChild(el("h3", null, d.titulo));
      const ol = el("ol", "passos");
      d.itens.forEach((i, n) => {
        const li = el("li"); li.style.animationDelay = `${n * 70}ms`;
        const div = el("div", null, i.titulo);
        if (i.nota) div.appendChild(el("small", null, i.nota));
        li.appendChild(div); ol.appendChild(li);
      });
      c.appendChild(ol);
    },
    linhaDoTempo(c, d) {
      if (d.titulo) c.appendChild(el("h3", null, d.titulo));
      const t = el("div", "tempo");
      d.eventos.forEach((e, n) => { const div = el("div"); div.style.animationDelay = `${n * 70}ms`; div.append(el("b", null, e.quando), document.createTextNode(e.texto)); t.appendChild(div); });
      c.appendChild(t);
    },
    barras(c, d) {
      if (d.titulo) c.appendChild(el("h3", null, d.titulo));
      const max = Math.max(...d.itens.map((i) => Math.abs(i.valor)), 1e-9);
      const fmt = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 2 });
      d.itens.forEach((i, n) => {
        const b = el("div", "barra");
        const rot = el("div", "rot"); rot.append(el("span", null, i.rotulo), el("span", null, `${fmt.format(i.valor)}${d.unidade ? ` ${d.unidade}` : ""}`));
        const tr = el("div", "trilho"), en = el("div", "enche");
        en.style.width = `${Math.max(2, (Math.abs(i.valor) / max) * 100)}%`;
        en.style.background = `linear-gradient(90deg, ${cor(i.tom, n % 2 ? "b" : "a")}, color-mix(in srgb, ${cor(i.tom, n % 2 ? "b" : "a")} 55%, white))`;
        en.style.animationDelay = `${n * 60}ms`;
        tr.appendChild(en); b.append(rot, tr); c.appendChild(b);
      });
    },
    tabela(c, d) {
      if (d.titulo) c.appendChild(el("h3", null, d.titulo));
      const t = el("table"), cab = el("tr");
      for (const col of d.colunas) cab.appendChild(el("th", null, col));
      t.appendChild(cab);
      for (const linha of d.linhas) {
        const tr = el("tr");
        for (let i = 0; i < d.colunas.length; i++) {
          const v = String(linha[i] ?? "");
          const s = v.trim().toLowerCase();
          tr.appendChild(s === "sim" ? el("td", "sim", "✓") : s === "não" || s === "nao" ? el("td", "nao", "✗") : el("td", null, v));
        }
        t.appendChild(tr);
      }
      c.appendChild(t);
    },
    fluxo(c, d) {
      if (d.titulo) c.appendChild(el("h3", null, d.titulo));
      // Camadas pela distância a partir de quem não tem entrada (uma volta só; ciclo não trava).
      const entra = new Map(d.nos.map((n) => [n.id, 0]));
      for (const l of d.ligacoes) entra.set(l.para, (entra.get(l.para) || 0) + 1);
      const nivelDe = new Map();
      const raizes = d.nos.filter((n) => !entra.get(n.id));
      const fila = (raizes.length ? raizes : [d.nos[0]]).map((n) => [n.id, 0]);
      while (fila.length) {
        const [id, nv] = fila.shift();
        if (nivelDe.has(id) || nv > 8) continue;
        nivelDe.set(id, nv);
        for (const l of d.ligacoes) if (l.de === id) fila.push([l.para, nv + 1]);
      }
      let extra = Math.max(0, ...nivelDe.values()) + 1;
      for (const n of d.nos) if (!nivelDe.has(n.id)) nivelDe.set(n.id, extra++);
      const caixa = el("div", "fluxo");
      const camadas = [];
      const nos = new Map();
      d.nos.forEach((n, i) => {
        const nv = nivelDe.get(n.id);
        if (!camadas[nv]) camadas[nv] = el("div", "camada");
        const no = el("div", `no ${n.forma || "caixa"}`, n.texto);
        no.style.setProperty("--cor", cor(n.tom));
        no.style.animationDelay = `${i * 60}ms`;
        camadas[nv].appendChild(no);
        nos.set(n.id, no);
      });
      for (const cam of camadas) if (cam) caixa.appendChild(cam);
      const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      caixa.appendChild(svg);
      c.appendChild(caixa);
      // As linhas saem depois do layout (posição real de cada caixa).
      noQuadro(() => {
        const base = caixa.getBoundingClientRect();
        for (const l of d.ligacoes) {
          const a = nos.get(l.de)?.getBoundingClientRect(), b = nos.get(l.para)?.getBoundingClientRect();
          if (!a || !b) continue;
          const x1 = a.left + a.width / 2 - base.left, y1 = a.bottom - base.top, x2 = b.left + b.width / 2 - base.left, y2 = b.top - base.top;
          const sobe = y2 <= y1;
          const p = document.createElementNS("http://www.w3.org/2000/svg", "path");
          const meio = (y1 + y2) / 2;
          p.setAttribute("d", sobe ? `M${x1},${a.top - base.top} C${x1 + 40},${y1 - 30} ${x2 + 40},${y2 + 30} ${x2},${b.bottom - base.top}` : `M${x1},${y1} C${x1},${meio} ${x2},${meio} ${x2},${y2}`);
          if (l.andando) p.setAttribute("class", "andando");
          svg.appendChild(p);
          if (l.rotulo) {
            const t = document.createElementNS("http://www.w3.org/2000/svg", "text");
            t.setAttribute("x", String((x1 + x2) / 2 + 6)); t.setAttribute("y", String(meio + 3));
            t.textContent = l.rotulo; svg.appendChild(t);
          }
        }
      });
    },
    diagrama(c, d) {
      if (d.titulo) c.appendChild(el("h3", null, d.titulo));
      const NS = "http://www.w3.org/2000/svg";
      const svg = document.createElementNS(NS, "svg");
      // Escala ×100 (12/11): texto de 0,08 unidade num viewBox de 2,5 o Chromium não desenha.
      svg.setAttribute("viewBox", "-125 -125 250 250");
      const legenda = el("div", "legenda");
      const defs = document.createElementNS(NS, "defs");
      defs.innerHTML = '<marker id="ponta" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="context-stroke"/></marker>';
      svg.appendChild(defs);
      // Maiores primeiro (o anel grande não cobre o ponto do meio).
      const caixaX = [Infinity, -Infinity], caixaY = [Infinity, -Infinity];
      const rotulos = [];
      const caber = (cx, cy, r) => {
        caixaX[0] = Math.min(caixaX[0], cx - r); caixaX[1] = Math.max(caixaX[1], cx + r);
        caixaY[0] = Math.min(caixaY[0], cy - r - 12); caixaY[1] = Math.max(caixaY[1], cy + r);
      };
      const partes = d.partes.map((p) => ({ ...p, x: p.x * 100, y: p.y * 100, r: p.r * 100, x2: p.x2 == null ? null : p.x2 * 100, y2: p.y2 == null ? null : p.y2 * 100 })).sort((p, q) => (q.forma === "seta" ? -1 : q.r) - (p.forma === "seta" ? -1 : p.r));
      partes.forEach((p, i) => {
        // Preto só serve de preenchimento (o miolo do buraco negro); em linha some no fundo escuro.
        const c1 = cor(p.tom === "preto" && p.forma !== "circulo" ? "branco" : p.tom, i % 2 ? "b" : "a");
        const x = p.x, y = -p.y;
        let forma;
        if (p.forma === "seta") {
          forma = document.createElementNS(NS, "line");
          forma.setAttribute("x1", x); forma.setAttribute("y1", y);
          forma.setAttribute("x2", p.x2 ?? x + 40); forma.setAttribute("y2", -(p.y2 ?? p.y));
          forma.setAttribute("stroke", c1); forma.setAttribute("stroke-width", "2.5"); forma.setAttribute("marker-end", "url(#ponta)");
        } else {
          forma = document.createElementNS(NS, "circle");
          forma.setAttribute("cx", x); forma.setAttribute("cy", y);
          forma.setAttribute("r", p.forma === "ponto" ? Math.min(p.r, 5) : p.r);
          if (p.forma === "anel") {
            forma.setAttribute("fill", "none"); forma.setAttribute("stroke", c1); forma.setAttribute("stroke-width", String(Math.max(2, p.r * 0.09)));
            if (p.movimento === "gira") forma.setAttribute("stroke-dasharray", `${p.r * 0.5} ${p.r * 0.25}`);
          } else {
            forma.setAttribute("fill", p.forma === "ponto" ? c1 : `color-mix(in srgb, ${c1} 78%, transparent)`);
            if (p.forma === "circulo") forma.setAttribute("stroke", "rgba(255,255,255,.18)"), forma.setAttribute("stroke-width", "0.8");
          }
        }
        let alvo = forma;
        if (p.movimento === "orbita" && p.forma !== "seta") {
          const g = document.createElementNS(NS, "g");
          g.setAttribute("class", "orbita");
          const dist = Math.hypot(p.x, p.y) / 100;
          g.style.setProperty("--t", `${(5 + dist * 7).toFixed(1)}s`);
          g.style.animationDelay = `-${(i * 1.3).toFixed(1)}s`;
          g.appendChild(forma);
          alvo = g;
        } else if (p.movimento === "pulso" || p.movimento === "gira") {
          forma.setAttribute("class", p.movimento);
        }
        svg.appendChild(alvo);
        // O quadro do desenho (o que a parte ocupa; em órbita, o círculo inteiro que ela percorre).
        if (p.forma === "seta") { caber(x, y, 0); caber(p.x2 ?? x + 40, -(p.y2 ?? p.y), 0); }
        else if (p.movimento === "orbita") caber(0, 0, Math.hypot(x, y) + p.r);
        else caber(x, y, p.forma === "ponto" ? Math.min(p.r, 5) : p.r);
        if (p.rotulo && p.movimento !== "orbita") caixaX[1] = Math.max(caixaX[1], x + p.r * 0.72 + 6 + p.rotulo.length * 4.6);
        if (p.rotulo) {
          if (p.movimento === "orbita") {
            const item = el("span"); const bol = el("i"); bol.style.background = c1;
            item.append(bol, document.createTextNode(p.rotulo)); legenda.appendChild(item);
          } else {
            const t = document.createElementNS(NS, "text");
            const r = p.forma === "seta" ? 0 : p.forma === "ponto" ? 5 : p.r;
            // Rótulo do lado de fora, à direita (ou à esquerda, perto da borda direita).
            const seta = p.forma === "seta";
            const dir = x + r + 6 < 85;
            // Seta: o rótulo no meio dela, por cima da linha; o resto, do lado de fora da forma.
            const mx = seta ? (x + (p.x2 ?? x + 40)) / 2 : 0, my = seta ? Math.min(y, -(p.y2 ?? p.y)) - 6 : 0;
            const tx = seta ? mx : dir ? x + r * 0.72 + 6 : x - r * 0.72 - 6;
            let ty = seta ? my : y - r * 0.72 - 3;
            // Sem rótulo em cima de rótulo (anéis do mesmo tamanho caíam no mesmo lugar): desce até achar vaga.
            const larg = p.rotulo.length * 4.6;
            const caixaDe = (yy) => seta ? [tx - larg / 2, yy - 9, tx + larg / 2, yy + 2] : dir ? [tx, yy - 9, tx + larg, yy + 2] : [tx - larg, yy - 9, tx, yy + 2];
            const bate = (b) => rotulos.some((o) => b[0] < o[2] && b[2] > o[0] && b[1] < o[3] && b[3] > o[1]);
            for (let k = 0; k < 10 && bate(caixaDe(ty)); k++) ty += 11;
            rotulos.push(caixaDe(ty));
            t.setAttribute("x", String(tx));
            t.setAttribute("y", String(ty));
            t.setAttribute("text-anchor", seta ? "middle" : dir ? "start" : "end");
            t.textContent = p.rotulo;
            svg.appendChild(t);
          }
        }
      });
      for (const r of rotulos) { caixaX[0] = Math.min(caixaX[0], r[0]); caixaX[1] = Math.max(caixaX[1], r[2]); caixaY[0] = Math.min(caixaY[0], r[1]); caixaY[1] = Math.max(caixaY[1], r[3]); }
      // Enquadra no que foi desenhado (o modelo nem sempre usa o quadro todo), com folga.
      if (Number.isFinite(caixaX[0])) {
        const m = 8, x0 = Math.max(-200, caixaX[0] - m), x1 = Math.min(200, caixaX[1] + m), y0 = Math.max(-160, caixaY[0] - m), y1 = Math.min(160, caixaY[1] + m);
        const w = Math.max(80, x1 - x0), h = Math.max(80, y1 - y0);
        svg.setAttribute("viewBox", `${x0 - (w - (x1 - x0)) / 2} ${y0 - (h - (y1 - y0)) / 2} ${w} ${h}`);
      }
      const caixa = el("div", "diagrama");
      caixa.appendChild(svg);
      c.appendChild(caixa);
      if (legenda.childNodes.length) c.appendChild(legenda);
      if (d.legenda) c.appendChild(el("p", null, d.legenda)).style.cssText = "margin:8px 0 0;font-size:12.5px;color:var(--apagado)";
    },
  };

  function mostrarCartoes(lista) {
    const validos = (lista || []).filter((d) => DESENHOS[d?.tipo]);
    if (!validos.length) { soltarEsqueleto("desenho"); return; }
    validos.forEach((d, i) => {
      // O título do cartão sobe para o cabeçalho (o h3 de dentro sai).
      const corpo = i === 0 ? lugarDe("desenho", d.titulo || "Desenho") : novoCartao(d.titulo || "Desenho");
      try { DESENHOS[d.tipo](corpo, { ...d, titulo: "" }); } catch (e) { console.warn("[lume] cartão falhou:", e); fecharCartao(corpo.parentElement); }
    });
    adiarFechar();
  }

  // ── marcas na tela (o guia de tela, 13/11) ─────────────────────────────────────────────
  // Os passos aparecem um por vez (o anterior fica mais apagado), cada um com a frase dele na
  // legenda embaixo; tudo some na próxima pergunta, no Esc, ao fechar ou em 30 s.
  const marcasEl = $("marcas"), legendaEl = $("legenda");
  const SVG = "http://www.w3.org/2000/svg";
  let timersMarcas = [];
  function svg(tag, attrs, pai) {
    const e = document.createElementNS(SVG, tag);
    for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v));
    if (pai) pai.appendChild(e);
    return e;
  }
  function limparMarcas() {
    for (const t of timersMarcas) clearTimeout(t);
    timersMarcas = [];
    marcasEl.textContent = "";
    legendaEl.classList.remove("ve");
  }
  function tracar(e) {
    try { const L = Math.ceil(e.getTotalLength()); e.style.setProperty("--L", L); } catch { /* sem comprimento */ }
  }
  function desenharMarca(g, m) {
    const pad = 6, x = m.x - pad, y = m.y - pad, w = m.w + pad * 2, h = m.h + pad * 2;
    if (m.tipo === "anel") {
      const r = svg("rect", { x, y, width: w, height: h, rx: Math.min(14, h / 2), class: "anel pulsa" }, g); tracar(r);
    } else if (m.tipo === "sublinhado") {
      const l = svg("line", { x1: m.x, y1: m.y + m.h + 4, x2: m.x + m.w, y2: m.y + m.h + 4, class: "sub tracar" }, g); tracar(l);
    } else if (m.tipo === "seta") {
      // De fora para dentro: vem do lado com mais espaço.
      const daDireita = m.x + m.w + 140 < telaW, deCima = m.y > 120;
      const ex = daDireita ? m.x + m.w + 8 : m.x - 8, ey = m.y + m.h / 2;
      const sx = daDireita ? ex + 110 : ex - 110, sy = deCima ? ey - 70 : ey + 70;
      const p = svg("path", { d: `M${sx},${sy} Q${(sx + ex) / 2},${sy} ${ex},${ey}`, class: "seta tracar" }, g); tracar(p);
      const ang = Math.atan2(ey - sy, ex - (sx + ex) / 2);
      const pt = (a, r) => `${ex - Math.cos(ang + a) * r},${ey - Math.sin(ang + a) * r}`;
      svg("polygon", { points: `${ex},${ey} ${pt(0.45, 13)} ${pt(-0.45, 13)}`, class: "ponta" }, g);
    } else if (m.tipo === "num") {
      svg("circle", { cx: m.x - 2, cy: m.y - 2, r: 12, class: "numc" }, g);
      const t = svg("text", { x: m.x - 2, y: m.y - 2, class: "numt" }, g); t.textContent = String(m.n || 1);
    } else if (m.tipo === "destaque") {
      const id = `buraco${Math.random().toString(36).slice(2, 7)}`;
      const mask = svg("mask", { id }, g);
      svg("rect", { x: 0, y: 0, width: telaW, height: telaH, fill: "white" }, mask);
      svg("rect", { x, y, width: w, height: h, rx: 12, fill: "black" }, mask);
      svg("rect", { x: 0, y: 0, width: telaW, height: telaH, mask: `url(#${id})`, class: "velado" }, g);
    }
    if (m.texto && (m.tipo === "rotulo" || m.tipo === "anel" || m.tipo === "seta")) {
      const rg = svg("g", { class: "rot" }, g);
      const largura = m.texto.length * 7.2 + 20;
      const embaixo = m.y + m.h + 40 < telaH;
      const rx = Math.max(8, Math.min(telaW - largura - 8, m.x + m.w / 2 - largura / 2)), ry = embaixo ? m.y + m.h + 12 : m.y - 40;
      svg("rect", { x: rx, y: ry, width: largura, height: 28, rx: 14 }, rg);
      const t = svg("text", { x: rx + 10, y: ry + 14 }, rg); t.textContent = m.texto;
    }
  }
  function mostrarMarcas(o) {
    limparMarcas();
    const passos = Array.isArray(o?.passos) ? o.passos : [];
    const PASSO_MS = 2600;
    passos.forEach((p, k) => {
      timersMarcas.push(setTimeout(() => {
        for (const ant of marcasEl.querySelectorAll(".passo")) ant.classList.add("antigo");
        const g = svg("g", { class: "passo" }, marcasEl);
        for (const m of p.marcas || []) { try { desenharMarca(g, m); } catch (e) { console.warn("[marca]", e); } }
        if (p.dizer) { legendaEl.textContent = passos.length > 1 ? `${k + 1}. ${p.dizer}` : p.dizer; legendaEl.classList.add("ve"); }
      }, k * PASSO_MS));
    });
    timersMarcas.push(setTimeout(limparMarcas, Math.max(30_000, passos.length * PASSO_MS + 15_000)));
    adiarFechar();
  }

  /** "Posso fazer isso?" — só para o que apaga ou desfaz algo de vez. */
  // 14/11 (o dono: "se tiver permissão, o botão flutuante escrito sim ou não"): uma pílula colada na
  // cápsula, com o que vai fazer e Sim / Não grandes. Uma por vez; sem resposta em 30 s some (= não).
  const pilula = $("pilula"), pilulaTexto = $("pilulaTexto");
  let pilulaId = null, pilulaTimer = null;
  function esconderPilula() { pilula.classList.remove("ve"); pilulaId = null; clearTimeout(pilulaTimer); }
  function pedirConfirmacao(o) {
    if (!o || typeof o.id !== "string") return;
    if (pilulaId && pilulaId !== o.id) window.ely.confirmar(pilulaId, false);
    pilulaId = o.id;
    pilulaTexto.textContent = String(o.texto || "Fazer isso?");
    pilula.classList.add("ve");
    clearTimeout(pilulaTimer);
    pilulaTimer = setTimeout(esconderPilula, 30_000);
    adiarFechar();
  }
  for (const b of pilula.querySelectorAll("button")) {
    b.addEventListener("click", () => {
      if (!pilulaId) return;
      window.ely.confirmar(pilulaId, b.classList.contains("sim"));
      esconderPilula();
    });
  }

  // ── tela (OpenUI), o mesmo renderer isolado do chat ──────────────────────────────────────
  const telas = new Map(); // contentWindow → { iframe, programa, cargas }
  function varsDaTela() {
    return {
      esquema: "escuro",
      vars: {
        "--iui-canvas": tema.surface, "--iui-ink": "#e6edf6", "--iui-muted": "#9aa4b5", "--iui-faint": "#9aa4b5", "--iui-on-ink": tema.bg,
        "--iui-accent": tema.purpleBright, "--iui-on-accent": "#111118",
        "--iui-surface": "rgba(255,255,255,0.06)", "--iui-surface-strong": "rgba(255,255,255,0.10)",
        "--iui-border": "rgba(255,255,255,0.10)", "--iui-border-strong": "rgba(255,255,255,0.18)",
        "--iui-radius-lg": "14px", "--iui-radius-xl": "16px",
        "--iui-chart-2": tema.cyan, "--iui-chart-3": tema.blobs?.[0] || tema.cyan, "--iui-chart-4": tema.blobs?.[2] || tema.purple,
      },
      reduzirMovimento: reduzir(),
    };
  }
  function mostrarTela(chave, programa) {
    const c = lugarDe(chave, "Tela");
    const f = el("iframe", "tela");
    f.setAttribute("sandbox", "allow-scripts");
    f.setAttribute("referrerpolicy", "no-referrer");
    f.title = "Tela da Ely";
    f.src = "ui/render.html";
    c.appendChild(f);
    // 14/11: a tela aqui é maior e tem "abrir grande" (tela cheia no ELYSIUM) e "salvar".
    c.parentElement?.classList.add("larga");
    // A coluna acompanha a largura (e entra na tela, se for passar da borda).
    const col = c.parentElement?.parentElement;
    if (col?.classList.contains("coluna")) {
      col.style.width = "520px";
      const x = parseFloat(col.style.left) || 0;
      if (x + 520 > telaW - 16) col.style.left = `${Math.max(16, telaW - 16 - 520)}px`;
    }
    const acoes = el("div", "acoes-tela");
    const grande = el("button", "acao-tela", "Abrir grande"), salvar = el("button", "acao-tela", "Salvar");
    grande.addEventListener("click", () => window.ely.telaGrande(programa));
    salvar.addEventListener("click", () => { window.ely.salvarTela(programa); salvar.textContent = "Salva ✓"; salvar.disabled = true; });
    acoes.append(grande, salvar);
    c.appendChild(acoes);
    const ctrl = { iframe: f, programa, cargas: 0 };
    telas.set(f.contentWindow, ctrl);
    f.addEventListener("load", () => {
      // Só a primeira carga é a tela; se navegar para fora, para de ouvir.
      if (++ctrl.cargas === 1) iniciarTela(ctrl); else telas.delete(f.contentWindow);
    });
  }
  function iniciarTela(ctrl) {
    const w = ctrl.iframe.contentWindow;
    if (!w) return;
    w.postMessage({ tipo: "config", internet: true, modo: "previa" }, "*");
    w.postMessage({ tipo: "programa", texto: ctrl.programa, tema: varsDaTela() }, "*");
  }
  window.addEventListener("message", (e) => {
    const ctrl = telas.get(e.source);
    const m = e.data;
    if (!ctrl || !m || typeof m !== "object" || typeof m.tipo !== "string") return;
    if (m.tipo === "pronta") iniciarTela(ctrl);
    else if (m.tipo === "altura" && Number.isFinite(m.px)) ctrl.iframe.style.height = `${Math.max(80, Math.min(460, Math.round(m.px)))}px`;
    else if (m.tipo === "acao" && m.acao === "perguntar" && typeof m.valor === "string" && m.valor.trim()) perguntar(m.valor.trim().slice(0, 2000));
    else if (m.tipo === "acao" && m.acao === "copiar" && typeof m.valor === "string") navigator.clipboard.writeText(m.valor.slice(0, 20000)).catch(() => {});
  });

  // ── digitar, falar, parar ──────────────────────────────────────────────────────────────
  /** Pergunta nova (campo ou botão de uma tela): limpa os cartões e já mostra a pergunta. */
  function perguntar(t) {
    if (!trabalhando) { falaFinal(t); limpar(); }
    window.ely.digitar(t);
  }
  function abrirCampo() {
    ely.classList.add("escrevendo");
    window.ely.focar();
    setTimeout(() => campo.focus(), 30);
    adiarFechar();
  }
  // O teclado volta para o programa dele; senão a camada invisível ficava com ele.
  function fecharCampo() { if (ely.classList.contains("escrevendo")) window.ely.soltar(); ely.classList.remove("escrevendo"); campo.value = ""; campo.blur(); }
  // Clicou fora e voltou: a camada tinha soltado o teclado.
  campo.addEventListener("pointerdown", () => window.ely.focar());
  // Arrastar pela cápsula inteira (menos os botões); clique no texto = escrever.
  let toque = null;
  bola.addEventListener("pointerdown", (e) => {
    if (e.button !== 0 || e.target.closest("button, input")) return;
    bola.setPointerCapture(e.pointerId);
    toque = { id: e.pointerId, sx: e.clientX, sy: e.clientY, px: pos.x, py: pos.y, moveu: false };
  });
  bola.addEventListener("pointermove", (e) => {
    if (!toque || e.pointerId !== toque.id) return;
    const dx = e.clientX - toque.sx, dy = e.clientY - toque.sy;
    if (!toque.moveu && Math.hypot(dx, dy) < 5) return;
    toque.moveu = true;
    porCapsula(toque.px + dx, toque.py + dy);
  });
  const soltar = (e) => {
    if (!toque || e.pointerId !== toque.id) return;
    const { moveu } = toque;
    toque = null;
    if (!moveu) { if (e.type === "pointerup") abrirCampo(); return; }
    lugar = { x: pos.x / telaW, y: pos.y / telaH };
    try { localStorage.setItem("lume.lugar", JSON.stringify(lugar)); } catch { /* sem disco: vale só agora */ }
  };
  bola.addEventListener("pointerup", soltar);
  bola.addEventListener("pointercancel", soltar);
  bola.addEventListener("lostpointercapture", soltar);
  $("mic").addEventListener("click", () => window.ely.ouvir());
  $("vivo").addEventListener("click", () => window.ely.aoVivo());
  $("olho").addEventListener("click", () => window.ely.olho());
  $("abrir").addEventListener("click", () => window.ely.janela());
  $("parar").addEventListener("click", () => window.ely.parar());
  $("fechar").addEventListener("click", () => window.ely.fechar());
  campo.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && campo.value.trim()) { const t = campo.value.trim(); fecharCampo(); perguntar(t); }
    else if (e.key === "Escape") fecharCampo(); // o que ele escreveu some, a cápsula fica
  });
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape" || e.target === campo) return;
    // Esc com marcas na tela: some com elas primeiro; de novo, fecha.
    if (marcasEl.childNodes.length) limparMarcas(); else window.ely.fechar();
  });

  // ── o trabalho: o caminho do cursor, o alvo e o texto saindo ───────────────────────────
  const rotaEl = $("rota"), caudaEl = $("cauda"), alvoEl = $("alvo"), rotuloEl = $("rotulo");
  let digitando = 0;
  function desenhar(d) {
    clearInterval(digitando);
    for (const e of [rotaEl, caudaEl, alvoEl]) e.classList.remove("ve");
    rotuloEl.classList.toggle("ve", !!d);
    if (!d) return;
    const por = (x, y) => { rotuloEl.style.transform = `translate(${Math.round(Math.max(8, Math.min(telaW - rotuloEl.offsetWidth - 8, x)))}px, ${Math.round(Math.max(8, Math.min(telaH - rotuloEl.offsetHeight - 8, y)))}px)`; };
    if (d.teclado) {
      let i = d.ritmo ? 0 : d.texto.length;
      const passo = () => { rotuloEl.textContent = d.ritmo ? d.texto.slice(0, i).slice(-160) || "…" : d.texto; por(d.de.x + 26, d.de.y + 26); };
      passo();
      if (d.ritmo) digitando = setInterval(() => { if (++i >= d.texto.length) clearInterval(digitando); passo(); }, d.ritmo);
      return;
    }
    void alvoEl.getBBox(); // recomeça a animação
    for (const [k, v] of Object.entries({ x: d.l - 6, y: d.t - 6, width: d.w + 12, height: d.h + 12, rx: Math.min(14, (d.h + 12) / 2) })) alvoEl.setAttribute(k, v);
    const dx = d.x - d.de.x, dy = d.y - d.de.y;
    const caminho = `M${d.de.x} ${d.de.y}Q${(d.de.x + d.x) / 2 - dy * 0.16} ${(d.de.y + d.y) / 2 + dx * 0.16} ${d.x} ${d.y}`;
    rotaEl.setAttribute("d", caminho); caudaEl.setAttribute("d", caminho);
    for (const e of [rotaEl, caudaEl, alvoEl]) e.classList.add("ve");
    rotuloEl.textContent = d.texto;
    const cima = d.t - 16 - rotuloEl.offsetHeight;
    por(d.l, cima > 8 ? cima : d.t + d.h + 16);
  }
  /** As respostas possíveis, um botão para cada; escrever outra coisa continua valendo. */
  function escolhas(opcoes) {
    const linha = el("div", "botoes-acao escolhas");
    for (const o of opcoes) { const b = el("button", "acao", o); b.addEventListener("click", () => perguntar(o)); linha.appendChild(b); }
    return linha;
  }
  /** Pedido de várias coisas: a lista com o que já foi. O clique passa por ela. */
  const listaEl = document.getElementById("lista");
  function mostrarLista(l) {
    listaEl.classList.toggle("mostra", l.length > 2);
    listaEl.replaceChildren(...l.map((p) => el("li", p.foi, p.texto)));
  }
  function mostrarTarefa(e) {
    if (!e) return;
    mostrarLista(e.trabalhando && !e.pergunta && !e.confirma ? e.parte?.lista ?? [] : []);
    if (e.trabalhando && !trabalhando) { limpar(); fecharCampo(); }
    // Acabou: volta para o lugar dela (tinha saído da frente do clique) e nada fica preso.
    if (!e.trabalhando && trabalhando) { toque = null; arrastando = false; evitar = null; voltarAoLugar(); if (e.fim?.texto) respostaFinal(e.fim.texto); }
    trabalhando = !!e.trabalhando;
    ely.classList.toggle("trabalhando", trabalhando);
    if (trabalhando) mostrarStatus((e.parte ? `${e.parte.de}/${e.parte.total} · ` : "") + (e.agora || "Olhando a tela"));
    if (e.confirma) pedirConfirmacao({ id: "tarefa", texto: e.confirma });
    else if (pilulaId === "tarefa") esconderPilula();
    if (e.pergunta) { const r = cartaoResposta(); r.bruto = e.pergunta; r.fechado = true; pintarTexto(r.t, r.bruto, false); if (e.opcoes?.length) r.t.appendChild(escolhas(e.opcoes)); if (e.apontar) fecharCampo(); else abrirCampo(); }
    else if (trabalhando && resposta) esconderBalao();
    ely.classList.toggle("apontar", !!e.apontar);
    adiarFechar();
  }

  // ── eventos do main ────────────────────────────────────────────────────────────────────
  window.ely.ao("lume:abrir", (o) => {
    movimento = typeof o?.movimento === "string" ? o.movimento : "";
    document.documentElement.classList.toggle("reduzir", reduzir());
    aplicarTema(o);
    if (o?.tela) medir(o.tela);
    if (o?.cursor) { cursor.x = o.cursor.x; cursor.y = o.cursor.y; }
    // O main acabou de mandar o mouse atravessar: os dois recomeçam iguais.
    dentro = false; toque = null; arrastando = false;
    voltarAoLugar();
    if (palco.classList.contains("aberto") && !palco.classList.contains("fechando")) { adiarFechar(); return; }
    // Os cartões fixados ficam; o resto da vez anterior sai.
    for (const c of [...cartoes.children]) if (!c.classList.contains("fixo")) c.remove();
    esconderBalao();
    esperando.clear();
    coluna = null;
    fecharCampo();
    aoVivoEl.textContent = "";
    ultimoStatus = ""; estadoEl.textContent = ""; estadoEl.classList.remove("ve");
    palco.classList.remove("fechando");
    void palco.offsetWidth;
    $("ideias").classList.remove("ve");
    palco.classList.add("aberto");
    adiarFechar();
  });
  const ideias = $("ideias");
  window.ely.ao("lume:sugestoes", (s) => {
    ideias.replaceChildren(...(s?.pedidos ?? []).slice(0, 3).map((p) => { const b = el("button", "", String(p)); b.type = "button"; b.addEventListener("click", () => { ideias.classList.remove("ve"); perguntar(p); }); return b; }));
    ideias.classList.toggle("ve", ideias.children.length > 0 && !trabalhando && !resposta);
  });
  window.ely.ao("lume:cursor", (o) => {
    if (!o) return;
    cursor.x = o.x; cursor.y = o.y;
    if (o.tela) { medir(o.tela); voltarAoLugar(); }
    marcarMouse(sobreClicavel());
  });
  window.ely.ao("lume:tarefa", mostrarTarefa);
  window.ely.ao("lume:desenho", desenhar);
  window.ely.ao("lume:afastar", (o) => { evitar = o && o.w > 0 ? o : null; voltarAoLugar(); });
  // Acabou enquanto ela estava fechada: nada do trabalho antigo fica para a próxima vez.
  window.ely.ao("lume:sossego", () => { trabalhando = false; toque = null; arrastando = false; evitar = null; ely.classList.remove("trabalhando", "apontar"); mostrarLista([]); if (pilulaId === "tarefa") esconderPilula(); desenhar(null); });
  // O próximo clique dele cai embaixo da cápsula: ela sai da frente, o clique atravessa, e volta no fim.
  window.ely.ao("lume:liberar", (o) => {
    if (o && document.elementFromPoint(o.x, o.y)?.closest(".interativo")) { atravessa = Date.now() + 900; marcarMouse(false); }
    const r = bola.getBoundingClientRect(), m = 20;
    if (!o || o.x < r.left - m || o.x > r.right + m || o.y < r.top - m || o.y > r.bottom + m) return;
    porCapsula(o.x > telaW / 2 ? 0 : telaW, pos.y);
  });
  window.ely.ao("lume:status", (t) => { if (typeof t === "string" && estadoAtual !== "idle" && !trabalhando) mostrarStatus(t); });
  window.ely.ao("voice:action-label", (t) => { if (typeof t === "string" && t && !/^Processando/.test(t) && !trabalhando) mostrarStatus(t); });
  window.ely.ao("voice:parcial", (t) => { if (typeof t === "string") falaParcial(t); });
  window.ely.ao("lume:marcas", (o) => mostrarMarcas(o));
  window.ely.ao("lume:confirmar", (o) => pedirConfirmacao(o));
  window.ely.ao("lume:fechar", () => {
    clearTimeout(timerFechar);
    dentro = false;
    fecharCampo();
    limparMarcas();
    desenhar(null);
    palco.classList.add("fechando");
    setTimeout(() => { if (palco.classList.contains("fechando")) palco.classList.remove("aberto", "fechando"); }, 200);
  });
  window.ely.ao("lume:aovivo-estado", (v) => {
    vivo = v === true;
    ely.classList.toggle("vivo", vivo);
    const b = $("vivo"); b.setAttribute("aria-pressed", vivo); b.title = vivo ? "Sair do ao vivo" : "Conversar ao vivo"; b.setAttribute("aria-label", b.title);
    nivelEl.classList.toggle("ve", vivo);
    if (vivo) esconderBalao(); else ultimoStatus = "?";
    if (!trabalhando) mostrarStatus("");
    adiarFechar();
  });
  window.ely.ao("lume:olho-estado", (v) => {
    ely.classList.toggle("olhando", v === true);
    const b = $("olho"); b.setAttribute("aria-pressed", v === true); b.title = v ? "Parar de mostrar" : "Mostrar minha tela"; b.setAttribute("aria-label", b.title);
    if (!trabalhando) mostrarStatus("");
  });
  // O que ele disse e o que o Lume respondeu na conversa ao vivo (lume-vivo.js).
  window.capsula = { ouviu: (t) => falaFinal(t), disse: (t) => respostaFinal(t), nivel: nivelDaVoz };
  window.ely.ao("lume:tema", (id) => aplicarTema(id));
  window.ely.ao("voice:state", (s) => mostrarEstado(String(s)));
  window.ely.ao("voice:audio-level", (v) => { const n = Number(v) || 0; nivelDaVoz(n); });
  window.ely.ao("voice:transcript", (t) => { falaFinal(String(t || "")); limpar(); cartaoResposta(String(t || "")); });
  window.ely.ao("chat:chunk", (t) => chegouPedaco(String(t ?? "")));
  window.ely.ao("voice:reply", (t) => respostaFinal(t));
  window.ely.ao("chat:reply", (t) => respostaFinal(t));
  window.ely.ao("voice:error", (t) => respostaFinal(t || "Tive um problema."));
  window.ely.ao("chat:error", (t) => respostaFinal(t || "Tive um problema."));
  window.ely.ao("chat:busy", () => respostaFinal("Um instante, ainda estou terminando o pedido anterior."));
  window.ely.ao("tts:falando", (f) => { falando = !!f; adiarFechar(); });
  window.ely.ao("lume:desenhando", () => esqueleto("desenho"));
  window.ely.ao("lume:cartoes", (o) => { if (o?.cartoes) mostrarCartoes(o.cartoes); else soltarEsqueleto("desenho"); });
  window.ely.ao("chat:tela", (o) => {
    if (!o || typeof o.id !== "string") return;
    if (o.estado === "gerando") esqueleto(o.id);
    // Só a tela que começou com o Lume aberto (uma geração antiga chegando agora não entra).
    else if (typeof o.programa === "string") { if (esperando.has(o.id)) mostrarTela(o.id, o.programa); }
    else if (o.falhou) soltarEsqueleto(o.id);
  });
})();
