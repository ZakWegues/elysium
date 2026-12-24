// dashboard/js/lume-janela.js — a janela do Lume (24/12): a prévia da tela com a mira, os passos e a
// conversa. Carregado SÓ pelo lume-janela.html; mora aqui para ir junto no build.
(() => {
  if (!window.ely || !document.getElementById("previa")) return;
  // O que o ajustes-lume.js usa do dashboard, aqui na janela.
  let recadoAte = 0;
  Object.assign(window, {
    nx: { lumeAjustes: window.ely.ajustes, lumeDados: window.ely.dados, lumeSenhas: window.ely.senhas, lumeTarefas: window.ely.tarefas },
    escHtml: (t) => String(t ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`),
    ico: (qual) => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${qual === "trash" ? '<path d="M4 7h16M9 7V4h6v3M6.5 7l1 13h9l1-13"/>' : '<circle cx="8" cy="14" r="4"/><path d="M11 11l9-9M16 6l3 3"/>'}</svg>`,
    showToast: (t) => { const r = document.getElementById("recado"); r.textContent = t; r.classList.add("ve"); clearTimeout(recadoAte); recadoAte = setTimeout(() => r.classList.remove("ve"), 2200); },
  });
  const $ = (id) => document.getElementById(id), raiz = document.documentElement;
  const falas = $("falas"), campo = $("campo"), duvida = $("duvida"), previa = $("previa"), ctx = previa.getContext("2d");

  let corDoCursor = "#f0b955";
  function aplicarTema(o) {
    if (o?.cor) corDoCursor = o.cor;
    const design = ["basico", "colorido"].includes(o?.design) ? o.design : "galatico", base = THEMES[o?.tema] || THEMES["basico-elisio"];
    const t = o?.claro && base.claro ? { ...base, ...base.claro } : base;
    raiz.dataset.design = design; raiz.classList.toggle("claro", o?.claro === true);
    raiz.classList.toggle("reduzir", o?.movimento === "nunca" || (o?.movimento !== "sempre" && matchMedia("(prefers-reduced-motion: reduce)").matches));
    for (const [k, v] of [["--a", t.purple], ["--a2", t.purpleBright], ["--b", t.cyan]]) design !== "basico" ? raiz.style.removeProperty(k) : raiz.style.setProperty(k, v);
  }

  // ── conversa ───────────────────────────────────────────────────────────────────────────
  let aberta = null; // a resposta que ainda está chegando
  function falar(texto, dele) {
    $("ideias")?.remove();
    const f = document.createElement("div");
    f.className = dele ? "fala dele" : "fala";
    f.textContent = texto;
    falas.appendChild(f);
    while (falas.children.length > 80) falas.firstElementChild.remove();
    falas.scrollTop = falas.scrollHeight;
    return f;
  }
  const limpo = (t) => String(t || "").replace(/^#{1,6}\s+/gm, "").replace(/\*\*/g, "").replace(/^\s*```\w*\s*$/gm, "");
  function pedaco(t) { aberta ??= { el: falar(""), bruto: "" }; aberta.bruto += t; aberta.el.textContent = limpo(aberta.bruto); falas.scrollTop = falas.scrollHeight; }
  function fechou(t) { const r = aberta; aberta = null; if (!t && !r) return; if (r) r.el.textContent = limpo(t || r.bruto); else falar(limpo(t)); falas.scrollTop = falas.scrollHeight; }
  function pedir(t) { falar(t, true); aberta = null; window.ely.digitar(t); }
  document.querySelector("form").addEventListener("submit", (e) => { e.preventDefault(); const t = campo.value.trim(); if (t) { campo.value = ""; pedir(t); } });
  $("ideias").addEventListener("click", (e) => { if (e.target.tagName === "BUTTON") pedir(e.target.textContent); });
  $("mic").addEventListener("click", () => window.ely.ouvir());
  $("parar").addEventListener("click", () => window.ely.parar());

  // ── tarefa ─────────────────────────────────────────────────────────────────────────────
  let idDaDuvida = "", desenhados = 0;
  function perguntar(id, texto) { idDaDuvida = id; duvida.querySelector("span").textContent = texto; duvida.classList.toggle("ve", !!id); }
  for (const b of duvida.querySelectorAll("button")) b.addEventListener("click", () => { if (idDaDuvida) window.ely.confirmar(idDaDuvida, b.className === "sim"); perguntar("", ""); });
  let ultimaPergunta = "", gravava = false;
  function tarefa(e) {
    if (!e) return;
    document.body.classList.toggle("trabalhando", !!e.trabalhando);
    if (e.trabalhando && document.body.classList.contains("ajustando")) ajustar(false);
    $("agora").textContent = e.trabalhando ? e.agora : "";
    if (e.fim?.texto && e.gravando === false && gravava) falar(e.fim.texto);
    gravava = e.gravando === true;
    if (e.confirma) perguntar("tarefa", e.confirma); else if (idDaDuvida === "tarefa") perguntar("", "");
    if (e.pergunta && e.pergunta !== ultimaPergunta) { falar(e.pergunta); campo.focus(); }
    ultimaPergunta = e.pergunta;
    if (e.passos.length < desenhados) { desenhados = 0; }
    if (!desenhados && e.passos.length) $("passos").textContent = "";
    for (; desenhados < e.passos.length; desenhados++) { const li = document.createElement("li"); li.textContent = e.passos[desenhados].texto; $("passos").appendChild(li); }
    $("passos").scrollTop = $("passos").scrollHeight;
  }

  // ── prévia: o quadro e a mira ──────────────────────────────────────────────────────────
  let pintando = false;
  async function quadro(q) {
    if (pintando || !q?.jpeg) return;
    pintando = true;
    try {
      const img = await createImageBitmap(new Blob([q.jpeg], { type: "image/jpeg" }));
      if (previa.width !== img.width || previa.height !== img.height) { previa.width = img.width; previa.height = img.height; }
      ctx.drawImage(img, 0, 0); img.close();
      if (document.body.classList.contains("trabalhando")) {
        const x = q.cursor.x * previa.width, y = q.cursor.y * previa.height;
        ctx.strokeStyle = corDoCursor; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.arc(x, y, 20, 0, Math.PI * 2); ctx.stroke();
      }
    } catch { /* quadro ruim: o próximo resolve */ }
    pintando = false;
  }

  // ── ajustes: os mesmos do ELYSIUM, menos a aparência ───────────────────────────────────
  const engrenagem = $("abrir-ajustes"), bloqueados = $("bloqueados");
  function aba(qual) {
    for (const b of document.querySelectorAll("#abas button")) b.setAttribute("aria-selected", b.dataset.aba === qual);
    for (const p of document.querySelectorAll("#ajustes [data-de]")) p.classList.toggle("ve", p.dataset.de === qual);
    if (qual === "dados") desenharMeusDados();
    else if (qual === "senhas") desenharSenhasDoLume();
    else if (qual === "tarefas") desenharTarefasDoLume();
    else { desenharCursorDoLume(); window.ely.ajustes().then((c) => { if (document.activeElement !== bloqueados) bloqueados.value = c.lumeBloqueados.join("\n"); }).catch(() => {}); }
  }
  function ajustar(v) { document.body.classList.toggle("ajustando", v); engrenagem.setAttribute("aria-expanded", v); if (v) aba("jeito"); else campo.focus(); }
  engrenagem.addEventListener("click", () => ajustar(!document.body.classList.contains("ajustando")));
  $("abas").addEventListener("click", (e) => { if (e.target.dataset.aba) aba(e.target.dataset.aba); });
  bloqueados.addEventListener("change", () => window.ely.ajustes({ lumeBloqueados: bloqueados.value.split("\n") }).then(() => showToast("Salvo."), () => showToast("Não consegui salvar.")));
  addEventListener("keydown", (e) => { if (e.key === "Escape" && document.body.classList.contains("ajustando")) ajustar(false); });

  window.ely.ao("lume:tarefas", () => { ajustar(true); aba("tarefas"); });
  window.ely.ao("lume:tema", aplicarTema);
  window.ely.ao("lume:quadro", quadro);
  window.ely.ao("lume:tarefa", tarefa);
  window.ely.ao("lume:confirmar", (o) => { if (o?.id) perguntar(o.id, String(o.texto || "Fazer isso?")); });
  window.ely.ao("voice:state", (s) => document.body.classList.toggle("ouvindo", s === "listening"));
  window.ely.ao("voice:transcript", (t) => { aberta = null; if (t) falar(String(t), true); });
  window.ely.ao("chat:chunk", (t) => pedaco(String(t ?? "")));
  for (const c of ["voice:reply", "chat:reply"]) window.ely.ao(c, (t) => fechou(t));
  for (const c of ["voice:error", "chat:error"]) window.ely.ao(c, (t) => fechou(t || "Tive um problema."));
  window.ely.ao("chat:busy", () => fechou("Um instante, ainda estou terminando o pedido anterior."));
  window.ely.estado().then(tarefa).catch(() => {});
})();
