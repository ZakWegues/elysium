// dashboard/js/esfera.js — o planeta no fundo do Chat (fase 21, pedido do dono em 12/10).
//
// Fica no fundo da conversa, girando e respirando. Quando alguém fala, ele se mexe com a voz: a
// poeira do anel fica ciano com a voz dele (o nível do microfone que o gravador já manda), roxa com
// a da Ely (o tempo de cada palavra, `ely:fala`), âmbar enquanto ela pensa. 23/12: era uma nuvem de
// 700 pontos; agora é o planeta do ícone (planeta-tela.js). Só desenha com o Chat à vista.

(() => {
  const centro = document.getElementById("center");
  const timeline = document.getElementById("timeline");
  if (!centro || !timeline) return;

  const canvas = document.createElement("canvas");
  canvas.id = "esfera";
  canvas.setAttribute("aria-hidden", "true");
  centro.prepend(canvas);
  const ctx = canvas.getContext("2d");

  const planeta = window.PlanetaTela.criar({ n: 230 });
  const L = window.EsferaLogica;

  const CORES = {
    parado:   [150, 120, 225],
    ouvindo:  [78, 205, 196],
    pensando: [240, 178, 64],
    falando:  [186, 140, 255],
  };
  let estadoApp = "idle";
  let falando = false;
  let cor = CORES.parado.slice();
  let alvoNivel = 0, nivel = 0;
  let fala = null; // { env, passo, t0 }
  let ligada = true;
  let vazio = true;
  let opac = 0.9;
  let claro = false;
  let t = 0;
  let ultimo = performance.now();
  let rodando = false;
  let corDoTema = null, corDoTemaEm = 0;

  // ── mouse (fase 23) ───────────────────────────────────────────────────────
  // O planeta NÃO segue nem inclina para o cursor. O que ele faz é mexer na poeira, grão a grão, como
  // num fluido: devagar, os de perto se afastam; rápido, os do caminho são jogados na direção do
  // movimento; clique espalha todos e eles voltam para o anel. O canvas continua sem pegar clique;
  // quem ouve é o #center.
  const mouse = { x: 0, y: 0, dentro: false, vx: 0, vy: 0, t: 0, dx: 0, dy: 0 };
  let fluidoAte = 0, explodir = false;
  let geom = { cx: 0, cy: 0, R: 1, dpr: 1 }; // do último quadro, em px do canvas
  const pulsos = []; // ondas: { t0, dentro } — clique sai de R a 2R; arquivo solto entra de 2R a R

  // ── pequenas interações (fase 22) ─────────────────────────────────────────
  let pedirNascer = true, nascerEm = 0;
  let teclaAmp = 0;
  let arrastoAte = 0; const arrasto = { x: 0, y: 0 };
  let noite = L.fatorNoturno(new Date().getHours());
  // Cada tecla no campo: micro-pulso e uma onda leve no lado de baixo (o do campo).
  window.addEventListener("ely:tecla", () => {
    if (movimentoReduzido()) return;
    nivel = L.pulsoDeTecla(nivel); teclaAmp = 1; acordar();
  });
  // Arquivo sendo arrastado sobre o chat: os pontos vão na direção do cursor; ao soltar, absorve.
  centro.addEventListener("dragover", (e) => {
    if (!e.dataTransfer?.types?.includes("Files")) return;
    const r = centro.getBoundingClientRect();
    arrasto.x = e.clientX - r.left; arrasto.y = e.clientY - r.top;
    arrastoAte = performance.now() + 180;
  });
  centro.addEventListener("drop", (e) => {
    if (!e.dataTransfer?.files?.length) return;
    arrastoAte = 0;
    if (!movimentoReduzido()) pulsos.push({ t0: performance.now(), dentro: true });
    nivel = Math.min(1, nivel + 0.25);
    acordar();
  });

  function ignorarAlvo(el) {
    return !!(el && el.closest && el.closest(".bubble, input, textarea, button, select, a, .pop"));
  }
  function sobreEsfera() {
    if (!mouse.dentro) return false;
    const d = Math.hypot(mouse.x * geom.dpr - geom.cx, mouse.y * geom.dpr - geom.cy);
    return d <= geom.R;
  }
  centro.addEventListener("pointermove", (e) => {
    const r = centro.getBoundingClientRect();
    const x = e.clientX - r.left, y = e.clientY - r.top;
    if (ignorarAlvo(e.target)) { mouse.dentro = false; centro.classList.remove("sobre-esfera"); return; }
    // Velocidade do cursor (px/s), suavizada; o deslocamento acumula até o próximo quadro.
    const agora = performance.now(), dtm = Math.max(1, agora - (mouse.t || agora - 16)) / 1000;
    if (mouse.dentro) {
      const ddx = x - mouse.x, ddy = y - mouse.y;
      mouse.dx += ddx; mouse.dy += ddy;
      mouse.vx = mouse.vx * 0.5 + (ddx / dtm) * 0.5;
      mouse.vy = mouse.vy * 0.5 + (ddy / dtm) * 0.5;
    }
    mouse.t = agora;
    mouse.x = x; mouse.y = y; mouse.dentro = true;
    centro.classList.toggle("sobre-esfera", vazio && ligada && sobreEsfera());
  });
  centro.addEventListener("pointerleave", () => {
    mouse.dentro = false; mouse.vx = mouse.vy = 0; centro.classList.remove("sobre-esfera");
  });
  centro.addEventListener("click", (e) => {
    if (!vazio || !ligada || ignorarAlvo(e.target) || !sobreEsfera()) return;
    // Clique: espalha como fluido (o impulso sai no próximo quadro, que sabe onde cada ponto está).
    if (!movimentoReduzido()) { explodir = true; fluidoAte = performance.now() + 1300; }
    nivel = Math.min(1, nivel + 0.15);
    acordar();
  });
  // Duplo clique na esfera: começa a ouvir, pelo mesmo caminho do botão do microfone.
  centro.addEventListener("dblclick", (e) => {
    if (!vazio || !ligada || ignorarAlvo(e.target) || !sobreEsfera()) return;
    document.getElementById("mic-btn")?.click();
  });

  function modo() {
    if (estadoApp === "listening") return "ouvindo";
    if (estadoApp === "processing") return "pensando";
    if (falando || estadoApp === "speaking" || fala) return "falando";
    return "parado";
  }

  // ── entradas ──────────────────────────────────────────────────────────────
  window.nx.onState?.((s) => { estadoApp = s; if (s !== "listening") alvoNivel = 0; acordar(); });
  window.nx.onFalando?.((f) => { falando = f; if (!f) fala = null; acordar(); });
  window.nx.onAudioLevel?.((v) => { if (estadoApp === "listening") alvoNivel = Math.min(1, Number(v) * 6); });
  window.nx.onElyFala?.((f) => {
    if (!f || !Array.isArray(f.envelope)) return;
    fala = { env: f.envelope, passo: f.passoMs || 33, t0: performance.now() };
    acordar();
  });

  // Conversa vazia: a esfera aparece inteira, no lugar do "EL". Com mensagens, ela recua.
  const olharVazio = () => {
    vazio = !!document.getElementById("chat-vazio") || timeline.querySelectorAll(".bubble, .trabalho").length === 0;
  };
  new MutationObserver(olharVazio).observe(timeline, { childList: true });
  olharVazio();

  function lerConfig() {
    let v = true;
    try { v = (typeof cfgAtual !== "undefined" && cfgAtual && cfgAtual.esferaChat === false) ? false : true; } catch { /* sem config ainda */ }
    if (v !== ligada) { ligada = v; document.body.classList.toggle("com-esfera", ligada); }
  }
  window.nx.getConfig?.().then((c) => { ligada = c?.esferaChat !== false; document.body.classList.toggle("com-esfera", ligada); acordar(); }).catch(() => {});
  document.body.classList.add("com-esfera");

  function movimentoReduzido() {
    try {
      if (typeof cfgAtual !== "undefined" && cfgAtual?.movimento === "nunca") return true;
      if (typeof cfgAtual !== "undefined" && cfgAtual?.movimento === "sempre") return false;
    } catch { /* */ }
    return matchMedia("(prefers-reduced-motion: reduce)").matches;
  }

  function visivel() {
    // 25/10: sem foco e com a Ely parada, a esfera também para (volta no foco ou quando ela ouve/fala).
    return ligada && !document.hidden && centro.offsetParent !== null && !centro.classList.contains("modo-self");
  }

  function ajustarTamanho() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = centro.clientWidth, h = centro.clientHeight;
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }
    return dpr;
  }
  new ResizeObserver(() => acordar()).observe(centro);
  document.addEventListener("visibilitychange", acordar);
  window.addEventListener("ely-estado", acordar);

  // Congelada sem foco (25/10): ao voltar, continua de onde parou, sem nascer de novo.
  let congelada = false;
  function acordar() {
    if (rodando) return;
    rodando = true;
    if (!congelada) pedirNascer = true;
    congelada = false;
    ultimo = performance.now();
    requestAnimationFrame(quadro);
  }

  // Um erro num quadro não pode parar a esfera para sempre (o `rodando` ficaria preso em true).
  function quadro(agora) {
    try { passo(agora); }
    catch (e) { console.error("[esfera] quadro falhou:", e); requestAnimationFrame(quadro); }
  }

  function passo(agora) {
    lerConfig();
    if (!visivel()) { rodando = false; congelada = false; ctx.clearRect(0, 0, canvas.width, canvas.height); return; }
    // 25/10: sem foco e com a Ely parada, congela no último quadro (volta no foco ou quando ela ouve/fala).
    if (!focoJanela && appState === "idle") { rodando = false; congelada = true; return; }
    const dt = Math.min(0.05, (agora - ultimo) / 1000);
    ultimo = agora;
    const lento = movimentoReduzido();
    // Primeiro quadro visível (app aberto, ou voltou para o Chat): o planeta nasce.
    if (pedirNascer) { pedirNascer = false; nascerEm = lento ? 0 : agora; }
    const kNascer = nascerEm ? (agora - nascerEm) / L.NASCER_MS : 1;
    if (kNascer >= 1) nascerEm = 0;
    const eNascer = nascerEm ? L.easeOutCubic(kNascer) : 1;
    const flash = nascerEm ? Math.sin(Math.PI * Math.min(1, kNascer)) * 0.12 : 0;
    teclaAmp *= 0.9;
    const arrastando = agora < arrastoAte && !lento;
    t += dt * (lento ? 0.35 : 1);

    // Nível: a voz dele (microfone), o envelope da Ely, ou um pulso de "pensando".
    const m = modo();
    if (fala) {
      const i = Math.floor((agora - fala.t0) / fala.passo);
      if (i >= fala.env.length) { fala = null; alvoNivel = 0; } else alvoNivel = fala.env[i] || 0;
    } else if (m === "falando") alvoNivel = 0.35 + 0.25 * Math.sin(t * 9);
    else if (m === "pensando") alvoNivel = 0.18 + 0.12 * Math.sin(t * L.RITMO_PENSANDO);
    else if (m === "parado") alvoNivel = 0;
    nivel += (alvoNivel - nivel) * (alvoNivel > nivel ? 0.35 : 0.08);
    const n = lento ? nivel * 0.5 : nivel;

    // Parada, a esfera é da cor de destaque do tema (ouro na Renascença, azul no Stark).
    if (agora - corDoTemaEm > 1000) {
      corDoTemaEm = agora;
      const v = getComputedStyle(document.documentElement).getPropertyValue("--purple-rgb").split(",").map(Number);
      if (v.length === 3 && v.every(Number.isFinite)) corDoTema = v.map(x => Math.min(255, x + 25));
      noite = L.fatorNoturno(new Date().getHours());
      claro = document.body.classList.contains("theme-claro");
    }
    const alvoCor = m === "parado" && corDoTema ? corDoTema : CORES[m];
    for (let k = 0; k < 3; k++) cor[k] += (alvoCor[k] - cor[k]) * 0.08;
    const tom = cor.map(Math.round), [cr, cg, cb] = tom;

    // A tela inteira apaga junto: apagar camada por camada deixaria ver uma através da outra.
    const alvoOpac = vazio ? (claro ? 1 : 1 - (1 - noite.brilho) * 0.5) : 0.16;
    opac += (alvoOpac - opac) * 0.06;
    canvas.style.opacity = opac.toFixed(3);

    const dpr = ajustarTamanho();
    const W = canvas.width, H = canvas.height;
    ctx.clearRect(0, 0, W, H);
    const cx = W / 2;
    const cy = H * (vazio ? 0.32 : 0.45);
    const base = Math.min(W, H) * (vazio ? 0.17 : 0.26);
    const R = base * (1 + 0.03 * Math.sin(t * 1.4 * noite.respira) + n * 0.14);
    geom = { cx, cy, R, dpr };

    const comMouse = mouse.dentro && vazio && !lento;
    const rapido = Math.hypot(mouse.vx, mouse.vy) > L.VEL_RAPIDA && (Math.abs(mouse.dx) + Math.abs(mouse.dy) > 0);
    mouse.dx = 0; mouse.dy = 0;
    if (!comMouse) { mouse.vx *= 0.8; mouse.vy *= 0.8; }
    planeta.desenhar(ctx, {
      cx, cy, R: R * 0.62, dpr, t, dt, nivel: Math.min(1, n + flash), cor: tom, nascer: eNascer, tecla: teclaAmp, lento, claro, giro: noite.giro,
      mouse: comMouse ? { x: mouse.x * dpr, y: mouse.y * dpr, rapido, vx: mouse.vx * dpr, vy: mouse.vy * dpr } : null,
      explodir: explodir && !lento, fluido: agora < fluidoAte,
      arrasto: arrastando ? { x: arrasto.x * dpr, y: arrasto.y * dpr } : null,
    });
    explodir = false;

    // Ondas: o clique sai de R até 1,4R; o arquivo solto entra de 1,4R até R. Finas e apagadas.
    for (let i = pulsos.length - 1; i >= 0; i--) {
      const k = (agora - pulsos[i].t0) / 700;
      if (k >= 1) { pulsos.splice(i, 1); continue; }
      const e = L.easeOutCubic(k);
      const raio = pulsos[i].dentro ? R * (1.4 - 0.4 * e) : R * (1 + 0.4 * e);
      ctx.strokeStyle = `rgba(${cr},${cg},${cb},${(1 - k) * 0.3})`;
      ctx.lineWidth = 1.2 * dpr;
      ctx.beginPath(); ctx.arc(cx, cy, raio, 0, Math.PI * 2); ctx.stroke();
    }

    requestAnimationFrame(quadro);
  }

  acordar();
})();
