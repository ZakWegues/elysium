// dashboard/js/lume-janela.js — a janela do Lume (24/12): a prévia da tela com a mira, os passos e a
// conversa. Carregado SÓ pelo lume-janela.html; mora aqui para ir junto no build.
(() => {
  if (!window.ely || !document.getElementById("previa")) return;
  // O que o ajustes-lume.js usa do dashboard, aqui na janela.
  let recadoAte = 0;
  Object.assign(window, {
    nx: { lumeAjustes: window.ely.ajustes, lumeDados: window.ely.dados, lumeSenhas: window.ely.senhas, lumeTarefas: window.ely.tarefas, lumeCaminhos: window.ely.caminhos },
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
  /** As respostas possíveis, um botão para cada; escrever outra coisa continua valendo. */
  function escolhas(opcoes) {
    const l = document.createElement("div"); l.className = "escolhas";
    for (const o of opcoes) { const b = document.createElement("button"); b.textContent = o; b.addEventListener("click", () => { l.remove(); pedir(o); }); l.appendChild(b); }
    falas.appendChild(l); falas.scrollTop = falas.scrollHeight;
  }
  const limpo = (t) => String(t || "").replace(/^#{1,6}\s+/gm, "").replace(/\*\*/g, "").replace(/^\s*```\w*\s*$/gm, "");
  function pedaco(t) { aberta ??= { el: falar(""), bruto: "" }; aberta.bruto += t; aberta.el.textContent = limpo(aberta.bruto); falas.scrollTop = falas.scrollHeight; }
  function fechou(t) { const r = aberta; aberta = null; if (!t && !r) return; if (r) r.el.textContent = limpo(t || r.bruto); else falar(limpo(t)); falas.scrollTop = falas.scrollHeight; }
  function pedir(t) { falar(t, true); aberta = null; window.ely.digitar(t); }
  document.querySelector("form").addEventListener("submit", (e) => { e.preventDefault(); const t = campo.value.trim(); if (t) { campo.value = ""; pedir(t); } });
  $("ideias").addEventListener("click", (e) => { if (e.target.tagName === "BUTTON") pedir(e.target.textContent); });
  $("mic").addEventListener("click", () => window.ely.ouvir());
  $("vivo").addEventListener("click", () => window.ely.aoVivo());
  $("olho").addEventListener("click", () => window.ely.olho());
  window.ely.ao("lume:olho-estado", (v) => {
    document.body.classList.toggle("olhando", v === true);
    const b = $("olho"); b.setAttribute("aria-pressed", v === true); b.title = v ? "Parar de mostrar" : "Mostrar minha tela"; b.setAttribute("aria-label", b.title);
    if (v) showToast("O Lume está vendo sua tela.");
  });
  window.ely.ao("lume:aovivo-estado", (v) => {
    document.body.classList.toggle("vivo", v === true);
    const b = $("vivo"); b.setAttribute("aria-pressed", v === true); b.title = v ? "Sair do ao vivo" : "Conversar ao vivo"; b.setAttribute("aria-label", b.title);
    if (v) showToast("Ao vivo. Pode falar.");
  });
  $("parar").addEventListener("click", () => window.ely.parar());

  // ── tarefa ─────────────────────────────────────────────────────────────────────────────
  let idDaDuvida = "", desenhados = 0;
  function perguntar(id, texto) { idDaDuvida = id; duvida.querySelector("span").textContent = texto; duvida.classList.toggle("ve", !!id); }
  for (const b of duvida.querySelectorAll("button")) b.addEventListener("click", () => { if (idDaDuvida) window.ely.confirmar(idDaDuvida, b.className === "sim"); perguntar("", ""); });
  const ESCREVA = campo.placeholder, NA_LISTA = { feito: "Feito", erro: "Não deu", agora: "Fazendo agora", falta: "Falta" };
  let ultimaPergunta = "", gravava = false;
  function tarefa(e) {
    if (!e) return;
    $("vigias").replaceChildren(...(e.vigias ?? []).map((v) => { const b = document.createElement("button"); b.type = "button"; b.textContent = `Aviso quando ${v.condicao}  ✕`; b.title = "Parar de vigiar"; b.setAttribute("aria-label", `Parar de vigiar: ${v.condicao}`); b.addEventListener("click", () => window.ely.pararVigia(v.id)); return b; }));
    document.body.classList.toggle("trabalhando", !!e.trabalhando);
    if (e.trabalhando && document.body.classList.contains("ajustando")) ajustar(false);
    $("agora").textContent = e.trabalhando ? (e.parte && e.agora ? `${e.parte.de} de ${e.parte.total}: ` : "") + e.agora : "";
    if (e.fim?.texto && e.gravando === false && gravava) falar(e.fim.texto);
    gravava = e.gravando === true;
    if (e.confirma) perguntar("tarefa", e.confirma); else if (idDaDuvida === "tarefa") perguntar("", "");
    if (e.pergunta && e.pergunta !== ultimaPergunta) { falar(e.pergunta); if (e.opcoes?.length) escolhas(e.opcoes); campo.focus(); }
    if (!e.pergunta) document.querySelector(".escolhas")?.remove();
    campo.placeholder = e.mostrou && !e.trabalhando ? "O que faço nesse lugar que você mostrou?" : ESCREVA;
    ultimaPergunta = e.pergunta;
    // Pedido de várias coisas: no lugar dos passos, a lista com o que já foi.
    const lista = e.parte?.lista ?? [];
    $("passos").classList.toggle("lista", lista.length > 1);
    if (lista.length > 1) {
      $("passos").replaceChildren(...lista.map((p) => { const li = document.createElement("li"); li.className = p.foi; li.textContent = p.texto; li.title = NA_LISTA[p.foi]; return li; }));
      desenhados = 0; $("passos").querySelector(".agora, li:last-child").scrollIntoView({ block: "nearest" });
      return;
    }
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
      previa.parentElement.classList.add("viva");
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

  // Tocar na prévia mostra um lugar da tela: "é este botão".
  previa.addEventListener("click", (e) => {
    const r = previa.getBoundingClientRect(), k = Math.min(r.width / previa.width, r.height / previa.height), w = previa.width * k, h = previa.height * k;
    const x = (e.clientX - r.left - (r.width - w) / 2) / w, y = (e.clientY - r.top - (r.height - h) / 2) / h;
    if (!(x >= 0 && x <= 1 && y >= 0 && y <= 1)) return;
    const m = document.createElement("i"); m.className = "mostrou"; m.style.left = `${e.clientX}px`; m.style.top = `${e.clientY}px`;
    document.body.appendChild(m); setTimeout(() => m.remove(), 900);
    window.ely.apontar(x, y);
  });

  // ── histórico: o que ele já fez, e Desfazer onde dá ────────────────────────────────────
  const quando = (em) => { const d = new Date(em), hora = d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }); return d.toDateString() === new Date().toDateString() ? hora : `${d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" })}, ${hora}`; };
  let fotos = [];
  async function historico(op) {
    const r = await window.ely.historico(op).catch(() => null), l = r?.lista ?? [];
    if (!r) showToast("Não consegui abrir o histórico."); else if (r.aviso) showToast(r.aviso);
    for (const u of fotos) URL.revokeObjectURL(u);
    fotos = [];
    $("historico").innerHTML = l.length ? "" : '<p class="cfg-nota">Nada ainda. O que você pedir aparece aqui.</p>';
    $("apagar-historico").hidden = !l.length;
    for (const t of l) {
      const li = document.createElement("div"), foto = document.createElement(t.foto ? "img" : "i"); li.className = "feita"; foto.className = "foto";
      if (t.foto) { const u = URL.createObjectURL(new Blob([Uint8Array.from(atob(t.foto), (c) => c.charCodeAt(0))], { type: "image/jpeg" })); fotos.push(u); foto.src = u; foto.alt = ""; }
      const txt = document.createElement("div"); txt.innerHTML = `<b>${escHtml(t.pedido[0].toUpperCase() + t.pedido.slice(1))}</b><span>${escHtml(t.texto)}</span><em>${quando(t.em)}</em>`;
      const volta = document.createElement(t.volta ? "button" : "em"); volta.textContent = t.volta ? "Desfazer" : t.desfeito ? "Desfeito" : t.fim === "feito" ? "Sem volta" : "";
      if (t.volta) { volta.type = "button"; volta.className = "desfazer"; volta.addEventListener("click", () => { volta.disabled = true; historico({ desfazer: t.id }); }); }
      const tira = document.createElement("button"); tira.type = "button"; tira.className = "u-ico"; tira.title = "Apagar"; tira.setAttribute("aria-label", `Apagar: ${t.pedido}`); tira.innerHTML = ico("trash"); tira.addEventListener("click", () => historico({ apagar: t.id }));
      li.append(foto, txt, volta, tira); $("historico").appendChild(li);
    }
  }
  $("apagar-historico").addEventListener("click", () => historico({ apagar: true }));

  // ── ajustes: os mesmos do ELYSIUM, menos a aparência ───────────────────────────────────
  const engrenagem = $("abrir-ajustes"), bloqueados = $("bloqueados");
  function aba(qual) {
    for (const b of document.querySelectorAll("#abas button")) b.setAttribute("aria-selected", b.dataset.aba === qual);
    for (const p of document.querySelectorAll("#ajustes [data-de]")) p.classList.toggle("ve", p.dataset.de === qual);
    if (qual === "dados") desenharMeusDados();
    else if (qual === "senhas") desenharSenhasDoLume();
    else if (qual === "tarefas") desenharTarefasDoLume();
    else if (qual === "historico") historico();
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
