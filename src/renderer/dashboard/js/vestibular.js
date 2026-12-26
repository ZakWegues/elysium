// dashboard/js/vestibular.js — a aba Estudo (21/12), igual à do celular: conteúdo pronto (resumos,
// vídeos, questões, leituras, provas), nada espera a internet. A IA só entra quando ele pede.
//
// O conteúdo e as contas são os do celular (js/gerado/estudo.js, NxEstudo, 350 KB: só carrega ao
// abrir a aba). O desempenho mora no serviço (estudo.copia / estudo.registrar); a sessão pela metade,
// os rascunhos e as questões extras ficam aqui no PC. Scripts clássicos: escopo global.

const estLer = (k, padrao) => { try { return JSON.parse(localStorage.getItem(`elysium-est-${k}`)) ?? padrao; } catch { return padrao; } };
const estGuardar = (k, v) => { try { if (v === null) localStorage.removeItem(`elysium-est-${k}`); else localStorage.setItem(`elysium-est-${k}`, JSON.stringify(v)); } catch { /* sem espaço: vale só nesta abertura */ } };

const est = {
  copia: null, pilha: [{ nome: "inicio" }],
  prova: estLer("prova", "fuvest"), sessao: estLer("sessao", null), extras: estLer("extras", []), rascunhos: estLer("rascunhos", {}),
  // Resultados que o serviço ainda não confirmou: vão de novo na próxima abertura (o id não deixa somar duas vezes).
  porSalvar: estLer("porSalvar", []),
  mat: { tipos: [], nivel: "1", quantas: "10" }, relogio: null, foto: null,
};
let N = null; // NxEstudo, depois de carregar

const EST_PROVAS = [["fuvest", "Fuvest"], ["enem", "Enem"], ["provao", "Provão"]];
const EST_PROVAS_RED = [["fuvest", "Fuvest"], ["enem", "Enem"]];
const EST_ICONE = { port: "file-text", lit: "bookmark", hist: "clock", geo: "globe", filo: "user", mat: "sliders", fis: "zap", qui: "droplet", bio: "activity", ing: "message-circle" };
const LETRAS = "ABCDE";
const estEl = () => document.getElementById("est-corpo");
const estRota = () => est.pilha[est.pilha.length - 1];
const estCom = (n, um, muitos) => `${n} ${n === 1 ? um : muitos}`;
const estDia = (ms) => new Date(ms).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });

async function estRpc(metodo, params) {
  const r = await window.nx.rpc(metodo, params);
  if (r?.error) throw new Error(typeof r.error === "string" ? r.error : r.error.message || "falhou");
  return r?.result;
}

/** Abre o conteúdo uma vez só. A Início também usa (o palco e a "Uma rápida"). */
let estAbrindo = null;
function estCarregar() {
  estAbrindo ??= new Promise((ok, falha) => {
    const s = document.createElement("script");
    s.src = "dashboard/js/gerado/estudo.js"; s.onload = ok; s.onerror = () => falha(new Error("não abri o conteúdo"));
    document.head.appendChild(s);
  }).then(() => { N = window.NxEstudo ?? NxEstudo; est.copia ??= N.COPIA_VAZIA; }, (e) => { estAbrindo = null; throw e; });
  return estAbrindo;
}

async function carregarAbaEstudo() {
  if (!N) {
    estEl().innerHTML = `<div class="u-vazio">Abrindo…</div>`;
    try { await estCarregar(); } catch (e) { estEl().innerHTML = `<div class="u-vazio">${escHtml(e.message)}</div>`; return; }
  }
  estDesenhar();
  await estReler();
}

/** Guarda no serviço o que falta e devolve o motivo, se não deu. */
async function estSalvar() {
  let erro = null;
  for (const f of [...est.porSalvar]) {
    try { await estRpc("estudo.registrar", f); est.porSalvar = est.porSalvar.filter((x) => x.id !== f.id); estGuardar("porSalvar", est.porSalvar); } catch (e) { erro = e; }
  }
  return erro;
}

async function estReler() {
  if (est.sessao && est.porSalvar.some((f) => f.id === est.sessao.id)) estDefinirSessao(null);
  await estSalvar();
  try { est.copia = est.porSalvar.reduce((c, f) => N.copiaComSessao(c, f), { ...N.COPIA_VAZIA, ...await estRpc("estudo.copia") }); } catch (e) { showToast(`Estudo: ${e.message}`, true); return; }
  // Quem está escrevendo ou respondendo não perde o lugar por causa da releitura.
  const r = estRota();
  if (r.nome === "cartoes" && !r.i && !r.virado) { r.lista = null; estDesenhar(); }
  if (!["quiz", "escrever", "cartoes", "correcao"].includes(estRota().nome)) estDesenhar();
}

function estIr(rota) { est.pilha.push(rota); estDesenhar(true); }
function estTrocar(rota) { est.pilha[est.pilha.length - 1] = rota; estDesenhar(true); }
function estVoltarUma() { if (est.pilha.length > 1) est.pilha.pop(); estDesenhar(true); }

/** No meio das questões, voltar pergunta; fora delas, só volta. */
async function estVoltar() {
  const s = est.sessao;
  if (estRota().nome === "quiz" && s && !N.parado(s)) {
    const relogio = N.andando(s);
    if (!await uConfirmar("Parar por aqui?", `${relogio ? "O relógio para e as" : "As"} respostas ficam guardadas. Continue quando quiser pelo início do Estudo.`, { sim: relogio ? "Pausar e sair" : "Guardar e sair", nao: "Continuar respondendo" })) return;
    if (est.sessao) estDefinirSessao(N.pausar(est.sessao));
  }
  estVoltarUma();
}

const estTopo = (titulo, { sobre = "", direita = "", raiz = false } = {}) => uTopo({ titulo, sobre, direita, voltar: raiz ? "" : `data-est="voltar"` });
/** Texto de estudo: cada `## título` vira uma seção com respiro. */
const estTexto = (t) => `<div class="est-texto">${t.trim().split(/^## +/m).filter((p) => p.trim()).map((p, i) => {
  if (i === 0 && !t.trim().startsWith("## ")) return `<section>${renderMarkdown(p)}</section>`;
  const [titulo, ...resto] = p.split("\n");
  return `<section><h3>${escHtml(titulo)}</h3>${renderMarkdown(resto.join("\n").trim())}</section>`;
}).join("")}</div>`;
const estAcerto = (nome, ok, n) => `<div class="est-acerto"><div class="u-fila"><span class="u-cresce">${escHtml(nome)}</span><span class="u-mini u-num"><b>${N.pct(ok, n)}</b> · ${ok} de ${n}</span></div>${uTrilho(ok / Math.max(1, n), "estudo")}</div>`;
const estColunas = (lista) => `<div class="est-colunas">${lista.map((x) => `<div title="${escHtml(x.dica)}"><span>${escHtml(x.topo)}</span><i style="height:${Math.max(4, Math.round(x.v * 90))}px"></i><small>${escHtml(x.pe)}</small></div>`).join("")}</div>`;

// ── sessões ─────────────────────────────────────────────────────────────────

const EST_COMECOS = {
  misturadas: [{ tipo: "materia" }, "Questões misturadas"],
  conta: [{ tipo: "matematica", tipos: [], nivel: 1, quantidade: 5 }, "Matemática do dia"],
  rapida: [{ tipo: "rapida" }, "Só 10 minutos"],
  erros: [{ tipo: "erros" }, "Refazer erros"],
};

function estComecar(pedido, titulo) {
  const questoes = N.montar(pedido, est.copia, est.extras);
  if (!questoes.length) { showToast("Ainda não há questões aqui."); return; }
  void estAbrirSessao(pedido.tipo, titulo, questoes);
}

async function estPodeComecar() {
  const s = est.sessao;
  return !s || !Object.keys(s.resp).length || uConfirmar("Descartar as questões de antes?", `"${s.titulo}" está pela metade. Começar outra apaga as respostas dela.`, { sim: "Descartar e começar", perigo: true });
}
const estIdDeSessao = () => `p-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
async function estAbrirSessao(tipo, titulo, questoes) {
  if (!await estPodeComecar()) return;
  estDefinirSessao({ id: estIdDeSessao(), tipo, titulo, prova: est.prova, questoes, i: 0, resp: {}, inicio: Date.now(), fimEm: null });
  estIr({ nome: "quiz", sel: null });
}
async function estSimular() {
  const m = estModelo();
  if (!await estPodeComecar()) return;
  estDefinirSessao(N.comecarSimulado(m, estIdDeSessao(), `Simulado ${EST_PROVAS.find(([id]) => id === m.prova)[1]} · ${m.nome}`, est.copia, est.extras));
  estTrocar({ nome: "quiz", sel: null });
}
function estDefinirSessao(s) { est.sessao = s; estGuardar("sessao", s); }

async function estTerminar(em) {
  const s = est.sessao;
  if (!s) return;
  const feita = N.corrigir(s, s.resp, em);
  // O resultado fica guardado antes de a sessão sair: fechar o app bem aqui não perde nada.
  if (feita.respostas.length) { est.porSalvar = [...est.porSalvar, feita]; estGuardar("porSalvar", est.porSalvar); }
  estDefinirSessao(null);
  if (!feita.respostas.length) { estVoltarUma(); return; }
  est.copia = N.copiaComSessao(est.copia, feita);
  estTrocar({ nome: "resultado", s, feita });
  const erro = await estSalvar();
  if (erro) showToast(`Não salvei o resultado agora, tento de novo depois: ${erro.message}`, true); else void estReler();
}
/** Entrega o bloco: o próximo espera com o relógio parado, ou vem o resultado. */
function estFecharBloco(em = Date.now()) {
  const { sessao, acabou } = N.fecharBloco(est.sessao, em);
  estDefinirSessao(sessao);
  if (acabou) void estTerminar(em); else estDesenhar(true);
}

async function estEntregar() {
  const s = est.sessao, b = N.blocoAtual(s), faltam = s.questoes.slice(b.de, b.de + b.n).filter((q) => s.resp[q.id] == null).length;
  if (await uConfirmar(N.blocosDe(s).length > 1 ? `Entregar ${b.nome}?` : "Entregar o simulado?", faltam ? `${faltam === 1 ? "Falta 1 questão" : `Faltam ${faltam} questões`}. Em branco conta como erro.` : "Você respondeu todas.", { sim: "Entregar", nao: "Continuar respondendo" }) && est.sessao === s) estFecharBloco();
}

/** O botão principal das questões (e o Enter). */
function estSeguir() {
  const s = est.sessao, q = s.questoes[s.i], r = estRota(), b = N.blocoAtual(s), ultima = s.i + 1 >= b.de + b.n;
  if (s.fimEm) { if (ultima) void estEntregar(); else estMover(s.i + 1); return; }
  if (q.id in s.resp) { if (ultima) void estTerminar(); else estMover(s.i + 1); return; }
  if (r.sel == null) return;
  s.resp[q.id] = r.sel; estDefinirSessao(s);
  estDesenhar();
  document.querySelector("#est-corpo .u-teclas")?.scrollIntoView({ block: "end", behavior: "smooth" });
}
function estMover(i) {
  const s = est.sessao, b = N.blocoAtual(s);
  if (i < b.de || i >= b.de + b.n) return;
  s.i = i; estDefinirSessao(s);
  estRota().sel = null;
  estDesenhar(true);
}
function estEscolher(j) {
  const s = est.sessao, q = s.questoes[s.i];
  if (j >= q.a.length) return;
  if (s.fimEm) { s.resp[q.id] = j; estDefinirSessao(s); } else if (q.id in s.resp) return; else estRota().sel = j;
  estDesenhar();
}

function estRelogio() {
  const s = est.sessao, el = document.getElementById("est-relogio");
  if (estRota().nome !== "quiz" || !s || !N.andando(s)) { clearInterval(est.relogio); est.relogio = null; return; }
  const r = N.restaMs(s);
  if (el) { el.textContent = N.relogio(r); el.classList.toggle("pouco", r <= 300_000); }
  // Se o app ficou fechado ou o PC dormiu, vale a hora em que o tempo acabou, não a de agora.
  const em = N.venceuEm(s);
  if (em !== null) { clearInterval(est.relogio); est.relogio = null; showToast(N.blocosDe(s).length > 1 ? `O tempo de ${N.blocoAtual(s).nome} acabou.` : "O tempo acabou."); document.querySelector(".u-veu")?.remove(); estFecharBloco(em); }
}

// ── telas ───────────────────────────────────────────────────────────────────

function estInicioHTML() {
  const c = est.copia, s = est.sessao, falta = N.proximaFase(est.prova, c.datas), cartoes = N.cartoesDeHoje(c), tema = N.temaDoDia(c), sem = N.semana(c.historico);
  const red = c.redacoes[c.redacoes.length - 1], erros = N.errosDeHoje(c.erros).length, faltam = N.mapaDoEstudo(c).reduce((n, m) => n + m.faltam, 0);
  const feito = (tipo) => (N.feitoHoje(c, tipo) ? "Feito" : "");
  const cartao = (area, desenho, titulo, detalhe, atrs, selo) => uCartao({ area, desenho, titulo, detalhe, atrs, selo, seloTom: "ok" });
  return estTopo("Estudo", { raiz: true }) + `<div class="est-duas">
    <div class="u-pilha g">
      ${s ? uCartao({ area: "estudo", icone: "play", destaque: true, titulo: `Continuar: ${s.titulo}`, atrs: `data-est="continuar"`, detalhe: N.ondeParou(s) }) : ""}
      <section class="u-pilha"><h3 class="u-sec">Hoje</h3><div class="est-grade">
        ${cartao("academia", "raio", "Só 10 minutos", "Dia corrido: seus erros e pontos fracos", `data-est-comecar="rapida"`, N.fezOsDezMinutos(c) ? "Feito" : "")}
        ${cartoes.length ? cartao("ely", "cartas", "Revisar cartões", `${estCom(cartoes.length, "cartão", "cartões")} · ${Math.max(1, Math.round(cartoes.length / 2))} min`, `data-est-ir="cartoes"`) : ""}
        ${cartao("estudo", "livro", tema.nome, `Tema do dia · ${tema.nomeMateria} · 20 min`, `data-est-tema="${tema.id}"`, feito("tema"))}
        ${cartao("planos", "caderno", "Questões", "10 misturadas · 15 min", `data-est-comecar="misturadas"`, feito("materia"))}
        ${cartao("musica", "calculadora", "Matemática", "5 contas de tipos diferentes · 8 min", `data-est-comecar="conta"`, feito("matematica"))}
      </div></section>
      <section class="u-pilha"><h3 class="u-sec">Treinar</h3><div class="est-grade">
        ${cartao("estudo", "pastas", "Por tema", "Escolha a matéria", `data-est-ir="materias"`)}
        ${cartao("academia", "cronometro", "Simulado", "Em blocos, com relógio", `data-est-ir="simulado"`)}
        ${cartao("musica", "calculadora", "Contas de matemática", "Tipos e nível", `data-est-ir="matematica"`)}
        ${cartao("ely", "refazer", "Caderno de erros", erros ? `${erros} para hoje` : c.erros.length ? "Voltam amanhã" : "Nenhum ainda", `data-est-ir="erros"`)}
      </div></section>
    </div>
    <aside class="u-pilha g">
      <div class="u-bloco u-pilha">${uSeg("prova", EST_PROVAS, est.prova)}
        ${falta ? `<div class="u-fila" style="gap:16px"><b class="est-dias u-num">${falta.dias}</b><div class="u-cresce"><b>${falta.dias === 1 ? "dia" : "dias"} para a ${escHtml(falta.prova.nome)}</b><div class="u-leg">${escHtml(falta.fase.nome)}</div></div>${falta.fase.previsao ? `<span class="u-selo aviso">previsão</span>` : ""}</div>` : ""}</div>
      <section class="u-pilha"><h3 class="u-sec">Estudar</h3><div class="u-grupo">
        ${uLinha({ icone: "bookmark", area: "estudo", titulo: "O que falta", valor: faltam ? estCom(faltam, "tema", "temas") : "tudo firme", atrs: `data-est-ir="materias"` })}
        ${uLinha({ icone: "edit", area: "estudo", titulo: "Redação", valor: red ? `última ${red.nota}/${red.max}` : "propostas e nota", atrs: `data-est-ir="redacao"` })}
        ${uLinha({ icone: "file-text", area: "estudo", titulo: "Leituras da Fuvest", valor: `${c.lidas.length} de ${N.PACOTE.obras.length} lidas`, atrs: `data-est-ir="leituras"` })}
        ${uLinha({ icone: "activity", area: "estudo", titulo: "Desempenho", valor: sem.n ? `${N.pct(sem.ok, sem.n)} na semana` : "sem respostas", atrs: `data-est-ir="desempenho"` })}
        ${uLinha({ icone: "calendar", area: "estudo", titulo: "Provas", valor: "datas e pesos", atrs: `data-est-ir="provas"` })}
      </div><p class="u-mini">Questões no estilo das provas, não oficiais.</p></section>
    </aside></div>`;
}

/** O próximo passo num botão: tema novo abre o resumo, tema começado vai direto às questões. */
const estPassoHTML = (p, comMateria) => `<div class="u-bloco est-passo"><div class="u-cresce"><span class="u-leg">Próximo passo${comMateria ? ` · ${escHtml(p.tema.nomeMateria)}` : ""}</span><h3 class="u-t2">${escHtml(p.tema.nome)}</h3><span class="u-leg">${escHtml(p.porque)}</span></div>
  ${p.situacao === "novo" ? `<button class="u-btn acao g" data-est-tema="${p.tema.id}">Começar este tema</button>` : `<button class="u-btn acao g" data-est="treinar" data-id="${p.tema.id}">Treinar 8 questões</button>`}</div>`;
const estFaltam = (m) => (m.faltam ? `${m.faltam === 1 ? "falta" : "faltam"} ${m.faltam} de ${m.total}` : "tudo firme");

const estMateriasHTML = () => estTopo("O que falta") + `<div class="u-pilha g">${estPassoHTML(N.passoDoTema(N.temaDoDia(est.copia), est.copia), true)}
  <div class="est-grade tres">${N.mapaDoEstudo(est.copia).map((m) => `<button class="u-cartao est-mat" style="--area:var(--area-estudo)" data-est-materia="${m.id}"><span class="u-area">${ico(EST_ICONE[m.id] ?? "bookmark")}</span><span class="u-cresce"><span class="u-fila"><b class="u-cresce">${escHtml(m.nome)}</b><span class="u-mini u-num">${estFaltam(m)}</span></span>${uTrilho(m.firmes / m.total)}</span></button>`).join("")}</div></div><p class="u-mini est-pe">Um tema fica firme com 5 respostas ou mais e 70% de acerto.</p>`;

function estMateriaHTML(id) {
  const m = N.mapaDoEstudo(est.copia).find((x) => x.id === id);
  const grupo = ([s, nome]) => (m.temas[s].length ? `<section class="u-pilha"><h3 class="u-sec">${nome} (${m.temas[s].length})</h3><div class="est-temas">${m.temas[s].map((t) => { const d = est.copia.temas[t.id]; return `<button class="u-linha" data-est-tema="${t.id}"><span class="u-cresce">${escHtml(t.nome)}</span>${d?.n ? `<span class="val">${N.pct(d.ok, d.n)}</span>` : ""}<span class="seta">${ico("chevron-right", "ico-sm")}</span></button>`; }).join("")}</div></section>` : "");
  return estTopo(m.nome, { sobre: estFaltam(m), direita: `<button class="u-btn" data-est="dez" data-id="${id}">10 questões misturadas</button>` }) + `<div class="u-pilha g">${estPassoHTML(m.passo)}${[["firmar", "Falta firmar"], ["novo", "Falta começar"], ["firme", "Firmes"]].map(grupo).join("")}</div>`;
}

/** O tamanho escolhido na tela do simulado (o primeiro da prova, se nenhum). */
const estModelo = () => { const l = N.modelosDe(est.prova); return l.find((m) => m.id === estRota().modelo) ?? l[0]; };
function estSimuladoHTML() {
  const m = estModelo(), varios = m.partes.length > 1;
  return estTopo("Simulado", { direita: uSeg("prova", EST_PROVAS, est.prova) }) + `<div class="est-estreita u-pilha g">
    <div class="u-grupo" role="radiogroup" aria-label="Tamanho">${N.modelosDe(est.prova).map((x) => `<button class="u-linha est-modelo" role="radio" aria-checked="${x === m}" data-est="modelo" data-id="${x.id}"><span class="u-cresce"><b>${escHtml(x.nome)}</b><small>${N.questoesDo(x)} questões · ${N.duracao(N.minutosDo(x))}</small></span>${x === m ? ico("check") : ""}</button>`).join("")}</div>
    <button class="u-btn acao g largo" data-est="simular">Começar</button>
    <section class="u-pilha"><h3 class="u-sec">${varios ? `${m.partes.length} blocos` : "Um bloco só"}</h3><div class="u-grupo">${m.partes.map((p) => uLinha({ titulo: p.nome, valor: `${Object.values(p.qs).reduce((a, b) => a + b, 0)} questões · ${N.duracao(p.min)}` })).join("")}</div>
      <p class="u-mini">${varios ? "O relógio para entre um bloco e outro, e quando você pausar." : "O relógio para quando você pausar."}${m.prova === "enem" && m.id === "dia1" ? " A redação fica de fora: ela tem a tela dela." : ""}</p></section></div>`;
}

/** O relógio parado: entre dois blocos ou porque ele pausou. As questões ficam escondidas. */
function estIntervaloHTML() {
  const s = est.sessao, b = N.blocoAtual(s), blocos = N.blocosDe(s), k = s.bloco ?? 0, novo = N.blocoNovo(s), feitas = s.questoes.slice(b.de, b.de + b.n).filter((q) => s.resp[q.id] != null).length;
  return estTopo(novo ? `Agora: ${b.nome}` : "Em pausa", { sobre: s.titulo }) + `<div class="est-estreita u-pilha g">
    <div class="u-bloco est-parado"><b class="u-num">${N.relogio(N.restaMs(s))}</b><span class="u-leg">${novo ? `${b.n} questões` : `${escHtml(b.nome)} · ${feitas} de ${b.n} respondidas`}</span></div>
    <button class="u-btn acao g largo" data-est="retomar">${novo ? "Começar o bloco" : "Continuar"}</button>
    <p class="u-leg est-centro">O relógio está parado. Pode fechar o app e voltar outro dia.</p>
    ${blocos.length > 1 ? `<div class="u-grupo">${blocos.map((x, i) => uLinha({ titulo: x.nome, valor: i < k ? "Feito" : i === k ? "Agora" : `${x.n} questões` })).join("")}</div>` : ""}
    <button class="u-btn fantasma largo" data-est="encerrar">Encerrar e ver o resultado</button></div>`;
}

/** O caderno de erros: quantas são para hoje, um botão, e o que falta para cada uma sair. */
function estErrosHTML() {
  const { erros } = est.copia, hoje = N.errosDeHoje(erros), n = Math.min(10, hoje.length), sai = N.ACERTOS_PARA_SAIR;
  if (!erros.length) return estTopo("Caderno de erros") + `<div class="u-vazio">${uDesenho("feito", 76)}Nada aqui. O que você errar nas questões vem para cá.<button class="u-btn acao" data-est-comecar="misturadas">Fazer 10 questões</button></div>`;
  return estTopo("Caderno de erros") + `<div class="est-estreita u-pilha g">
    <div class="u-bloco u-fila" style="gap:16px"><b class="est-dias u-num">${hoje.length}</b><b class="u-cresce">${hoje.length ? "para refazer hoje" : "para hoje. As outras voltam amanhã"}</b></div>
    ${n ? `<button class="u-btn acao g largo" data-est-comecar="erros">${n === 1 ? "Refazer 1 questão" : `Refazer ${n} questões`}</button>` : ""}
    <section class="u-pilha"><h3 class="u-sec">No caderno (${erros.length})</h3><div class="u-grupo">${erros.slice().reverse().slice(0, 30).map((q) => { const s = N.situacao(q.r); return uLinha({ titulo: q.e.trim().split("\n").pop().replace(/[*_]/g, ""), detalhe: `${N.temaDe(q.tema)?.nomeMateria ?? ""} · ${s.acertos ? `${s.acertos} de ${sai} acertos` : "nenhum acerto ainda"}${s.hoje ? "" : " · volta amanhã"}` }); }).join("")}</div>
      <p class="u-mini">Cada questão sai depois de ${sai} acertos, em dias diferentes.</p></section></div>`;
}

function estTemaHTML(r) {
  const t = N.temaDe(r.id), c = N.PACOTE.temas[r.id], d = est.copia.temas[r.id], outra = est.copia.outras[r.id];
  const quantas = t.materia === "mat" ? 8 : Math.min(8, c.q.length + est.extras.filter((q) => q.tema === r.id).length);
  const aba = r.aba ?? "resumo";
  const corpo = aba === "resumo"
    ? `<div class="u-bloco est-leitura">${estTexto(c.t)}</div>${outra ? `<div class="u-bloco est-leitura"><h3 class="u-sec">Outra explicação</h3>${estTexto(outra)}</div>` : ""}`
    : c.v.length ? `<div class="u-grupo">${c.v.map((v) => uLinha({ icone: "play", area: "estudo", titulo: v.titulo, detalhe: [v.canal, v.dur].filter(Boolean).join(" · "), atrs: `data-est-abrir="${escHtml(v.url)}"` })).join("")}</div>` : `<div class="u-vazio">Ainda não escolhi vídeos para este tema.</div>`;
  return estTopo(t.nome, { sobre: t.nomeMateria }) + `<div class="est-tema"><div class="u-pilha">
      ${uSeg("aba", [["resumo", "Resumo"], ["videos", "Vídeos"]], aba)}${corpo}</div>
    <aside class="est-lado u-pilha">
      <div class="u-bloco u-pilha">${d?.n ? `<div class="u-dados">${uDado(N.pct(d.ok, d.n), "acerto")}${uDado(String(d.n), "respondidas")}</div>` : `<span class="u-leg">Você ainda não treinou este tema.</span>`}
        <button class="u-btn acao g largo" data-est="treinar" data-id="${r.id}">Fazer ${quantas} questões</button></div>
      <div class="u-grupo">
        ${r.id === N.TEMA_DAS_LEITURAS ? uLinha({ icone: "bookmark", titulo: "Abrir as leituras", atrs: `data-est-ir="leituras"` }) : ""}
        <button class="u-linha" data-est="explicar" data-id="${r.id}" ${r.pedindo ? "disabled" : ""}>${ico("refresh")}<span class="u-cresce"><b>${r.pedindo === "explicar" ? "A Ely está escrevendo…" : "Explicar de outro jeito"}</b></span></button>
        <button class="u-linha" data-est="duvida" data-id="${r.id}">${ico("message-circle")}<span class="u-cresce"><b>Tirar dúvida com a Ely</b></span></button>
        <button class="u-linha" data-est="novas" data-id="${r.id}" ${r.pedindo ? "disabled" : ""}>${ico("plus")}<span class="u-cresce"><b>${r.pedindo === "questoes" ? "Escrevendo questões novas…" : "Pedir questões novas"}</b><small>Escritas na hora, leva cerca de um minuto</small></span></button>
        <button class="u-linha" data-est-abrir="${escHtml(`https://www.youtube.com/results?search_query=${encodeURIComponent(`${t.nome} ${t.nomeMateria} aula vestibular`)}`)}">${ico("search")}<span class="u-cresce"><b>Buscar no YouTube</b></span></button>
      </div></aside></div>`;
}

function estMatematicaHTML() {
  const e = est.mat, n = e.tipos.length;
  return estTopo("Matemática") + `<div class="est-estreita u-pilha g">
    <div class="u-fila" style="gap:28px;flex-wrap:wrap"><div class="u-pilha" style="gap:8px"><h3 class="u-sec">Nível</h3>${uSeg("nivel", [["1", "Fácil"], ["2", "Médio"], ["3", "Difícil"]], e.nivel)}</div>
      <div class="u-pilha" style="gap:8px"><h3 class="u-sec">Quantas questões</h3>${uSeg("quantas", ["5", "10", "15", "20"].map((x) => [x, x]), e.quantas)}</div></div>
    <section class="u-pilha"><h3 class="u-sec">${n ? `Tipos (${n})` : "Tipos: todos misturados"}${n ? `<button class="u-btn p fantasma" data-est="misturar">Misturar todos</button>` : ""}</h3>
      <div class="est-chips">${N.TIPOS_MAT.map((t) => `<button class="u-chip" data-est-tipo="${t.id}" aria-pressed="${e.tipos.includes(t.id)}">${escHtml(t.nome)}</button>`).join("")}</div></section>
    <button class="u-btn acao g largo" data-est="contas">Começar ${e.quantas} questões</button></div>`;
}

function estQuizHTML(r) {
  const s = est.sessao, q = s.questoes[s.i], b = N.blocoAtual(s), corrige = !s.fimEm, respondida = q.id in s.resp, mostrou = corrige && respondida, marcada = respondida ? s.resp[q.id] : r.sel, ultima = s.i + 1 >= b.de + b.n;
  const alts = q.a.map((a, j) => {
    const cls = mostrou ? (j === q.c ? " certa" : j === marcada ? " errada" : " fora") : j === marcada ? " sel" : "";
    return `<button class="est-alt${cls}" role="radio" aria-checked="${j === marcada}" data-est-alt="${j}" ${mostrou ? "disabled" : ""}><b>${LETRAS[j]}</b><span>${renderMarkdown(a)}</span>${cls === " certa" ? ico("check", "ico-sm") : cls === " errada" ? ico("x", "ico-sm") : ""}</button>`;
  }).join("");
  const pe = corrige
    ? `<button class="u-btn acao g largo" data-est="seguir" ${!mostrou && r.sel == null ? "disabled" : ""}>${mostrou ? (ultima ? "Ver o resultado" : "Próxima") : "Responder"}</button>`
    : `<div class="u-fila"><button class="u-btn g" data-est="anterior" ${s.i > b.de ? "" : "disabled"} aria-label="Questão anterior">${ico("chevron-left", "ico-sm")}</button><button class="u-btn g u-cresce${ultima || respondida ? " acao" : ""}" data-est="seguir">${ultima ? "Entregar" : respondida ? "Próxima" : "Pular"}</button></div>`;
  return uTopo({ titulo: s.titulo, voltar: `data-est="voltar"`, direita: s.fimEm ? `<b id="est-relogio" class="u-num"></b><button class="u-btn" data-est="pausar">${ico("pause", "ico-sm")}Pausar</button><button class="u-btn" data-est="entregar">Entregar</button>` : "" })
    + `<div class="est-quiz${s.fimEm ? " prova" : ""}"><div class="u-pilha">
      <div class="u-fila"><span class="u-leg u-cresce">${escHtml(N.temaDe(q.tema)?.nomeMateria ?? "")}</span><span class="u-leg u-num">${s.i - b.de + 1} de ${b.n}</span></div>${uTrilho((s.i - b.de + (mostrou ? 1 : 0)) / b.n, "estudo")}
      <div class="est-enunciado">${renderMarkdown(q.e)}</div><div class="est-alts" role="radiogroup" aria-label="Alternativas">${alts}</div>
      ${mostrou ? `<div class="u-bloco est-explica" aria-live="polite"><b class="${marcada === q.c ? "ok" : "erro"}">${marcada === q.c ? "Certa" : `Era a ${LETRAS[q.c]}`}</b>${renderMarkdown(q.x)}</div>` : ""}
      ${pe}<p class="u-teclas"><span><kbd>A</kbd>–<kbd>E</kbd> escolhe</span><span><kbd>Enter</kbd> ${s.fimEm ? "segue" : "responde e segue"}</span>${s.fimEm ? `<span><kbd>←</kbd><kbd>→</kbd> anda</span>` : ""}</p></div>
      ${s.fimEm ? `<nav class="est-mapa u-bloco" aria-label="Questões">${s.questoes.slice(b.de, b.de + b.n).map((x, k) => [x, b.de + k]).map(([x, i]) => `<button data-est-q="${i}" class="${s.resp[x.id] != null ? "feita" : ""}${i === s.i ? " atual" : ""}" aria-label="Questão ${i - b.de + 1}${s.resp[x.id] != null ? ", respondida" : ""}">${i - b.de + 1}</button>`).join("")}</nav>` : ""}</div>`;
}

function estResultadoHTML({ s, feita }) {
  const n = feita.respostas.length, ok = feita.respostas.filter((r) => r.acertou).length, min = Math.max(1, Math.round((s.fimEm ? N.usadoMs(s, feita.em) : feita.em - s.inicio) / 60_000));
  const erradas = s.questoes.filter((q) => q.id in s.resp && s.resp[q.id] !== q.c);
  const mats = N.MATERIAS.map((m) => { const r = feita.respostas.filter((x) => N.temaDe(x.tema)?.materia === m.id); return { nome: m.nome, n: r.length, ok: r.filter((x) => x.acertou).length }; }).filter((m) => m.n);
  return estTopo(`${ok} de ${n}`, { sobre: s.titulo }) + `<div class="est-estreita u-pilha g">
    <div class="u-bloco u-dados quatro">${uDado(N.pct(ok, n), "acerto", true)}${uDado(min > 600 ? "–" : `${min} min`, "tempo", true)}${uDado(String(erradas.length), erradas.length === 1 ? "cartão novo" : "cartões", true)}</div>
    ${mats.length > 1 ? `<section class="u-pilha"><h3 class="u-sec">Por matéria</h3><div class="u-grupo est-lista">${mats.map((m) => estAcerto(m.nome, m.ok, m.n)).join("")}</div></section>` : ""}
    <div class="u-fila"><button class="u-btn acao g u-cresce" data-est="voltar">Concluir</button>${s.tipo === "matematica" ? `<button class="u-btn g" data-est-trocar="matematica">Outra série</button>` : ""}${s.tipo === "tema" && erradas.length ? `<button class="u-btn g" data-est="reler" data-id="${s.questoes[0].tema}">Reler o resumo</button>` : ""}</div>
    ${erradas.length ? `<section class="u-pilha"><h3 class="u-sec">O que você errou</h3>${erradas.map((q) => `<div class="u-bloco est-errada"><div class="est-enunciado">${renderMarkdown(q.e)}</div>
      <div class="erro">${s.resp[q.id] == null ? "Em branco" : `Você: ${LETRAS[s.resp[q.id]]}) ${escHtml(q.a[s.resp[q.id]].replace(/\*/g, ""))}`}</div><b class="ok">Certa: ${LETRAS[q.c]}) ${escHtml(q.a[q.c].replace(/\*/g, ""))}</b><div class="u-leg">${renderMarkdown(q.x)}</div></div>`).join("")}</section>` : ""}</div>`;
}

function estCartoesHTML(r) {
  r.lista ??= N.cartoesDeHoje(est.copia);
  const c = r.lista[r.i], total = r.lista.length, hoje = N.diaDe(Date.now()), restam = c ? 0 : N.vencidos(est.copia.cartoes, hoje).length;
  if (!total && !restam) return estTopo("Cartões") + `<div class="u-vazio">${uDesenho("feito", 76)}Nada para revisar hoje. O que você erra nas questões volta aqui no dia certo.</div>`;
  if (!c) return estTopo(total ? `${r.certos} de ${total}` : "Meta do dia", { sobre: "Revisão feita" }) + `<div class="est-estreita u-pilha"><p>${r.certos < total ? "Os que você errou voltam amanhã." : "Cada um volta perto do dia em que você começaria a esquecer."}</p>${restam ? `<p class="u-leg">${restam === 1 ? "Ficou 1 cartão atrasado. Ele entra" : `Ficaram ${restam} cartões atrasados. Eles entram`} aos poucos nos próximos dias.</p>` : ""}<div class="u-fila"><button class="u-btn acao g u-cresce" data-est="voltar">Concluir</button>${restam ? `<button class="u-btn g" data-est="mais-cartoes">Revisar mais ${Math.min(10, restam)}</button>` : ""}</div></div>`;
  const volta = N.voltaEm(c, hoje);
  return estTopo("Cartões", { direita: `<span class="u-leg u-num">${r.i + 1} de ${total}</span><button class="u-ico" data-est="menu-cartao" aria-label="Opções do cartão">${ico("menu")}</button>` }) + `<div class="est-estreita u-pilha">${uTrilho(r.i / total, "ely")}
    <div class="u-bloco est-carta"><p>${escHtml(c.frente)}</p>${r.virado ? `<p class="verso" aria-live="polite">${escHtml(c.verso)}</p>` : ""}</div>
    ${r.virado ? `<div class="est-notas" role="group" aria-label="Como foi lembrar?">${EST_NOTAS.map((nome, k) => `<button class="n${k + 1}" data-est="nota" data-n="${k + 1}"><b>${nome}</b><small>${N.emQuanto(volta[k + 1])}</small></button>`).join("")}</div>` : `<button class="u-btn acao g largo" data-est="virar">Mostrar a resposta</button>`}
    <p class="u-teclas">${r.virado ? `<span><kbd>1</kbd> a <kbd>4</kbd> responde</span><span><kbd>Enter</kbd> é Bom</span>` : `<span><kbd>Enter</kbd> mostra a resposta</span>`}</p></div>`;
}
const EST_NOTAS = ["Errei", "Difícil", "Bom", "Fácil"];

function estDesempenhoHTML() {
  const c = est.copia, s = N.semana(c.historico), fracos = N.temasFracos(c.temas).slice(0, 3), sims = c.historico.filter((h) => h.tipo === "mini" || h.tipo === "simulado").slice(-8);
  const mats = N.porMateria(c.temas).filter((m) => m.n >= 10).sort((a, b) => a.ok / a.n - b.ok / b.n);
  if (!c.historico.some((h) => h.n)) return estTopo("Desempenho") + `<div class="u-vazio">${uDesenho("degraus", 76)}Responda algumas questões e o seu desempenho aparece aqui.<button class="u-btn acao" data-est-comecar="misturadas">Fazer 10 questões</button></div>`;
  return estTopo("Desempenho") + `<div class="est-duas"><div class="u-pilha g">
      <div class="u-bloco u-dados">${uDado(N.pct(s.ok, s.n), `acerto na semana${s.variacao ? ` · ${s.variacao > 0 ? "+" : "−"}${Math.abs(s.variacao)} pontos` : ""}`, true)}${uDado(String(s.n), "questões na semana", true)}</div>
      <section class="u-pilha"><h3 class="u-sec">Onde treinar</h3>${fracos.length ? `<div class="u-grupo">${fracos.map((f) => `<div class="u-linha"><button class="est-nome u-cresce" data-est-tema="${f.id}"><b>${escHtml(f.nome)}</b><small>${escHtml(f.nomeMateria)} · ${N.pct(f.ok, f.n)} de acerto</small></button><button class="u-btn p" data-est="treinar" data-id="${f.id}">Treinar</button></div>`).join("")}</div>` : `<p class="u-leg">Nenhum tema abaixo de 70% com 3 respostas ou mais.</p>`}</section>
      ${sims.length ? `<section class="u-pilha"><h3 class="u-sec">Simulados</h3><div class="u-bloco">${estColunas(sims.map((h) => ({ v: h.ok / Math.max(1, h.n), topo: N.pct(h.ok, h.n), pe: estDia(h.em), dica: `${h.ok} de ${h.n}` })))}</div></section>` : ""}
    </div><aside>${mats.length ? `<section class="u-pilha"><h3 class="u-sec">Por matéria</h3><div class="u-grupo est-lista">${mats.map((m) => estAcerto(m.nome, m.ok, m.n)).join("")}</div><p class="u-mini">Aparecem as matérias com 10 respostas ou mais.</p></section>` : ""}</aside></div>`;
}

function estLeiturasHTML() {
  const lidas = new Set(est.copia.lidas), obras = N.PACOTE.obras;
  return estTopo("Leituras da Fuvest 2028", { direita: `<span class="u-leg u-num">${lidas.size} de ${obras.length} lidas</span>` }) + `<div class="u-pilha">${uTrilho(lidas.size / obras.length, "estudo")}<div class="est-grade tres">${obras.map((o) => uCartao({ area: "estudo", icone: lidas.has(o.id) ? "check" : "bookmark", titulo: o.titulo, selo: lidas.has(o.id) ? "Lida" : "", seloTom: "ok", detalhe: `${o.autor} · ${o.ano}`, atrs: `data-est-obra="${o.id}"` })).join("")}</div></div>`;
}

function estObraHTML(id) {
  const o = N.PACOTE.obras.find((x) => x.id === id), lida = est.copia.lidas.includes(id);
  return estTopo(o.titulo, { sobre: `${o.autor} · ${o.ano}` }) + `<div class="est-tema"><div class="u-bloco est-leitura">${estTexto(o.t)}</div><aside class="est-lado u-pilha">
    <button class="u-btn acao g largo" data-est="obra-questoes" data-id="${id}">Fazer ${o.q.length} questões</button>
    <button class="u-btn g largo" data-est="lida" data-id="${id}">${ico(lida ? "rotate" : "check", "ico-sm")}${lida ? "Marcar como não lida" : "Já li este livro"}</button>
    <p class="u-mini">O guia ajuda a revisar, mas não substitui o livro: a 2ª fase pede trecho e interpretação.</p></aside></div>`;
}

function estProvasHTML(r) {
  const p = N.PACOTE.provas.find((x) => x.id === est.prova), fases = N.fasesDe(p, est.copia.datas), previsao = fases.some((f) => f.previsao), misto = previsao && fases.some((f) => !f.previsao);
  const quando = (f) => (f.previsao ? f.quando.charAt(0).toUpperCase() + f.quando.slice(1) : new Date(`${f.data}T12:00`).toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long", year: "numeric" }));
  return estTopo("Provas", { direita: uSeg("prova", EST_PROVAS, est.prova) }) + `<div class="est-duas"><div class="u-pilha g">
      <div><h3 class="u-t2">${escHtml(p.nome)}</h3><p class="u-leg" style="margin:2px 0 0">${escHtml(p.resumo)}</p></div>
      <ol class="est-fases">${fases.map((f) => { const d = N.diasPara(f.data); return `<li class="${f.previsao ? "prev" : ""}"><div class="u-fila"><b class="u-cresce">${escHtml(f.nome)}</b>${d >= 0 ? `<span class="u-leg u-num">${f.previsao ? "cerca de " : ""}${d} dias</span>` : ""}</div><div>${escHtml(quando(f))}${misto && f.previsao ? ` <span class="u-selo aviso">previsão</span>` : ""}</div><div class="u-leg">${escHtml(f.oque)}</div></li>`; }).join("")}</ol>
      ${previsao ? `<div class="u-bloco u-pilha"><span>${escHtml(p.nota)}</span><button class="u-btn p" style="align-self:flex-start" data-est="datas" ${r.buscando ? "disabled" : ""}>${ico("search", "ico-sm")}${r.buscando ? "Procurando…" : "Procurar datas oficiais"}</button></div>` : ""}
    </div><aside class="u-pilha g">
      <section class="u-pilha"><h3 class="u-sec">Quanto vale</h3><div class="u-grupo">${p.pesos.map((x) => `<div class="u-linha est-peso"><span class="u-cresce">${escHtml(x.nome)}</span><span class="u-leg">${escHtml(x.valor)}</span></div>`).join("")}</div></section>
      <section class="u-pilha"><h3 class="u-sec">Como se organizar</h3><ol class="u-bloco est-dicas">${p.dicas.map((d) => `<li>${escHtml(d)}</li>`).join("")}</ol></section>
      <section class="u-pilha"><h3 class="u-sec">Fontes</h3><div class="u-grupo">${p.fontes.map((f) => uLinha({ icone: "external", titulo: f.nome, atrs: `data-est-abrir="${escHtml(f.url)}"` })).join("")}</div><p class="u-mini">Conferido em ${N.PACOTE.conferidoEm.split("-").reverse().join("/")}.</p></section>
    </aside></div>`;
}

function estRedacaoHTML(r) {
  const prova = r.prova ??= est.prova === "fuvest" ? "fuvest" : "enem", { propostas, temas } = N.PACOTE.redacao;
  const notas = est.copia.redacoes.filter((x) => (x.prova === "enem") === (prova === "enem")).slice(-6), selo = (id) => (est.rascunhos[id] ? "Rascunho" : "");
  const abrir = (id, tema, proposta = "") => `data-est="escrever" data-id="${escHtml(id)}" data-prova="${prova}" data-tema="${escHtml(tema)}" data-proposta="${escHtml(proposta)}"`;
  return estTopo("Redação", { direita: uSeg("provared", EST_PROVAS_RED, prova) }) + `<div class="est-duas"><div class="u-pilha g">
      <section class="u-pilha"><h3 class="u-sec">Praticar</h3>
        ${propostas.filter((p) => p.prova === prova).map((p) => uCartao({ area: "estudo", icone: "edit", titulo: p.titulo, selo: selo(p.id), detalhe: "Proposta com textos de apoio", atrs: abrir(p.id, p.titulo, p.id) })).join("")}
        ${uCartao({ area: "planos", desenho: "camera", titulo: "Corrigir uma redação minha", selo: selo(`livre-${prova}`), detalhe: "Cole o texto ou mande a foto da folha", atrs: abrir(`livre-${prova}`, "") })}
        <div class="u-grupo">${uLinha({ icone: "check", area: "estudo", titulo: `Como a ${prova === "enem" ? "banca do Enem" : "Fuvest"} corrige`, atrs: `data-est="criterios" data-prova="${prova}"` })}</div></section>
      ${notas.length ? `<section class="u-pilha"><h3 class="u-sec">Suas notas</h3>${notas.length > 1 ? `<div class="u-bloco">${estColunas(notas.map((x) => ({ v: x.nota / x.max, topo: String(x.nota), pe: estDia(x.em), dica: `${x.nota} de ${x.max}` })))}</div>` : ""}<div class="u-grupo">${notas.slice().reverse().map((x) => uLinha({ titulo: `${x.nota} de ${x.max}`, detalhe: x.tema || x.resumo, valor: estDia(x.em), atrs: x.criterios ? `data-est="abrir-nota" data-em="${x.em}"` : "" })).join("")}</div><p class="u-mini">Notas estimadas pela Ely, não oficiais.</p></section>` : ""}
    </div><aside class="u-pilha"><h3 class="u-sec">Temas que já caíram</h3><div class="u-grupo">${temas.filter((t) => t.prova === prova).map((t) => { const id = `${t.prova}-${t.ano}`; return uLinha({ titulo: `${t.ano}${est.rascunhos[id] ? " · rascunho" : ""}`, detalhe: t.tema, atrs: abrir(id, t.tema) }); }).join("")}</div></aside></div>`;
}

const estPalavras = (t) => (t.trim() ? t.trim().split(/\s+/).length : 0);
const estAjuda = (n) => (n && n < 50 ? `${n} palavras · a correção pede pelo menos 50` : n ? `${n} palavras · cerca de ${Math.max(1, Math.round(n / 10))} linhas de folha` : "A folha tem 30 linhas, perto de 300 palavras.");

function estEscreverHTML(r) {
  const p = N.PACOTE.redacao.propostas.find((x) => x.id === r.proposta), texto = est.rascunhos[r.id] ?? "", n = estPalavras(texto);
  return estTopo(r.tema || "Corrigir uma redação", { sobre: `Redação · ${r.prova === "enem" ? "Enem" : "Fuvest"}` }) + `<div class="${p ? "est-escrever" : "est-estreita"}">
    ${p ? `<div class="u-pilha"><p style="margin:0">${escHtml(p.comando)}</p><div class="u-bloco est-leitura">${estTexto(p.apoio)}</div><details class="u-bloco"><summary>Caminhos possíveis</summary>${renderMarkdown(p.caminhos.map((c) => `- ${c}`).join("\n"))}</details></div>` : ""}
    <form class="u-pilha est-lado" data-est-form>
      ${r.temaFixo ? "" : `<label class="u-campo">Tema (opcional)<input name="tema" maxlength="300" value="${escHtml(r.temaDigitado ?? "")}" placeholder="O tema que a prova pediu"></label>`}
      <label class="u-campo">Sua redação<textarea name="texto" rows="${p ? 18 : 16}" placeholder="Escreva aqui. Fica salvo sozinho.">${escHtml(texto)}</textarea></label>
      <span class="u-mini" data-est-ajuda>${estAjuda(n)}</span>
      <label class="u-campo">Ou a foto da folha<input type="file" name="foto" accept="image/*"></label>
      <button class="u-btn acao g largo" data-est-corrigir ${r.enviando || (n < 50 && !est.foto) ? "disabled" : ""}>${r.enviando ? "Corrigindo… leva até um minuto" : "Corrigir"}</button>
      <span class="u-mini">A Ely corrige pelos critérios da prova. A nota é uma estimativa, não a oficial.</span></form></div>`;
}

const estMudou = (n, depois = "") => (n ? `<b class="u-num ${n > 0 ? "ok" : "erro"}">${n > 0 ? "+" : "−"}${Math.abs(n)}${depois}</b>` : "");
function estCorrecaoHTML({ c, prova, tema, antes, volta }) {
  const mudou = N.compararRedacoes(c, antes), trechos = c.trechos ?? [];
  return estTopo(`${c.nota} de ${c.max}`, { sobre: [prova === "enem" ? "Enem" : "Fuvest", tema].filter(Boolean).join(" · ") }) + `<div class="est-estreita u-pilha g">
    <div>${antes ? `<p style="margin:0 0 4px">${mudou.total ? estMudou(mudou.total, ` pontos desde ${estDia(antes.em)}`) : `<b>Igual à anterior</b>`}</p>` : ""}<span class="u-leg">Nota estimada pela Ely. A da banca pode ser diferente.</span>${c.resumo ? `<p style="margin:12px 0 0">${escHtml(c.resumo)}</p>` : ""}</div>
    ${trechos.length ? `<section class="u-pilha"><h3 class="u-sec">${trechos.length > 1 ? "Trechos a melhorar" : "Trecho a melhorar"}</h3>${trechos.map((t) => `<div class="u-bloco est-trecho"><i>“${escHtml(t.trecho)}”</i><span class="u-leg">${escHtml(t.problema)}</span>${t.sugestao ? `<div><small class="ok">Ficaria melhor</small>${escHtml(t.sugestao)}</div>` : ""}</div>`).join("")}</section>` : ""}
    <section class="u-pilha"><h3 class="u-sec">Por competência</h3><div class="u-grupo est-lista">${c.criterios.map((k, i) => `<div class="est-acerto"><div class="u-fila"><b class="u-cresce">${escHtml(k.nome)}</b>${estMudou(mudou.criterios[i])}<span class="u-num">${k.nota}/${k.max}</span></div>${uTrilho(k.nota / k.max, "estudo")}<span class="u-leg">${escHtml(k.comentario)}</span></div>`).join("")}</div></section>
    ${c.melhorar?.length ? `<section class="u-pilha"><h3 class="u-sec">Para a próxima</h3><ol class="u-bloco est-dicas">${c.melhorar.map((m) => `<li>${escHtml(m)}</li>`).join("")}</ol></section>` : ""}
    <div class="u-fila">${volta ? `<button class="u-btn acao g u-cresce" data-est="reescrever">Reescrever</button><button class="u-btn g u-cresce" data-est="voltar">Concluir</button>` : `<button class="u-btn acao g u-cresce" data-est="voltar">Concluir</button>`}</div></div>`;
}

function estDesenhar(subir = false) {
  const el = estEl(), r = estRota();
  if (!el || !N) return;
  if (r.nome === "quiz" && !est.sessao) { estVoltarUma(); return; }
  const telas = {
    inicio: estInicioHTML, materias: estMateriasHTML, materia: () => estMateriaHTML(r.id), tema: () => estTemaHTML(r), matematica: estMatematicaHTML, simulado: estSimuladoHTML, erros: estErrosHTML, quiz: () => (N.parado(est.sessao) ? estIntervaloHTML() : estQuizHTML(r)), resultado: () => estResultadoHTML(r),
    cartoes: () => estCartoesHTML(r), desempenho: estDesempenhoHTML, leituras: estLeiturasHTML, obra: () => estObraHTML(r.id), provas: () => estProvasHTML(r), redacao: () => estRedacaoHTML(r), escrever: () => estEscreverHTML(r),
    correcao: () => estCorrecaoHTML(r), criterios: () => estTopo(`Como a ${r.prova === "enem" ? "banca do Enem" : "Fuvest"} corrige`) + `<div class="est-estreita u-bloco est-leitura">${estTexto(N.PACOTE.redacao.criterios[r.prova])}</div>`,
  };
  el.innerHTML = telas[r.nome]();
  if (subir) document.getElementById("view-estudo").scrollTop = 0;
  if (r.nome === "quiz" && N.andando(est.sessao)) { estRelogio(); est.relogio ??= setInterval(estRelogio, 1000); }
}

// ── ações ───────────────────────────────────────────────────────────────────

/** Pede algo à IA sem travar a tela: o botão diz o que está acontecendo. */
async function estPedir(r, campo, valor, fazer) {
  r[campo] = valor; estDesenhar();
  try { await fazer(); } catch (e) { showToast(e.message, true); }
  r[campo] = false;
  if (estRota() === r) estDesenhar();
}

/** 1 Errei · 2 Difícil · 3 Bom · 4 Fácil; a conta de quando volta é a do celular (fsrs.ts). */
async function estResponderCartao(nota) {
  const r = estRota(), c = r.lista[r.i];
  est.copia = N.copiaComCartao(est.copia, c.id, nota);
  r.certos += nota > 1 ? 1 : 0; r.virado = false; r.i++;
  estDesenhar();
  try { await estRpc("cartoes.responder", { id: c.id, nota }); } catch (e) { showToast(e.message, true); }
}

async function estCorrigirRedacao(form) {
  const r = estRota(), texto = (est.rascunhos[r.id] ?? "").trim(), tema = (r.temaFixo ? r.tema : form.tema.value).trim(), foto = est.foto;
  r.temaDigitado = tema;
  await estPedir(r, "enviando", true, async () => {
    const imagem = foto ? { mime: foto.type || "image/jpeg", base64: await new Promise((ok, falha) => { const fr = new FileReader(); fr.onload = () => ok(String(fr.result).split(",")[1]); fr.onerror = () => falha(new Error("não li a foto")); fr.readAsDataURL(foto); }) } : undefined;
    // A anterior sai daqui antes de corrigir: depois, a nova já está na lista.
    const antes = N.redacaoAnterior(est.copia.redacoes, r.prova), c = await estRpc("estudo.redacao", { prova: r.prova, texto: texto || undefined, tema: tema || undefined, imagem });
    est.foto = null;
    if (estRota() === r) estTrocar({ nome: "correcao", prova: r.prova, tema, c, antes, volta: r });
    void estReler();
  });
}

const EST_ACOES = {
  voltar: estVoltar,
  continuar: () => estIr({ nome: "quiz", sel: null }),
  modelo: (b) => { estRota().modelo = b.dataset.id; estDesenhar(); },
  simular: () => estSimular(),
  pausar: () => { estDefinirSessao(N.pausar(est.sessao)); estDesenhar(true); },
  retomar: () => { estDefinirSessao(N.retomar(est.sessao)); estDesenhar(true); },
  encerrar: async () => { if (await uConfirmar("Encerrar aqui?", "Conta só o que você já fez. Os blocos que faltam ficam de fora.", { sim: "Encerrar", nao: "Voltar" })) void estTerminar(); },
  dez: (b) => estComecar({ tipo: "materia", materia: b.dataset.id }, N.MATERIAS.find((m) => m.id === b.dataset.id).nome),
  treinar: (b) => estComecar({ tipo: "tema", tema: b.dataset.id }, N.temaDe(b.dataset.id).nome),
  "abrir-nota": (b) => { const x = est.copia.redacoes.find((k) => k.em === Number(b.dataset.em)); estIr({ nome: "correcao", prova: x.prova, tema: x.tema ?? "", c: x, antes: N.redacaoAnterior(est.copia.redacoes, x.prova, x.em) }); },
  reescrever: () => estTrocar(estRota().volta),
  reler: (b) => estTrocar({ nome: "tema", id: b.dataset.id }),
  "obra-questoes": (b) => estComecar({ tipo: "leitura", obra: b.dataset.id }, N.PACOTE.obras.find((o) => o.id === b.dataset.id).titulo),
  contas: () => estComecar({ tipo: "matematica", tipos: est.mat.tipos, nivel: Number(est.mat.nivel), quantidade: Number(est.mat.quantas) }, "Matemática"),
  misturar: () => { est.mat.tipos = []; estDesenhar(); },
  seguir: estSeguir, anterior: () => estMover(est.sessao.i - 1), entregar: estEntregar,
  virar: () => { estRota().virado = true; estDesenhar(); },
  nota: (b) => estResponderCartao(Number(b.dataset.n)),
  "mais-cartoes": () => estTrocar({ nome: "cartoes", i: 0, certos: 0, lista: N.cartoesDeHoje(est.copia, Date.now(), 10) }),
  "menu-cartao": (b) => { const r = estRota(), c = r.lista[r.i]; uMenu(b, [{ rotulo: "Apagar este cartão", icone: "trash", perigo: true, fazer: async () => {
    const x = await window.nx.rpc("cartoes.delete", { id: c.id });
    if (x?.cancelado) return;
    if (x?.error) { showToast(typeof x.error === "string" ? x.error : x.error.message, true); return; }
    est.copia = { ...est.copia, cartoes: est.copia.cartoes.filter((k) => k.id !== c.id) }; r.lista.splice(r.i, 1); r.virado = false; estDesenhar();
  } }]); },
  explicar: (b) => estPedir(estRota(), "pedindo", "explicar", async () => { const { texto } = await estRpc("estudo.outraExplicacao", { tema: b.dataset.id }); est.copia = { ...est.copia, outras: { ...est.copia.outras, [b.dataset.id]: texto } }; estRota().aba = "resumo"; }),
  novas: (b) => { const r = estRota(); return estPedir(r, "pedindo", "questoes", async () => {
    const s = await estRpc("estudo.questoes", { tipo: "tema", tema: b.dataset.id, prova: est.prova, gerar: true });
    const novas = s.questoes.map((q) => ({ id: q.id, tema: q.tema, e: q.enunciado, a: q.alternativas, c: q.certa, x: q.explicacao }));
    est.extras = [...est.extras, ...novas].slice(-200); estGuardar("extras", est.extras);
    if (estRota() === r) await estAbrirSessao("tema", N.temaDe(b.dataset.id).nome, novas); else showToast("As questões novas estão prontas no tema.");
  }); },
  duvida: (b) => { const t = N.temaDe(b.dataset.id); estPedirAEly(`Quero tirar dúvidas de ${t.nome} (${t.nomeMateria}) para o vestibular. Me pergunta o que não entendi.`); },
  lida: async (b) => { const id = b.dataset.id, lida = !est.copia.lidas.includes(id); est.copia = { ...est.copia, lidas: lida ? [...est.copia.lidas, id] : est.copia.lidas.filter((x) => x !== id) }; estDesenhar(); try { await estRpc("estudo.marcarLeitura", { id, lida }); } catch (e) { showToast(e.message, true); } },
  datas: () => estPedir(estRota(), "buscando", true, async () => { await estRpc("estudo.datas"); await estReler(); showToast("Datas conferidas."); }),
  escrever: (b) => { est.foto = null; estIr({ nome: "escrever", id: b.dataset.id, prova: b.dataset.prova, tema: b.dataset.tema, temaFixo: !!b.dataset.tema, proposta: b.dataset.proposta }); },
  criterios: (b) => estIr({ nome: "criterios", prova: b.dataset.prova }),
};

(() => {
  const v = document.getElementById("view-estudo");
  v.addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b || b.disabled) return;
    const d = b.dataset;
    if (d.est) { void EST_ACOES[d.est]?.(b); return; }
    if (d.estIr) { estIr(d.estIr === "cartoes" ? { nome: "cartoes", i: 0, certos: 0 } : { nome: d.estIr }); return; }
    if (d.estTrocar) { estTrocar({ nome: d.estTrocar }); return; }
    if (d.estTema) { estIr({ nome: "tema", id: d.estTema }); return; }
    if (d.estMateria) { estIr({ nome: "materia", id: d.estMateria }); return; }
    if (d.estObra) { estIr({ nome: "obra", id: d.estObra }); return; }
    if (d.estComecar) { estComecar(...EST_COMECOS[d.estComecar]); return; }
    if (d.estAlt) { estEscolher(Number(d.estAlt)); return; }
    if (d.estQ) { estMover(Number(d.estQ)); return; }
    if (d.estAbrir) { window.nx.abrirLink(d.estAbrir); return; }
    if (d.estTipo) { const t = est.mat.tipos; est.mat.tipos = t.includes(d.estTipo) ? t.filter((x) => x !== d.estTipo) : [...t, d.estTipo]; estDesenhar(); return; }
    if (d.seg) {
      if (d.seg === "prova") { est.prova = d.v; estGuardar("prova", d.v); } else if (d.seg === "aba") estRota().aba = d.v; else if (d.seg === "provared") estRota().prova = d.v; else est.mat[d.seg] = d.v;
      estDesenhar();
    }
  });
  v.addEventListener("input", (e) => {
    const r = estRota();
    if (r.nome !== "escrever") return;
    if (e.target.name === "texto") { const t = e.target.value; if (t) est.rascunhos[r.id] = t; else delete est.rascunhos[r.id]; estGuardar("rascunhos", est.rascunhos); }
    if (e.target.name === "tema") r.temaDigitado = e.target.value;
    if (e.target.name === "foto") { est.foto = e.target.files?.[0] ?? null; if (est.foto && est.foto.size > 9_000_000) { est.foto = null; e.target.value = ""; showToast("A foto passa de 9 MB. Use uma menor.", true); } }
    const n = estPalavras(est.rascunhos[r.id] ?? "");
    v.querySelector("[data-est-ajuda]").textContent = estAjuda(n);
    v.querySelector("[data-est-corrigir]").disabled = !!r.enviando || (n < 50 && !est.foto);
  });
  v.addEventListener("submit", (e) => { if (e.target.matches("[data-est-form]")) { e.preventDefault(); void estCorrigirRedacao(e.target); } });
  document.addEventListener("keydown", (e) => {
    if (layoutEl.getAttribute("data-view") !== "estudo" || !N || e.ctrlKey || e.altKey || e.metaKey || document.querySelector(".u-veu, .u-menu")) return;
    const r = estRota(), noCampo = e.target.matches?.("input, textarea, select");
    if (gavetaAtual || (noCampo && !v.contains(e.target))) return;
    if (e.key === "Escape" && est.pilha.length > 1) { e.preventDefault(); void estVoltar(); return; }
    if (noCampo) return;
    // Enter num botão que não é alternativa é dele (Anterior, Sair...).
    const outroBotao = e.key === "Enter" && e.target.closest?.("button, a") && !e.target.matches(".est-alt");
    if (r.nome === "quiz" && N.parado(est.sessao)) {
      if (e.key === "Enter" && !outroBotao) { e.preventDefault(); EST_ACOES.retomar(); }
    } else if (r.nome === "quiz") {
      const j = "abcde".indexOf(e.key.toLowerCase()), n = Number(e.key);
      if (e.key.length === 1 && j >= 0) { e.preventDefault(); estEscolher(j); } else if (n >= 1 && n <= 5) { e.preventDefault(); estEscolher(n - 1); } else if (e.key === "Enter" && !outroBotao) { e.preventDefault(); estSeguir(); } else if (est.sessao.fimEm && (e.key === "ArrowLeft" || e.key === "ArrowRight")) { e.preventDefault(); estMover(est.sessao.i + (e.key === "ArrowLeft" ? -1 : 1)); }
    } else if (r.nome === "cartoes" && r.lista?.[r.i]) {
      if (!r.virado && (e.key === "Enter" || e.key === " ") && !outroBotao) { e.preventDefault(); EST_ACOES.virar(); } else if (r.virado && "1234".includes(e.key)) { e.preventDefault(); void estResponderCartao(Number(e.key)); } else if (r.virado && e.key === "Enter" && !outroBotao) { e.preventDefault(); void estResponderCartao(3); }
    }
  }, true);
})();

/** Leva o pedido ao Chat, como se ele tivesse digitado. */
function estPedirAEly(texto) {
  switchView("chat"); switchChatMode("ai");
  const campo = document.getElementById("cmd-input");
  if (campo) { campo.value = texto; campo.dispatchEvent(new Event("input", { bubbles: true })); campo.focus(); }
}
