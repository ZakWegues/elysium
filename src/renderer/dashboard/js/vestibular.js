// dashboard/js/vestibular.js — aba Estudo (20/12): Fuvest, Enem e Provão Paulista.
//
// Tudo mora no PC (services/estudo.ts); aqui é desenho e RPC. Telas dentro da aba: o painel
// (plano do dia, treinar, temas, desempenho, redação, leituras, provas), o tema (apostila,
// vídeos conferidos, treinar), o quiz (treino com correção na hora; simulado cronometrado,
// sem correção até o fim), o resultado, a redação e a revisão dos cartões. Nada avisa sozinho.

let estEstado = null;          // estudo.status
let estEdital = null;          // estudo.edital
let estProva = "fuvest";
let estTela = { nome: "painel" };
let estTimer = null;

const EST_PROVAS = [["fuvest", "Fuvest"], ["enem", "Enem"], ["provao", "Provão Paulista"]];
const EST_TIPO = { tema: "Treino do tema", materia: "Treino da matéria", mini: "Mini-simulado", simulado: "Simulado", erros: "Refazer erros" };
const EST_SEG = 180; // 3 min por questão no simulado (a Fuvest dá 5 h para 90)
const LETRAS = "ABCDE";

const estEl = () => document.getElementById("est-corpo");
const pct = (ok, n) => (n ? `${Math.round((ok / n) * 100)}%` : "–");

async function estRpc(metodo, params) {
  const r = await window.nx.rpc(metodo, params);
  if (r?.error) throw new Error(typeof r.error === "string" ? r.error : r.error.message || "falhou");
  return r?.result;
}

async function carregarAbaEstudo() {
  if (estEstado) desenharEstudoAba();
  try {
    const [st, ed] = await Promise.all([estRpc("estudo.status"), estRpc("estudo.edital")]);
    estEstado = st; estEdital = ed.materias;
  } catch (e) { showToast(`Estudo: ${e.message}`, true); }
  if (estTela.nome === "painel") desenharEstudoAba();
}

function irEst(tela) {
  if (estTimer) { clearInterval(estTimer); estTimer = null; }
  estTela = tela;
  desenharEstudoAba();
  document.getElementById("view-estudo")?.scrollTo({ top: 0 });
}

function desenharEstudoAba() {
  const el = estEl();
  if (!el) return;
  const sub = document.getElementById("est-proxima");
  const px = estEstado?.proxima;
  if (sub) sub.textContent = px ? `${px.prova} ${px.fase}: faltam ${px.previsao ? "cerca de " : ""}${px.dias} dias` : "Fuvest · Enem · Provão Paulista";
  const t = estTela.nome;
  el.innerHTML = t === "tema" ? estTemaHTML() : t === "quiz" ? estQuizHTML() : t === "resultado" ? estResultadoHTML() : t === "redacao" ? estRedacaoHTML() : t === "cartoes" ? estCartoesHTML() : t === "carregando" ? `<div class="est-carregando">${ico("sparkles", "ico-sm")} ${escHtml(estTela.texto || "Carregando…")}</div>` : estPainelHTML();
  if (t === "quiz" && estTela.cronometro) estIniciaTimer();
}

// ---------- painel ----------

function estBlocoHTML(b) {
  const acao = b.tipo === "revisao" ? `data-est-ir="cartoes"` : b.tema ? `data-est-tema="${b.tema}"` : b.tipo === "simulado" ? `data-est-sessao="mini"` : b.tipo === "erros" ? `data-est-sessao="erros"` : b.tipo === "redacao" ? `data-est-ir="redacao"` : "";
  return `<div class="est-bloco${b.feito ? " feito" : ""}">
    <button class="hoje-check" data-est-marcar="${escHtml(b.id)}" data-feito="${b.feito ? 1 : 0}" title="${b.feito ? "Desmarcar" : "Marcar como feito"}">${b.feito ? ico("check", "ico-sm") : ""}</button>
    <div class="est-bloco-txt"><b>${escHtml(b.titulo)}</b>${b.essencial ? "" : ` <span class="est-extra">extra</span>`}<small>${escHtml(b.detalhe)}</small></div>
    ${acao && !b.feito ? `<button class="hoje-acao" ${acao}>${ico("play", "ico-sm")}<span>Fazer</span></button>` : ""}
  </div>`;
}

function estPainelHTML() {
  const e = estEstado;
  if (!e) return `<div class="est-carregando">Carregando…</div>`;
  const provas = EST_PROVAS.map(([id, nome]) => `<button class="hoje-chip${estProva === id ? " feito" : ""}" data-est-prova="${id}">${nome}</button>`).join("");
  const mats = (estEdital ?? []).map((m) => `<button class="hoje-chip" data-est-materia="${m.id}">${escHtml(m.nome)}</button>`).join("");
  const respondidas = e.materias.filter((m) => m.n);
  const temas = (estEdital ?? []).map((m) => `<details class="est-mat"><summary>${escHtml(m.nome)} <small>${pct(m.temas.reduce((s, t) => s + t.ok, 0), m.temas.reduce((s, t) => s + t.n, 0))}</small></summary>
      <div class="est-temas">${m.temas.map((t) => `<button class="est-tema" data-est-tema="${t.id}"><span>${escHtml(t.nome)}</span><small>${t.n ? `${pct(t.ok, t.n)} · ${t.n}` : "novo"}</small></button>`).join("")}</div></details>`).join("");
  const leit = e.leituras;
  return `
    <section class="hoje-bloco">
      <h3>Hoje</h3>
      ${e.plano.length ? e.plano.map(estBlocoHTML).join("") : `<div class="hoje-vazio">Nada para hoje.</div>`}
    </section>
    <section class="hoje-bloco">
      <div class="hoje-bloco-topo"><h3>Treinar</h3><div class="hoje-habitos-chips">${provas}</div></div>
      <div class="est-botoes">
        <button class="hoje-acao" data-est-sessao="mini">${ico("clock", "ico-sm")}<span>Mini-simulado · 15</span></button>
        <button class="hoje-acao" data-est-sessao="simulado">${ico("clock", "ico-sm")}<span>Simulado · 45</span></button>
        <button class="hoje-acao" data-est-sessao="erros" ${e.erros ? "" : "disabled"}>${ico("repeat", "ico-sm")}<span>Refazer erros (${e.erros})</span></button>
        <button class="hoje-acao" data-est-ir="cartoes">${ico("layers", "ico-sm")}<span>Cartões${e.cartoesVencidos ? ` (${e.cartoesVencidos})` : ""}</span></button>
      </div>
      <p class="est-dica">Por matéria, 10 questões com correção na hora:</p>
      <div class="hoje-habitos-chips">${mats}</div>
      <p class="est-dica">Questões geradas no estilo da prova escolhida, não oficiais.</p>
    </section>
    <section class="hoje-bloco">
      <h3>Desempenho</h3>
      ${respondidas.length ? `<div class="est-barras">${respondidas.map((m) => `<div class="est-barra"><span>${escHtml(m.nome)}</span><div><i style="width:${Math.round((m.ok / m.n) * 100)}%"></i></div><small>${pct(m.ok, m.n)} · ${m.n}</small></div>`).join("")}</div>` : `<div class="hoje-vazio">Faça um treino e o acerto por matéria aparece aqui.</div>`}
      ${e.fracos.length ? `<p class="est-dica">Onde você mais erra:</p><div class="hoje-habitos-chips">${e.fracos.map((f) => `<button class="hoje-chip hoje-chip-alerta est-clicavel" data-est-tema="${f.tema}">${escHtml(f.nome)} <b>${Math.round(f.acc * 100)}%</b></button>`).join("")}</div>` : ""}
      ${e.ultimo ? `<p class="est-dica">Último simulado: <b>${e.ultimo.ok}/${e.ultimo.n}</b> em ${new Date(e.ultimo.em).toLocaleDateString("pt-BR")}.</p>` : ""}
    </section>
    <section class="hoje-bloco">
      <h3>Temas</h3>
      ${temas}
    </section>
    <section class="hoje-bloco">
      <div class="hoje-bloco-topo"><h3>Redação</h3><button class="hoje-acao" data-est-ir="redacao">${ico("edit", "ico-sm")}<span>Corrigir uma</span></button></div>
      ${e.redacoes.length ? e.redacoes.slice().reverse().map((r) => `<div class="hoje-linha">${ico("file-text", "ico-sm")}<span><b>${r.nota}/${r.max}</b> · ${r.prova === "enem" ? "Enem" : "Fuvest"} · ${new Date(r.em).toLocaleDateString("pt-BR")}${r.resumo ? ` — ${escHtml(r.resumo)}` : ""}</span></div>`).join("") : `<div class="hoje-vazio">Escreva ou fotografe a folha; a Ely dá a nota pelos critérios da Fuvest ou do Enem.</div>`}
    </section>
    <section class="hoje-bloco">
      <div class="hoje-bloco-topo"><h3>Leituras da Fuvest${leit?.ano ? ` ${escHtml(leit.ano)}` : ""}</h3><button class="hoje-acao" data-est-leituras="1">${ico("search", "ico-sm")}<span>${leit ? "Atualizar" : "Buscar a lista"}</span></button></div>
      ${leit ? leit.lista.map((o) => `<label class="est-leitura"><input type="checkbox" data-est-lida="${escHtml(o.id)}" ${o.lida ? "checked" : ""}><span><b>${escHtml(o.titulo)}</b>${o.autor ? ` · ${escHtml(o.autor)}` : ""}</span><button class="est-link" data-est-pedir="${escHtml(`Me faz um resumo de ${o.titulo}${o.autor ? `, de ${o.autor}` : ""}, para a Fuvest: enredo, personagens, contexto e o que costuma cair.`)}">Resumo</button></label>`).join("") + estFontes(leit.fontes) : `<div class="hoje-vazio">A lista oficial vem por pesquisa, com a fonte.</div>`}
    </section>
    <section class="hoje-bloco">
      <div class="hoje-bloco-topo"><h3>Provas</h3><button class="hoje-acao" data-est-datas="1">${ico("calendar", "ico-sm")}<span>${e.datas ? "Atualizar" : "Buscar as datas"}</span></button></div>
      ${e.datas ? e.datas.lista.map((d) => `<div class="hoje-linha">${ico("calendar", "ico-sm")}<span><b>${escHtml(d.prova)}</b> ${escHtml(d.fase)} · ${new Date(`${d.data}T12:00`).toLocaleDateString("pt-BR", d.previsao ? { month: "long", year: "numeric" } : { day: "numeric", month: "long", year: "numeric" })}${d.previsao ? " (previsão)" : ""}</span></div>`).join("") + estFontes(e.datas.fontes) : `<div class="hoje-vazio">As datas oficiais vêm por pesquisa; com elas, o plano muda na reta final.</div>`}
    </section>`;
}

function estFontes(fontes) {
  if (!fontes?.length) return "";
  return `<p class="est-dica">Fonte: ${fontes.map((u) => { let h = u; try { h = new URL(u).hostname.replace(/^www\./, ""); } catch { /* fica a url */ } return `<a href="${escHtml(u)}" class="est-link" data-est-abrir="${escHtml(u)}">${escHtml(h)}</a>`; }).join(", ")}</p>`;
}

// ---------- tema ----------

function estTemaHTML() {
  const t = estTela;
  const vid = t.videos;
  return `<button class="est-voltar" data-est-ir="painel">${ico("arrow-left", "ico-sm")}<span>Estudo</span></button>
    <header class="est-tema-topo"><small>${escHtml(t.materia)}</small><h2>${escHtml(t.titulo)}</h2>
      <div class="est-botoes"><button class="hoje-acao principal" data-est-sessao="tema" data-tema="${t.id}">${ico("play", "ico-sm")}<span>Treinar 8 questões</span></button>
      <button class="hoje-acao" data-est-pedir="${escHtml(`Me explica ${t.titulo} (${t.materia}) para o vestibular, com exemplos, e depois me faz perguntas.`)}">${ico("message-circle", "ico-sm")}<span>Conversar com a Ely</span></button></div>
    </header>
    <section class="hoje-bloco"><h3>Vídeos</h3>
      ${vid === undefined ? `<div class="hoje-vazio">Procurando vídeos…</div>` : vid.videos.length ? vid.videos.map((v) => `<button class="est-video" data-est-abrir="${escHtml(v.url)}">${ico("play", "ico-sm")}<span><b>${escHtml(v.titulo)}</b><small>${escHtml(v.canal)}</small></span></button>`).join("") : `<div class="hoje-vazio">A pesquisa não achou agora.</div>`}
      ${vid ? `<button class="est-link" data-est-abrir="${escHtml(vid.busca)}">Buscar no YouTube</button>` : ""}
    </section>
    <section class="hoje-bloco"><div class="hoje-bloco-topo"><h3>Resumo</h3>${t.apostila ? `<button class="hoje-acao" data-est-refazer="${t.id}">${ico("refresh", "ico-sm")}<span>Refazer</span></button>` : ""}</div>
      <div class="est-apostila">${t.apostila ? renderMarkdown(t.apostila) : t.erroApostila ? `<div class="hoje-vazio">${escHtml(t.erroApostila)}</div>` : `<div class="hoje-vazio">${ico("sparkles", "ico-sm")} Escrevendo o resumo…</div>`}</div>
    </section>`;
}

function abrirTemaEst(id) {
  let titulo = id, materia = "";
  for (const m of estEdital ?? []) { const t = m.temas.find((x) => x.id === id); if (t) { titulo = t.nome; materia = m.nome; } }
  irEst({ nome: "tema", id, titulo, materia, apostila: null, erroApostila: null, videos: undefined });
  const aindaAqui = () => estTela.nome === "tema" && estTela.id === id;
  estRpc("estudo.apostila", { tema: id }).then((r) => { if (aindaAqui()) { estTela.apostila = r.texto; desenharEstudoAba(); } })
    .catch((e) => { if (aindaAqui()) { estTela.erroApostila = e.message; desenharEstudoAba(); } });
  estRpc("estudo.videos", { tema: id }).then((r) => { if (aindaAqui()) { estTela.videos = r; desenharEstudoAba(); } })
    .catch(() => { if (aindaAqui()) { estTela.videos = { videos: [], busca: "" }; desenharEstudoAba(); } });
}

// ---------- quiz ----------

async function comecarSessaoEst(tipo, extra = {}) {
  const rot = { tema: "Montando as questões do tema…", materia: "Montando 10 questões…", mini: "Montando o mini-simulado (15 questões)…", simulado: "Montando o simulado (45 questões)…", erros: "Pegando seus erros…" };
  irEst({ nome: "carregando", texto: rot[tipo] });
  try {
    const s = await estRpc("estudo.questoes", { tipo, prova: estProva, ...extra });
    irEst({ nome: "quiz", sessao: s.sessao, tipo: s.tipo, prova: s.prova, questoes: s.questoes, i: 0, resp: {}, sel: null, mostrou: false, cronometro: tipo === "mini" || tipo === "simulado", fimEm: Date.now() + EST_SEG * 1000 });
  } catch (e) { showToast(e.message, true); irEst({ nome: "painel" }); }
}

function estQuizHTML() {
  const t = estTela;
  const q = t.questoes[t.i];
  const total = t.questoes.length;
  const corrigindo = !t.cronometro && t.mostrou;
  return `<div class="est-quiz-topo">
      <button class="est-voltar" data-est-sair="1">${ico("x", "ico-sm")}<span>${t.confirmaSair ? "Sair mesmo? Clique de novo" : "Sair"}</span></button>
      <span>${EST_TIPO[t.tipo]} · ${t.i + 1}/${total}</span>
      ${t.cronometro ? `<b id="est-relogio" class="est-relogio">--:--</b>` : `<span></span>`}
    </div>
    <div class="est-progresso"><i style="width:${Math.round((t.i / total) * 100)}%"></i></div>
    <div class="est-enunciado">${renderMarkdown(q.enunciado)}</div>
    <div class="est-alts">${q.alternativas.map((a, j) => {
      const cls = corrigindo ? (j === q.certa ? " certa" : j === t.sel ? " errada" : "") : j === t.sel ? " sel" : "";
      return `<button class="est-alt${cls}" data-est-alt="${j}" ${corrigindo ? "disabled" : ""}><b>${LETRAS[j]}</b><span>${escHtml(a)}</span></button>`;
    }).join("")}</div>
    ${corrigindo ? `<div class="est-explica ${t.sel === q.certa ? "ok" : "erro"}"><b>${t.sel === q.certa ? "Certa." : `Era a ${LETRAS[q.certa]}.`}</b> ${escHtml(q.explicacao)}</div>` : ""}
    <div class="est-botoes est-fim">
      ${corrigindo ? `<button class="hoje-acao principal" data-est-prox="1">${t.i + 1 < total ? "Próxima" : "Ver resultado"}</button>`
        : `<button class="hoje-acao principal" data-est-confirmar="1" ${t.sel === null ? "disabled" : ""}>${t.cronometro ? (t.i + 1 < total ? "Confirmar e seguir" : "Terminar") : "Responder"}</button>`}
    </div>`;
}

function estIniciaTimer() {
  if (estTimer) clearInterval(estTimer);
  const tique = () => {
    const t = estTela;
    if (t.nome !== "quiz" || !t.cronometro) { clearInterval(estTimer); estTimer = null; return; }
    const r = Math.max(0, Math.ceil((t.fimEm - Date.now()) / 1000));
    const el = document.getElementById("est-relogio");
    if (el) { el.textContent = `${Math.floor(r / 60)}:${String(r % 60).padStart(2, "0")}`; el.classList.toggle("pouco", r <= 20); }
    if (r <= 0) { t.resp[t.questoes[t.i].id] = null; estAvancar(); }
  };
  tique();
  estTimer = setInterval(tique, 500);
}

function estAvancar() {
  const t = estTela;
  if (t.i + 1 >= t.questoes.length) { terminarSessaoEst(); return; }
  t.i++; t.sel = null; t.mostrou = false; t.confirmaSair = false; t.fimEm = Date.now() + EST_SEG * 1000;
  desenharEstudoAba();
}

async function terminarSessaoEst() {
  const t = estTela;
  if (estTimer) { clearInterval(estTimer); estTimer = null; }
  const respostas = Object.entries(t.resp).map(([id, resposta]) => ({ id, resposta }));
  if (!respostas.length) { irEst({ nome: "painel" }); return; }
  irEst({ nome: "carregando", texto: "Corrigindo…" });
  try {
    const r = await estRpc("estudo.responder", { sessao: t.sessao, respostas });
    irEst({ nome: "resultado", r, questoes: t.questoes, resp: t.resp, tipo: t.tipo });
    carregarAbaEstudo();
  } catch (e) { showToast(e.message, true); irEst({ nome: "painel" }); carregarAbaEstudo(); }
}

function estResultadoHTML() {
  const { r, questoes, resp, tipo } = estTela;
  const nomeMat = (id) => estEdital?.find((m) => m.id === id)?.nome ?? id;
  const erradas = questoes.filter((q) => q.id in resp && resp[q.id] !== q.certa);
  return `<header class="est-tema-topo"><small>${EST_TIPO[tipo]}</small><h2>${r.ok} de ${r.n}</h2><p>${pct(r.ok, r.n)} de acerto${erradas.length ? ` · ${erradas.length} ${erradas.length === 1 ? "erro foi" : "erros foram"} para o caderno e viraram cartão` : ""}.</p></header>
    ${r.porMateria.length > 1 ? `<section class="hoje-bloco"><h3>Por matéria</h3><div class="est-barras">${r.porMateria.map((m) => `<div class="est-barra"><span>${escHtml(nomeMat(m.materia))}</span><div><i style="width:${Math.round((m.ok / m.n) * 100)}%"></i></div><small>${m.ok}/${m.n}</small></div>`).join("")}</div></section>` : ""}
    ${erradas.length ? `<section class="hoje-bloco"><h3>Correção</h3>${erradas.map((q) => `<details class="est-mat"><summary>${escHtml(q.enunciado.replace(/\s+/g, " ").slice(0, 110))}…</summary>
      <div class="est-enunciado">${renderMarkdown(q.enunciado)}</div>
      <p>Você: <b>${resp[q.id] === null ? "sem resposta" : `${LETRAS[resp[q.id]]}) ${escHtml(q.alternativas[resp[q.id]])}`}</b><br>Certa: <b>${LETRAS[q.certa]}) ${escHtml(q.alternativas[q.certa])}</b></p>
      <div class="est-explica erro">${escHtml(q.explicacao)}</div></details>`).join("")}</section>` : ""}
    <div class="est-botoes"><button class="hoje-acao principal" data-est-ir="painel">Voltar ao Estudo</button></div>`;
}

// ---------- redação ----------

function estRedacaoHTML() {
  const t = estTela;
  if (t.correcao) {
    const c = t.correcao;
    return `<button class="est-voltar" data-est-ir="painel">${ico("arrow-left", "ico-sm")}<span>Estudo</span></button>
      <header class="est-tema-topo"><small>Redação · ${t.prova === "enem" ? "Enem" : "Fuvest"} · estimativa</small><h2>${c.nota} / ${c.max}</h2>${c.resumo ? `<p>${escHtml(c.resumo)}</p>` : ""}</header>
      <section class="hoje-bloco">${c.criterios.map((k) => `<div class="est-criterio"><div><b>${escHtml(k.nome)}</b><span>${k.nota}/${k.max}</span></div><p>${escHtml(k.comentario)}</p></div>`).join("")}</section>
      ${c.melhorar.length ? `<section class="hoje-bloco"><h3>Para a próxima</h3>${c.melhorar.map((m) => `<div class="hoje-linha">${ico("chevron-right", "ico-sm")}<span>${escHtml(m)}</span></div>`).join("")}</section>` : ""}
      <div class="est-botoes"><button class="hoje-acao" data-est-ir="redacao">Corrigir outra</button></div>`;
  }
  return `<button class="est-voltar" data-est-ir="painel">${ico("arrow-left", "ico-sm")}<span>Estudo</span></button>
    <header class="est-tema-topo"><small>Redação</small><h2>Corrigir uma redação</h2><p>Cole o texto ou mande a foto da folha. A nota é uma estimativa pelos critérios da prova.</p></header>
    <form id="est-red-form" class="est-red">
      <div class="hoje-habitos-chips">${[["fuvest", "Fuvest"], ["enem", "Enem"]].map(([id, n]) => `<label class="hoje-chip${(t.prova ?? "fuvest") === id ? " feito" : ""}"><input type="radio" name="prova" value="${id}" ${(t.prova ?? "fuvest") === id ? "checked" : ""} hidden>${n}</label>`).join("")}</div>
      <input type="text" name="tema" placeholder="Tema proposto (opcional)" maxlength="300">
      <textarea name="texto" rows="14" placeholder="Cole aqui a redação…"></textarea>
      <div class="est-botoes">
        <label class="hoje-acao">${ico("camera", "ico-sm")}<span id="est-red-foto-txt">Foto da folha</span><input type="file" name="foto" accept="image/*" hidden></label>
        <button type="submit" class="hoje-acao principal">${ico("check", "ico-sm")}<span>Corrigir</span></button>
      </div>
    </form>`;
}

async function enviarRedacaoEst(form) {
  const fd = new FormData(form);
  const prova = String(fd.get("prova") || "fuvest");
  const texto = String(fd.get("texto") || "").trim();
  const tema = String(fd.get("tema") || "").trim();
  const arq = fd.get("foto");
  let imagem;
  if (arq && arq.size) {
    const dados = await new Promise((ok, falha) => { const r = new FileReader(); r.onload = () => ok(String(r.result)); r.onerror = falha; r.readAsDataURL(arq); });
    imagem = { mime: arq.type || "image/jpeg", base64: dados.split(",")[1] };
  }
  if (!texto && !imagem) { showToast("Cole o texto ou escolha a foto.", true); return; }
  irEst({ nome: "carregando", texto: "Corrigindo a redação…" });
  try {
    const c = await estRpc("estudo.redacao", { prova, texto: texto || undefined, tema: tema || undefined, imagem });
    irEst({ nome: "redacao", prova, correcao: c });
    carregarAbaEstudo();
  } catch (e) { showToast(e.message, true); irEst({ nome: "redacao", prova }); }
}

// ---------- cartões ----------

function estCartoesHTML() {
  const t = estTela;
  const c = t.lista?.[t.i];
  const topo = `<button class="est-voltar" data-est-ir="painel">${ico("arrow-left", "ico-sm")}<span>Estudo</span></button>`;
  if (!t.lista) return `${topo}<div class="est-carregando">Carregando…</div>`;
  if (!c) return `${topo}<header class="est-tema-topo"><small>Cartões</small><h2>${t.lista.length ? "Revisão feita" : "Nada para revisar hoje"}</h2><p>${t.lista.length ? `${t.acertos} de ${t.lista.length} de primeira.` : "Os erros dos treinos voltam aqui no dia certo."}</p></header>`;
  return `${topo}<header class="est-tema-topo"><small>Cartão ${t.i + 1} de ${t.lista.length}</small></header>
    <div class="est-cartao"><p>${escHtml(c.frente)}</p>${t.virado ? `<hr><p><b>${escHtml(c.verso)}</b></p>` : ""}</div>
    <div class="est-botoes">${t.virado
      ? `<button class="hoje-acao principal" data-est-cartao="1">${ico("check", "ico-sm")}<span>Acertei</span></button><button class="hoje-acao" data-est-cartao="0">${ico("x", "ico-sm")}<span>Errei</span></button>`
      : `<button class="hoje-acao principal" data-est-virar="1">Mostrar a resposta</button>`}</div>`;
}

async function abrirCartoesEst() {
  irEst({ nome: "cartoes", lista: null, i: 0, virado: false, acertos: 0 });
  try {
    const r = await estRpc("cartoes.list");
    const venc = new Set(r.vencidos);
    estTela.lista = r.cartoes.filter((c) => venc.has(c.id));
  } catch (e) { showToast(e.message, true); estTela.lista = []; }
  desenharEstudoAba();
}

// ---------- eventos ----------

document.getElementById("view-estudo")?.addEventListener("click", async (ev) => {
  const alvo = (sel) => ev.target.closest(sel);
  let b;
  if ((b = alvo("[data-est-prova]"))) { estProva = b.dataset.estProva; desenharEstudoAba(); return; }
  if ((b = alvo("[data-est-ir]"))) {
    const ir = b.dataset.estIr;
    if (ir === "cartoes") abrirCartoesEst();
    else if (ir === "redacao") irEst({ nome: "redacao" });
    else { irEst({ nome: "painel" }); carregarAbaEstudo(); }
    return;
  }
  if ((b = alvo("[data-est-tema]"))) { abrirTemaEst(b.dataset.estTema); return; }
  if ((b = alvo("[data-est-refazer]"))) { estTela.apostila = null; desenharEstudoAba(); estRpc("estudo.apostila", { tema: b.dataset.estRefazer, refazer: true }).then((r) => { estTela.apostila = r.texto; desenharEstudoAba(); }).catch((e) => showToast(e.message, true)); return; }
  if ((b = alvo("[data-est-sessao]"))) { comecarSessaoEst(b.dataset.estSessao, b.dataset.tema ? { tema: b.dataset.tema } : {}); return; }
  if ((b = alvo("[data-est-materia]"))) { comecarSessaoEst("materia", { materia: b.dataset.estMateria }); return; }
  if ((b = alvo("[data-est-marcar]"))) {
    try { estEstado = await estRpc("estudo.marcar", { bloco: b.dataset.estMarcar, feito: b.dataset.feito !== "1" }); desenharEstudoAba(); } catch (e) { showToast(e.message, true); }
    return;
  }
  if ((b = alvo("[data-est-alt]"))) { estTela.sel = Number(b.dataset.estAlt); desenharEstudoAba(); return; }
  if (alvo("[data-est-confirmar]")) {
    const t = estTela, q = t.questoes[t.i];
    t.resp[q.id] = t.sel;
    if (t.cronometro) estAvancar(); else { t.mostrou = true; desenharEstudoAba(); }
    return;
  }
  if (alvo("[data-est-prox]")) { estAvancar(); return; }
  if (alvo("[data-est-sair]")) {
    if (!estTela.confirmaSair) { estTela.confirmaSair = true; desenharEstudoAba(); return; }
    terminarSessaoEst(); // o que já respondeu conta; o resto não
    return;
  }
  if (alvo("[data-est-virar]")) { estTela.virado = true; desenharEstudoAba(); return; }
  if ((b = alvo("[data-est-cartao]"))) {
    const t = estTela, c = t.lista[t.i], acertou = b.dataset.estCartao === "1";
    try { await estRpc("cartoes.responder", { id: c.id, acertou }); } catch (e) { showToast(e.message, true); }
    if (acertou) t.acertos++;
    t.i++; t.virado = false; desenharEstudoAba();
    if (t.i >= t.lista.length) carregarAbaEstudo();
    return;
  }
  if ((b = alvo("[data-est-leituras]")) || (b = alvo("[data-est-datas]"))) {
    const metodo = b.dataset.estLeituras ? "estudo.leituras" : "estudo.datas";
    b.disabled = true;
    showToast(metodo === "estudo.leituras" ? "Pesquisando a lista da Fuvest…" : "Pesquisando as datas oficiais…");
    try { estEstado = await estRpc(metodo); desenharEstudoAba(); showToast("Atualizado."); } catch (e) { showToast(e.message, true); b.disabled = false; }
    return;
  }
  if ((b = alvo("[data-est-abrir]"))) { ev.preventDefault(); window.nx.abrirLink(b.dataset.estAbrir); return; }
  if ((b = alvo("[data-est-pedir]"))) { ev.preventDefault(); estPedirAEly(b.dataset.estPedir); return; }
});

document.getElementById("view-estudo")?.addEventListener("change", async (ev) => {
  const cb = ev.target.closest("[data-est-lida]");
  if (cb) { try { estEstado = await estRpc("estudo.marcarLeitura", { id: cb.dataset.estLida, lida: cb.checked }); } catch (e) { showToast(e.message, true); } return; }
  const r = ev.target.closest("#est-red-form input[name=prova]");
  if (r) { estTela.prova = r.value; ev.target.closest("form").querySelectorAll(".hoje-chip").forEach((l) => l.classList.toggle("feito", l.querySelector("input").checked)); return; }
  const f = ev.target.closest("#est-red-form input[name=foto]");
  if (f) { const t = document.getElementById("est-red-foto-txt"); if (t) t.textContent = f.files?.[0]?.name ?? "Foto da folha"; }
});

document.getElementById("view-estudo")?.addEventListener("submit", (ev) => {
  if (ev.target.id === "est-red-form") { ev.preventDefault(); enviarRedacaoEst(ev.target); }
});

/** Leva o pedido ao Chat, como se ele tivesse digitado. */
function estPedirAEly(texto) {
  switchView("chat"); switchChatMode("ai");
  const campo = document.getElementById("cmd-input");
  if (campo) { campo.value = texto; campo.dispatchEvent(new Event("input", { bubbles: true })); campo.focus(); }
}
