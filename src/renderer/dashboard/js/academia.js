// dashboard/js/academia.js — a Academia em tela cheia (21/12), igual à do celular e feita para o PC:
// exercícios à esquerda, séries à direita, tudo pelo teclado (Enter marca, ↑↓ ajusta, Tab anda).
//
// As regras são as do celular (js/gerado/treino.js, NxTreino). O treino em andamento é um só para os
// dois aparelhos: cada mudança sobe para o serviço (academia.andamento) e a cada 4 s ele é relido.
// Scripts clássicos: escopo global com os outros arquivos.

const T = NxTreino;
const acad = {
  copia: null, ativo: null, encerrou: null,
  tela: { t: "inicio" },     // inicio | treino | resumo | historico | editar | ficha | editarFicha
  ex: 0,                     // o exercício aberto à direita
  serie: null,               // a última série com o peso em foco (a conta das anilhas vai nela)
  relogio: null, salvar: null, esqueceuVisto: false, imagens: {},
};
const acadEl = () => document.getElementById("acad-corpo");
const acadVisivel = () => layoutEl.getAttribute("data-view") === "academia";
const acadKg = (n) => `${T.mostrarNumero(n)} kg`;
const acadVol = (n) => `${Math.round(n).toLocaleString("pt-BR")} kg`;
const acadHora = (ms) => new Date(ms).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
const acadData = (ms) => new Date(ms).toLocaleDateString("pt-BR", { weekday: "short", day: "2-digit", month: "2-digit" }).replace(".", "");
const acadMin = (h) => Math.max(1, Math.round((h.fim - h.inicio) / 60000));
const acadSeries = (n) => `${n} ${n === 1 ? "série" : "séries"}`;
const acadSerieTxt = (s) => (s ? `${s.kg !== undefined && s.kg !== null ? `${T.mostrarNumero(s.kg)} × ` : ""}${s.reps}` : "–");
const ACAD_LETRA = { aquecimento: "A", normal: "", falha: "F", drop: "D" };
const ACAD_TIPO = { normal: "Normal", aquecimento: "Aquecimento", falha: "Até a falha", drop: "Drop set" };

function acadDias(ms) {
  const d = Math.floor((new Date().setHours(0, 0, 0, 0) - new Date(ms).setHours(0, 0, 0, 0)) / 86400_000);
  return d <= 0 ? "Hoje" : d === 1 ? "Ontem" : `Há ${d} dias`;
}

async function acadRpc(metodo, params) {
  const r = await window.nx.rpc(metodo, params);
  if (r?.error) throw new Error(typeof r.error === "string" ? r.error : r.error.message || "falhou");
  return r?.result;
}

/** O treino que a tabela mostra: o em andamento ou o que está sendo editado. */
const acadAtual = () => (acad.tela.t === "editar" ? acad.tela.a : acad.ativo);

/** Troca o treino da tabela. Em andamento, sobe a versão e manda para o serviço. */
function acadMudar(f, { desenhar = true, ja = false } = {}) {
  const a = acadAtual();
  const novo = a && f(a);
  if (!novo) return;
  if (acad.tela.t === "editar") acad.tela.a = novo;
  else { acad.ativo = T.subirVersao(novo, "p"); acadMandar(ja); }
  if (desenhar) acadDesenhar();
}

function acadMandar(ja = false) {
  clearTimeout(acad.salvar);
  acad.salvar = setTimeout(() => { acad.salvar = null; void acadAcertar(); }, ja ? 0 : 400);
}

/** Conta ao serviço o treino daqui e pega o de lá (o celular ou a voz podem ter mexido). */
async function acadAcertar() {
  const mandado = acad.ativo, encerrou = acad.encerrou;
  let r;
  try { r = await acadRpc("academia.andamento", { de: "pc", ...(mandado ? { treino: mandado } : {}), ...(encerrou ? { encerrou } : {}) }); } catch { return; }
  if (!r) return;
  if (acad.encerrou === encerrou) acad.encerrou = null;
  if (acad.ativo !== mandado) return;
  const pc = r.andamento, aqui = acad.ativo;
  if (aqui && pc && pc.id === aqui.id && (pc.rev ?? 0) <= (aqui.rev ?? 0)) return;
  if (!aqui && !pc) return;
  acad.ativo = pc ?? null;
  if (!pc && (acad.tela.t === "treino" || acad.tela.t === "resumo")) { acad.tela = { t: "inicio" }; void acadReler(); }
  acad.ex = Math.min(acad.ex, Math.max(0, (acad.ativo?.exercicios.length ?? 1) - 1));
  if (!["editar", "ficha", "editarFicha", "resumo"].includes(acad.tela.t)) acadDesenhar();
}

async function acadReler() {
  try { acad.copia = await acadRpc("academia.copia"); } catch (e) { showToast(e.message, true); }
  if (acad.tela.t === "inicio") acadDesenhar();
}

/** Chamado pelo Hoje, pela paleta e pelo "me leva lá". */
function abrirAcademia() { switchView("academia"); }

async function carregarAcademia() {
  acad.esqueceuVisto = false;
  clearInterval(acad.relogio);
  let volta = 0;
  acad.relogio = setInterval(() => {
    if (!acadVisivel()) { clearInterval(acad.relogio); acad.relogio = null; return; }
    acadTique();
    if (++volta % 4 === 0 && !acad.salvar) void acadAcertar();
  }, 1000);
  if (acad.copia) acadDesenhar();
  await Promise.all([acadReler(), acadAcertar()]);
  if (acad.ativo && acad.tela.t === "inicio") acad.tela = { t: "treino" };
  acadDesenhar();
  void acadEsquecido();
}

// ── relógio e descanso ──────────────────────────────────────────────────────

function acadTique() {
  const a = acad.ativo;
  if (!a) return;
  const agora = Date.now();
  document.querySelectorAll("[data-acad-tempo]").forEach((el) => { el.textContent = T.relogio(agora - a.inicio); });
  const barra = document.getElementById("acad-descanso");
  if (!barra) return;
  const resta = a.descansoAte ? a.descansoAte - agora : 0;
  barra.hidden = resta <= 0 || acad.tela.t !== "treino";
  if (resta <= 0) return;
  barra.querySelector("[data-resta]").textContent = T.relogio(resta + 999);
  barra.querySelector(".u-trilho i").style.width = `${Math.min(100, (resta / Math.max(1, a.descansoTotal * 1000)) * 100)}%`;
}

async function acadEsquecido() {
  const e = acad.ativo && !acad.esqueceuVisto ? T.esquecido(acad.ativo, Date.now()) : undefined;
  if (!e || !acadVisivel()) return;
  acad.esqueceuVisto = true;
  const sim = await uConfirmar(e.fim ? `Terminar às ${acadHora(e.fim)}?` : "Treino esquecido aberto",
    e.fim ? `A última série foi às ${acadHora(e.fim)}. A duração vai até ela e só as séries marcadas contam.` : "Nenhuma série marcada há mais de 3 horas.",
    { sim: e.fim ? "Terminar" : "Descartar", nao: "Continuar o treino", perigo: !e.fim });
  if (!sim) return;
  if (e.fim) acadIr({ t: "resumo", fim: e.fim }); else acadDescartar();
}

// ── navegação ───────────────────────────────────────────────────────────────

function acadIr(tela) {
  acad.tela = tela;
  if (tela.t === "resumo") { tela.inicio = acad.ativo.inicio; tela.min = Math.max(1, Math.round((tela.fim - acad.ativo.inicio) / 60000)); tela.ficha = false; }
  acadDesenhar();
  document.getElementById("view-academia").scrollTop = 0;
}

function acadVoltar() {
  const t = acad.tela.t;
  if (t === "inicio" || t === "treino") { switchView("hoje"); return; }
  if (t === "resumo") { acadIr({ t: "treino" }); return; }
  if (t === "editarFicha") { void acadFichaSair(); return; }
  acad.ex = 0;
  acadIr({ t: "inicio" });
}

function acadComecar(treino) {
  if (acad.ativo) { showToast("Já há um treino aberto."); acadIr({ t: "treino" }); return; }
  acad.ativo = T.subirVersao(T.montarAtivo(treino, acad.copia, Date.now()), "p");
  acad.ex = 0;
  acadMandar(true);
  acadIr({ t: "treino" });
  acadFocarProxima();
}

function acadDescartar() {
  acad.encerrou = acad.ativo?.id ?? null;
  acad.ativo = null;
  acadMandar(true);
  acadIr({ t: "inicio" });
  showToast("Treino descartado.");
}

async function acadTerminar(botao) {
  const a = acad.ativo;
  if (!T.marcadas(a)) {
    if (await uConfirmar("Nenhuma série marcada", "Sem série marcada não há o que salvar.", { sim: "Descartar o treino", nao: "Continuar", perigo: true })) acadDescartar();
    return;
  }
  const resto = T.naoMarcadas(a);
  if (!resto) { acadIr({ t: "resumo", fim: Date.now() }); return; }
  uMenu(botao, [
    { rotulo: "Marcar todas", icone: "check", detalhe: "As vazias usam o valor anterior", fazer: () => { acadMudar((x) => T.marcarTodas(x, acad.copia), { desenhar: false }); acadIr({ t: "resumo", fim: Date.now() }); } },
    { rotulo: "Deixar de fora as não marcadas", icone: "minus", fazer: () => acadIr({ t: "resumo", fim: Date.now() }) },
  ], `${acadSeries(resto)} sem marcar`);
}

async function acadSalvar() {
  const t = acad.tela, a = acad.ativo;
  const treino = T.paraEnviar(a, t.inicio, t.inicio + t.min * 60000);
  const ficha = t.ficha && acad.copia ? T.fichaComMudancas(acad.copia.treinos, a) : null;
  try {
    const r = await acadRpc("academia.salvarTreino", { treino, versao: T.versaoDe(a) });
    acad.copia = r.copia; acad.ativo = null; acad.ex = 0;
    if (ficha) { await acadRpc("academia.salvarFicha", { treinos: ficha.map((f) => ({ id: f.id, nome: f.nome, exercicios: f.exercicios })), base: acad.copia.treinos }); acad.copia = await acadRpc("academia.copia"); }
    acadIr({ t: "inicio" });
    const n = r.resumo.recordes.length;
    showToast(`Treino salvo${n ? ` · ${n} recorde${n === 1 ? "" : "s"}` : ""}`);
    if (n) estourar(document.querySelector("#view-academia .u-t1"));
  } catch (e) { showToast(`Não salvei: ${e.message}`, true); }
}

async function acadSalvarEdicao(botao) {
  const salvar = async (x) => {
    const t = T.paraEnviar(x, x.inicio, x.inicio + acad.tela.min * 60000);
    if (!t.exercicios.length) { showToast("Marque pelo menos uma série.", true); return; }
    try { acad.copia = (await acadRpc("academia.salvarTreino", { treino: t })).copia; acad.ex = 0; acadIr({ t: "inicio" }); showToast("Treino atualizado."); } catch (e) { showToast(e.message, true); }
  };
  const a = acad.tela.a, n = T.naoMarcadas(a);
  if (!n) { await salvar(a); return; }
  uMenu(botao, [
    { rotulo: "Marcar todas", icone: "check", fazer: () => salvar(T.marcarTodas(a, null)) },
    { rotulo: "Deixar de fora as não marcadas", icone: "minus", fazer: () => salvar(a) },
  ], `${acadSeries(n)} sem marcar`);
}

// ── imagens ─────────────────────────────────────────────────────────────────

const acadGuia = (nome) => T.guiaDe(acad.copia, nome);
/** 22/12: a parte do corpo com o músculo aceso (img/corpo); sem parte reconhecida, o ícone da Academia. */
const acadParte = (parte) => parte ? `<span class="acad-fig corpo"><img src="dashboard/img/corpo/${parte}.webp" alt=""></span>` : `<span class="acad-fig">${ico("activity")}</span>`;
const acadParteDoTreino = (t) => acadParte(T.parteDoTreino(t, acad.copia));
/** A imagem do exercício ou, sem ela, a parte do corpo que ele trabalha. */
function acadFig(nome, g = acadGuia(nome)) {
  const parte = T.parteDoExercicio(nome, g?.primarios[0]);
  if (!g) return acadParte(parte);
  const img = acad.imagens[g.id];
  if (img === undefined) void acadBuscarImagem(g.id);
  return img ? `<span class="acad-fig foto"><img src="${img}" alt=""></span>` : acadParte(parte).replace("<span ", `<span data-fig="${escHtml(g.id)}" `);
}
async function acadBuscarImagem(id) {
  acad.imagens[id] = null;
  const r = await acadRpc("academia.imagem", { id }).catch(() => null);
  if (!r) return;
  acad.imagens[id] = `data:${r.mime};base64,${r.base64}`;
  document.querySelectorAll(`[data-fig="${CSS.escape(id)}"]`).forEach((el) => { el.classList.remove("corpo"); el.classList.add("foto"); el.innerHTML = `<img src="${acad.imagens[id]}" alt="">`; });
}

// ── desenho ─────────────────────────────────────────────────────────────────

const acadTopo = (titulo, dica, direita = "", meio = "") => uTopo({ titulo, voltar: `data-ac="voltar"`, dica, direita, meio });

/** 26/12: o mês: o volume, contra o mês passado até o mesmo dia, e os recordes. */
function acadHtmlMes(r) {
  const frase = T.fraseDoMes(r);
  return `<section class="acad-mes" style="--area:var(--area-academia)"><div class="u-fila">${uDesenho("taca", 60)}<div class="u-cresce"><span>${escHtml(r.mes)} · ${r.treinos} ${r.treinos === 1 ? "treino" : "treinos"}</span><b class="u-num">${acadVol(r.volume)}</b>${frase ? `<span>${escHtml(frase)}</span>` : ""}</div></div>
    ${r.recordes.slice(0, 3).map((x) => `<div class="u-fila acad-mes-rec">${ico("award", "ico-sm")}<span class="u-cresce">${escHtml(x.exercicio)}</span><span class="u-num">${T.mostrarNumero(x.antes)} → ${acadKg(x.kg)}</span></div>`).join("")}
    ${r.recordes.length > 3 ? `<span>e mais ${r.recordes.length - 3} ${r.recordes.length === 4 ? "recorde" : "recordes"}</span>` : ""}</section>`;
}
/** 26/12: a semana leve: a linha dela ou a sugestão, com o porquê. */
function acadHtmlLeve(c) {
  const linha = T.fraseDaSemanaLeve(c.preferencias, Date.now()), sugere = linha ? null : T.sugerirSemanaLeve(c, Date.now());
  if (linha) return `<div class="u-bloco u-fila"><span class="u-cresce">${escHtml(linha)}</span>${T.daParaDesfazerLeve(c) ? `<button class="u-btn p fantasma" data-ac="leve-desfazer">Desfazer</button>` : ""}</div>`;
  return sugere ? `<div class="u-bloco u-pilha"><span>${escHtml(sugere)}</span><div class="u-fila"><button class="u-btn acao g u-cresce" data-ac="leve-sim">Fazer semana leve</button><button class="u-btn g fantasma" data-ac="leve-nao">Agora não</button></div></div>` : "";
}

function acadHtmlInicio() {
  const c = acad.copia, a = acad.ativo;
  const menu = `<button class="u-ico" data-ac="menu-topo" aria-label="Opções da Academia" title="Opções">${ico("menu")}</button>`;
  if (!c) return acadTopo("Academia", "Voltar ao Hoje") + `<div class="u-vazio">${uDesenho("haltere", 76)}Não consegui abrir a academia.<button class="u-btn acao" data-ac="abrir-de-novo">Tentar de novo</button></div>`;
  if (!c.treinos.length) return acadTopo("Academia", "Voltar ao Hoje", menu) + `<div class="u-vazio">${uDesenho("prancheta", 76)}Ainda não há ficha. Mande a foto ou o texto dela.<button class="u-btn acao" data-ac="ficha">Mandar a ficha</button></div>`;
  const vez = c.treinos.find((t) => t.id === c.vez) ?? c.treinos[0];
  const mes = T.resumoDoMes(c, Date.now()), outros = c.treinos.filter((t) => t.id !== vez.id), semana = T.seriesDaSemana(c, Date.now());
  const melhor = (nome) => {
    const s = T.anteriorDoExercicio(c, nome).filter((x) => x.tipo !== "aquecimento").reduce((m, x) => (!m || (x.kg ?? 0) > (m.kg ?? 0) ? x : m), null);
    return s ? `<span class="val">${escHtml(`${s.kg !== undefined ? `${T.mostrarNumero(s.kg)} kg × ` : ""}${s.reps}`)}</span>` : "";
  };
  const principal = `<section class="u-bloco acad-vez">
      <div class="u-fila"><span class="acad-grande">${acadParteDoTreino(vez)}</span><div class="u-cresce"><span class="u-selo">Hoje</span><h3 class="u-t2" style="margin-top:8px">${escHtml(vez.nome)}</h3></div>
        <button class="u-btn g" data-ac="ficha-editar" data-id="${escHtml(vez.id)}">Editar</button><button class="u-btn acao g" data-ac="${a ? "continuar" : "comecar"}" data-id="${escHtml(vez.id)}">${ico("play", "ico-sm")}${a ? "Continuar o treino" : "Começar"}</button></div>
      <div class="acad-previa">${vez.exercicios.map((e) => `<button class="u-linha" data-ac="guia" data-nome="${escHtml(e.nome)}">${acadFig(e.nome)}<span class="u-cresce"><b>${escHtml(e.nome)}</b><small class="u-num">${escHtml(T.resumoDoExercicio(e))}</small></span>${melhor(e.nome)}</button>`).join("")}</div>
    </section>`;
  return acadTopo("Academia", "Voltar ao Hoje", menu) + `
    <div class="acad-duas">
      <div class="u-pilha g">
        ${a ? `<button class="u-cartao destaque" data-ac="continuar" style="--area:var(--area-academia)">${acadParteDoTreino(a)}<span class="u-cresce"><b>${escHtml(a.nome)}</b><small>Em andamento · <span class="u-num" data-acad-tempo>${T.relogio(Date.now() - a.inicio)}</span></small></span><span class="seta">${ico("chevron-right", "ico-sm")}</span></button>` : ""}
        ${principal}
        ${outros.length ? `<section class="u-pilha"><h3 class="u-sec">Outros treinos</h3><div class="u-grupo">${outros.map((t) => `<button class="u-linha" data-ac="previa" data-id="${escHtml(t.id)}">${acadParteDoTreino(t)}<span class="u-cresce"><b>${escHtml(t.nome)}</b><small>${escHtml(t.exercicios.map((e) => e.nome).join(" · "))}</small></span><span class="seta">${ico("chevron-right", "ico-sm")}</span></button>`).join("")}</div></section>` : ""}
      </div>
      <aside class="u-pilha g">
        ${acadHtmlLeve(c)}
        ${mes ? acadHtmlMes(mes) : `<div class="u-bloco u-dados">${uDado(String(c.treinosNoMes), c.treinosNoMes === 1 ? "treino este mês" : "treinos este mês", true)}${uDado(c.historico[0] ? acadDias(c.historico[0].inicio) : "–", "último treino", true)}</div>`}
        ${semana.length ? `<section class="u-pilha"><h3 class="u-sec">Séries na semana</h3><div class="u-bloco"><h4 class="u-t2" style="margin-bottom:12px">${escHtml(T.fraseDoQueFalta(semana))}</h4>${acadMusculos(semana)}</div></section>` : ""}
        ${c.historico.length ? `<section class="u-pilha"><h3 class="u-sec">Histórico</h3><div class="u-grupo">${c.historico.slice(0, 12).map((h) => uLinha({ figura: acadParteDoTreino(h), titulo: h.nome, detalhe: `${acadData(h.inicio)} · ${acadMin(h)} min · ${acadSeries(h.series)}`, valor: h.volume ? acadVol(h.volume) : "", atrs: `data-ac="historico" data-id="${escHtml(h.id)}"` })).join("")}</div></section>` : ""}
      </aside>
    </div>`;
}

/** A coluna da esquerda: cada exercício com quantas séries já foram. */
function acadHtmlLista(a) {
  return `<nav class="acad-lista u-bloco" aria-label="Exercícios">${a.exercicios.map((e, i) => {
    const feitas = e.series.filter((s) => s.feita).length, n = e.series.length, pronto = n > 0 && feitas === n;
    return `<button class="acad-item${i === acad.ex ? " aberto" : ""}${pronto ? " pronto" : ""}" data-ac="abrir-ex" data-i="${i}" aria-current="${i === acad.ex}">${acadFig(e.nome)}<span class="u-cresce"><b>${escHtml(e.nome)}</b><small class="u-num">${pronto ? "Feito" : `${feitas} de ${n}`}</small></span>${pronto ? `<span class="acad-ok">${ico("check", "ico-sm")}</span>` : ""}</button>`;
  }).join("")}
    <button class="u-btn fantasma largo" data-ac="add-ex">${ico("plus", "ico-sm")}Exercício</button></nav>`;
}

/** A tabela do exercício aberto: SÉRIE · ANTERIOR · KG · REPS · ✓. */
function acadHtmlTabela(a, modo) {
  const e = a.exercicios[acad.ex];
  if (!e) return `<div class="u-vazio">${uDesenho("haltere", 76)}Nenhum exercício. Adicione um ao lado.</div>`;
  const g = acadGuia(e.nome), info = acad.copia?.exercicios[e.nome], ativo = modo === "ativo";
  const mudou = ativo ? T.compararComAntes(T.feitasDoExercicio(e), T.anteriorDoExercicio(acad.copia, e.nome)) : null, par = a.exercicios[T.parDe(a, acad.ex)];
  let n = 0;
  const linhas = e.series.map((s, i) => {
    if (s.tipo !== "aquecimento") n++;
    const ant = T.anteriorDe(acad.copia, e.nome, i), vale = ativo ? T.valorDaVez(a, acad.copia, acad.ex, i) : ant;
    const campo = (qual, passo) => `<input class="acad-campo u-num" data-campo="${qual}" data-i="${i}" data-foco="${acad.ex}-${i}-${qual}" inputmode="decimal" maxlength="${qual === "kg" ? 6 : 3}" autocomplete="off" value="${s[qual] === null ? "" : T.mostrarNumero(s[qual])}" placeholder="${vale?.[qual] !== undefined ? T.mostrarNumero(vale[qual]) : "–"}" aria-label="${qual === "kg" ? "Carga em kg" : "Repetições"}, série ${i + 1}">`;
    return `<div class="acad-linha${s.feita ? " feita" : ""}" role="row">
      <button class="acad-tipo t-${s.tipo}" data-ac="tipo" data-i="${i}" title="${ACAD_TIPO[s.tipo]}: trocar tipo ou apagar" aria-label="Série ${i + 1}, ${ACAD_TIPO[s.tipo]}. Opções">${ACAD_LETRA[s.tipo] || n}</button>
      <button class="acad-ant u-num" data-ac="copiar" data-i="${i}" ${ant ? 'title="Copiar o anterior"' : "disabled"}>${escHtml(acadSerieTxt(ant))}</button>
      ${campo("kg")}${campo("reps")}
      <button class="acad-check" data-ac="marcar" data-i="${i}" role="checkbox" aria-checked="${s.feita}" aria-label="Série ${i + 1} feita">${ico("check")}</button>
    </div>`;
  }).join("");
  return `<section class="u-bloco acad-painel">
    <div class="acad-cabeca">
      <button class="acad-figg" data-ac="guia" data-nome="${escHtml(e.nome)}" aria-label="Como fazer ${escHtml(e.nome)}" ${g ? 'title="Como fazer"' : "disabled"}>${acadFig(e.nome)}</button>
      <div class="u-cresce"><h3 class="u-t2">${escHtml(e.nome)}</h3>
        <div class="acad-infos">
          ${modo === "ativo" ? `<button class="acad-info" data-ac="descanso-ex" title="Mudar o descanso">${ico("clock", "ico-sm")}Descanso ${T.relogio(e.descansoS * 1000)}</button>` : ""}
          ${T.usaAnilhas(e.nome) ? `<button class="acad-info" data-ac="anilhas" title="Quais anilhas pôr de cada lado">${ico("layers", "ico-sm")}Anilhas</button>` : ""}
          ${info?.recorde ? `<span>Recorde ${acadKg(info.recorde)}</span>` : ""}
          ${par ? `<span class="acad-par">${ico("link", "ico-sm")}Em dupla com ${escHtml(par.nome)}</span>` : ""}
          ${mudou ? `<span class="${mudou.sinal > 0 ? "sobe" : ""}">${ico(mudou.sinal > 0 ? "arrow-up" : mudou.sinal < 0 ? "arrow-down" : "check", "ico-sm")}${escHtml(mudou.texto)}</span>` : ""}
          ${info?.sugestao && !mudou && ativo && !T.naSemanaLeve(acad.copia?.preferencias, a.inicio) ? `<span class="sobe">${ico("arrow-up", "ico-sm")}Tente ${acadKg(info.sugestao)}</span>` : ""}
        </div></div>
      <button class="u-ico" data-ac="menu-ex" aria-label="Opções de ${escHtml(e.nome)}">${ico("menu")}</button>
    </div>
    ${e.nota ? `<button class="acad-nota" data-ac="nota">${escHtml(e.nota)}</button>` : ""}
    <div class="acad-tabela" role="table" aria-label="Séries de ${escHtml(e.nome)}">
      <div class="acad-linha cab" role="row"><span>Série</span><span>Anterior</span><span>Kg</span><span>Reps</span><span>Feita</span></div>
      ${linhas}
    </div>
    <button class="u-btn fantasma largo" data-ac="add-serie">${ico("plus", "ico-sm")}Série</button>
  </section>`;
}

const ACAD_DESCANSO = `<div id="acad-descanso" class="u-bloco" hidden><div class="u-fila"><span class="u-leg u-cresce">Descanso</span><b class="u-num" data-resta></b></div><div class="u-trilho" style="--area:var(--area-academia)"><i></i></div><div class="u-fila"><button class="u-btn p" data-ac="descanso" data-d="-15">−15 s</button><button class="u-btn p" data-ac="descanso" data-d="15">+15 s</button><button class="u-btn p fantasma" data-ac="descanso" data-d="pular">Pular</button></div></div>`;

const acadHtmlTreino = (a, modo) => `<div class="acad-treino"><div class="acad-lado">${acadHtmlLista(a)}${modo === "ativo" ? ACAD_DESCANSO : ""}</div><div class="u-pilha">${acadHtmlTabela(a, modo)}
  <p class="u-teclas"><span><kbd>Enter</kbd> marca e vai para a próxima</span><span><kbd>↑</kbd><kbd>↓</kbd> ajusta</span><span><kbd>Tab</kbd> anda</span></p></div></div>`;

function acadHtmlAtivo() {
  const a = acad.ativo, { series, volume } = T.totais(a);
  return acadTopo(a.nome, "Voltar ao Hoje (o treino continua)", `<button class="u-ico" data-ac="menu-treino" aria-label="Opções do treino">${ico("menu")}</button><button class="u-btn acao" data-ac="terminar">Terminar</button>`,
    `<div class="acad-placar"><div class="u-dado"><b data-acad-tempo>${T.relogio(Date.now() - a.inicio)}</b><span>duração</span></div>${uDado(acadVol(volume), "volume")}${uDado(String(series), series === 1 ? "série" : "séries")}</div>`)
    + acadHtmlTreino(a, "ativo");
}

const acadHtmlHoras = (inicio, min) => `<div class="acad-horas"><label class="u-campo">Começou às<input type="time" data-hora value="${acadHora(inicio)}"></label><label class="u-campo">Duração em minutos<input type="number" data-min min="1" max="600" value="${min}"></label></div>`;

function acadHtmlResumo() {
  const a = acad.ativo, t = acad.tela, { series, volume } = T.totais(a), { melhores, recordes } = T.resumoLocal(a, acad.copia);
  const mudou = T.mudouAFicha(a, acad.copia?.treinos.find((x) => x.id === a.treinoId));
  return acadTopo("Resumo", "Voltar ao treino") + `<div class="acad-estreita u-pilha g">
    <div class="u-bloco u-pilha"><h3 class="u-t2">${escHtml(a.nome)}</h3>
      <div class="u-dados quatro">${uDado(acadVol(volume), "volume", true)}${uDado(`${t.min} min`, "duração", true)}${uDado(String(series), series === 1 ? "série" : "séries", true)}${uDado(String(recordes.length), recordes.length === 1 ? "recorde" : "recordes", true)}</div>
      ${acadHtmlHoras(t.inicio, t.min)}</div>
    ${melhores.length ? `<section class="u-pilha"><h3 class="u-sec">Melhor série</h3><div class="u-grupo">${melhores.map((m) => uLinha({ titulo: m.exercicio, detalhe: T.compararComAntes(a.exercicios.filter((e) => e.nome === m.exercicio).flatMap(T.feitasDoExercicio), T.anteriorDoExercicio(acad.copia, m.exercicio))?.texto, valor: `${m.kg !== null ? `${T.mostrarNumero(m.kg)} kg × ` : ""}${m.reps}`, extra: recordes.some((r) => r.exercicio === m.exercicio) ? `<span class="u-selo">Recorde</span>` : "" })).join("")}</div></section>` : ""}
    ${mudou ? `<label class="u-grupo"><span class="u-linha"><span class="u-cresce"><b>Atualizar a ficha</b><small>Com os exercícios e séries de hoje</small></span><input type="checkbox" class="u-liga" data-ficha ${t.ficha ? "checked" : ""}></span></label>` : ""}
    <button class="u-btn acao g largo" data-ac="salvar">Salvar treino</button></div>`;
}

function acadHtmlHistorico() {
  const h = acad.tela.h;
  return acadTopo(h.nome, "Voltar", `<button class="u-btn" data-ac="editar-hist">${ico("edit", "ico-sm")}Editar</button><button class="u-ico" data-ac="menu-hist" aria-label="Opções">${ico("menu")}</button>`) + `<div class="acad-estreita u-pilha g">
    <div class="u-bloco u-pilha"><span class="u-leg">${acadData(h.inicio)} · ${acadHora(h.inicio)}–${acadHora(h.fim)}</span><div class="u-dados quatro">${uDado(acadVol(h.volume), "volume", true)}${uDado(`${acadMin(h)} min`, "duração", true)}${uDado(String(h.series), h.series === 1 ? "série" : "séries", true)}</div></div>
    <div class="acad-hist">${h.exercicios.map((e) => { let n = 0; const mudou = T.compararComAntes(e.series, T.antesNoHistorico(acad.copia, h.inicio, e.nome)); return `<div class="u-bloco"><div class="u-fila">${acadFig(e.nome)}<b class="u-cresce">${escHtml(e.nome)}</b></div>${e.nota ? `<p class="u-leg">${escHtml(e.nota)}</p>` : ""}${mudou ? `<p class="u-leg">${escHtml(mudou.texto)}</p>` : ""}
      <ol>${e.series.map((s) => { if (s.tipo !== "aquecimento") n++; return `<li><span class="t-${s.tipo ?? "normal"}">${ACAD_LETRA[s.tipo ?? "normal"] || n}</span><span class="u-num">${escHtml(`${s.kg !== undefined ? `${T.mostrarNumero(s.kg)} kg × ` : ""}${s.reps}`)}</span></li>`; }).join("")}</ol></div>`; }).join("")}</div></div>`;
}

function acadHtmlFicha() {
  const f = acad.tela;
  const corpo = f.treinos
    ? `<p class="u-leg" style="margin:0">Confira o que li. Salvar troca a ficha atual; o histórico continua.</p>
       ${f.treinos.map((t) => `<div class="u-bloco"><h3 class="u-t2">${escHtml(t.nome)}</h3><ul class="acad-lida">${t.exercicios.map((x) => `<li><span>${escHtml(x.nome)}</span><span class="u-num">${escHtml(`${x.series} × ${x.reps}${x.carga ? ` · ${x.carga}` : ""}`)}</span></li>`).join("")}</ul></div>`).join("")}
       <div class="u-fila"><button class="u-btn acao g u-cresce" data-ac="ficha-salvar">Salvar a ficha</button><button class="u-btn g" data-ac="ficha">Ler outra</button></div>`
    : `<form class="u-bloco u-pilha" data-ficha-form><label class="u-campo">Foto da ficha<input type="file" name="foto" accept="image/png,image/jpeg,image/webp"></label>
       <label class="u-campo">Ou o texto dela<textarea name="texto" rows="8" maxlength="6000" placeholder="Treino A: supino reto 4x10, crucifixo 3x12…">${escHtml(f.texto ?? "")}</textarea></label>
       <button class="u-btn acao g" ${f.lendo ? "disabled" : ""}>${f.lendo ? "Lendo a ficha…" : "Ler a ficha"}</button></form>`;
  return acadTopo("Trocar a ficha", "Voltar") + `<div class="acad-estreita u-pilha">${corpo}</div>`;
}

/** Redesenha sem perder onde ele está digitando. */
function acadDesenhar() {
  const el = acadEl();
  if (!el) return;
  if ((acad.tela.t === "treino" || acad.tela.t === "resumo") && !acad.ativo) acad.tela = { t: "inicio" };
  const foco = document.activeElement?.dataset?.foco, sel = foco ? [document.activeElement.selectionStart, document.activeElement.selectionEnd] : null;
  const t = acad.tela;
  el.innerHTML = t.t === "treino" ? acadHtmlAtivo() : t.t === "resumo" ? acadHtmlResumo() : t.t === "historico" ? acadHtmlHistorico() : t.t === "ficha" ? acadHtmlFicha() : t.t === "editarFicha" ? acadHtmlEditarFicha()
    : t.t === "editar" ? acadTopo("Editar treino", "Cancelar a edição", `<button class="u-btn acao" data-ac="salvar-edicao">Salvar</button>`) + `<div class="u-pilha">${acadHtmlHoras(t.a.inicio, t.min)}${acadHtmlTreino(t.a, "editar")}</div>`
      : acadHtmlInicio();
  acadTique();
  if (foco) { const c = el.querySelector(`[data-foco="${foco}"]`); c?.focus({ preventScroll: true }); if (c && sel) c.setSelectionRange(...sel); }
}

// ── séries pelo teclado ─────────────────────────────────────────────────────

/** Leva o foco à próxima série por fazer (deste exercício ou do próximo que tiver). */
function acadFocarProxima() {
  const a = acadAtual();
  if (!a) return;
  const p = T.proximaSerie(a, acad.ex);
  if (p) {
    if (p.ex !== acad.ex) { acad.ex = p.ex; acadDesenhar(); }
    const c = acadEl().querySelector(`[data-foco="${p.ex}-${p.i}-kg"]`);
    c?.focus(); c?.select();
    return;
  }
  acadEl().querySelector('[data-ac="terminar"], [data-ac="salvar-edicao"]')?.focus();
}

function acadMarcar(i, seguir) {
  const a = acadAtual(), ex = acad.ex, era = a.exercicios[ex].series[i].feita;
  const novo = T.alternarFeita(a, ex, i, acad.tela.t === "editar" ? T.anteriorDe(acad.copia, a.exercicios[ex].nome, i) : T.valorDaVez(a, acad.copia, ex, i), Date.now());
  if (!novo) {
    showToast("Ponha as repetições.", true);
    const c = acadEl().querySelector(`[data-foco="${ex}-${i}-reps"]`); c?.focus(); c?.select();
    return;
  }
  // Editando um treino antigo, marcar não liga descanso nem muda a hora da última série.
  acadMudar(() => (acad.tela.t === "editar" ? { ...novo, descansoAte: null, descansoTotal: 0, ultimaSerieEm: a.ultimaSerieEm } : novo), { ja: true });
  if (!era && seguir) acadFocarProxima();
}

function acadTecla(e) {
  const c = e.target.closest?.(".acad-campo");
  if (!c) return;
  const i = Number(c.dataset.i);
  if (e.key === "Enter") { e.preventDefault(); if (acadAtual().exercicios[acad.ex].series[i].feita) acadFocarProxima(); else acadMarcar(i, true); return; }
  const d = e.key === "ArrowUp" ? 1 : e.key === "ArrowDown" ? -1 : 0;
  if (!d) return;
  e.preventDefault();
  const kg = c.dataset.campo === "kg";
  const v = T.passar(c.value || (c.placeholder === "–" ? "0" : c.placeholder), d * (kg ? 2.5 : 1), kg ? 0 : 1, kg ? 500 : 100);
  c.value = v;
  acadMudar((a) => T.editarSerie(a, acad.ex, i, c.dataset.campo, T.lerNumero(v)), { desenhar: false });
}

// ── cliques ─────────────────────────────────────────────────────────────────

const acadNomeDoExercicio = (titulo, musculo) => acadBiblioteca(titulo, acadAtual().exercicios.map((e) => e.nome), musculo);

function acadMenuDoExercicio(botao) {
  const a = acadAtual(), ex = acad.ex, e = a.exercicios[ex], par = T.parDe(a, ex);
  uMenu(botao, [
    ...(acadGuia(e.nome) ? [{ rotulo: "Como fazer", icone: "info", fazer: () => acadComoFazer(e.nome) }] : []),
    { rotulo: "Trocar exercício", icone: "repeat", fazer: async () => { const n = await acadNomeDoExercicio("Trocar por", T.musculoDe(acad.copia, e.nome)); if (n) acadMudar((x) => T.trocarExercicio(x, ex, n, acad.copia)); } },
    ...(par >= 0 ? [{ rotulo: "Desfazer a dupla", icone: "link", fazer: () => acadMudar((x) => T.mudarDupla(x, Math.min(ex, par), false)) }]
      : ex < a.exercicios.length - 1 ? [{ rotulo: "Fazer em dupla com o próximo", icone: "link", detalhe: "Uma série de cada, descanso só depois das duas", fazer: () => acadMudar((x) => T.mudarDupla(x, ex, true)) }] : []),
    ...(ex > 0 ? [{ rotulo: "Mover para cima", icone: "chevron-up", fazer: () => { acad.ex--; acadMudar((x) => T.moverExercicio(x, ex, -1)); } }] : []),
    ...(ex < a.exercicios.length - 1 ? [{ rotulo: "Mover para baixo", icone: "chevron-down", fazer: () => { acad.ex++; acadMudar((x) => T.moverExercicio(x, ex, 1)); } }] : []),
    { rotulo: e.nota ? "Mudar a nota" : "Nota", icone: "edit", fazer: () => acadNota() },
    { rotulo: "Remover exercício", icone: "trash", perigo: true, fazer: () => { acad.ex = Math.max(0, Math.min(ex, a.exercicios.length - 2)); acadMudar((x) => T.removerExercicio(x, ex)); } },
  ], e.nome);
}

async function acadNota() {
  const ex = acad.ex, n = await uPedir("Nota do exercício", { valor: acadAtual().exercicios[ex].nota ?? "", max: 200, vazioVale: true, ok: "Guardar" });
  if (n !== null) acadMudar((x) => T.mudarNota(x, ex, n));
}

function acadComoFazer(nome) {
  const g = acadGuia(nome);
  if (!g) return;
  const img = acad.imagens[g.id];
  uFolha({ titulo: g.nome, larga: true, html: `<div class="acad-guia">${img ? `<img src="${img}" alt="${escHtml(g.nome)}">` : `<div class="mapa">${g.mapa}</div>`}
    <p class="u-leg"><b>${escHtml(g.primarios.join(", "))}</b>${g.secundarios.length ? ` · também ${escHtml(g.secundarios.join(", "))}` : ""}</p><ol>${g.passos.map((p) => `<li>${escHtml(p)}</li>`).join("")}</ol></div>
    <div class="pe"><button class="u-btn" data-nao>Fechar</button></div>`, aoAbrir: (el, fechar) => el.querySelector("[data-nao]").addEventListener("click", fechar) });
}

function acadPrevia(treino) {
  uFolha({ titulo: treino.nome, html: `<div class="u-grupo">${treino.exercicios.map((e) => `<div class="u-linha">${acadFig(e.nome)}<span class="u-cresce"><b>${escHtml(e.nome)}</b><small class="u-num">${escHtml(T.resumoDoExercicio(e))}</small></span></div>`).join("")}</div>
    <div class="pe"><button class="u-btn fantasma" data-editar>Editar</button><button class="u-btn acao" data-sim>${acad.ativo ? "Voltar ao treino aberto" : "Começar"}</button></div>`,
  aoAbrir: (el, fechar) => { el.querySelector("[data-editar]").addEventListener("click", () => { fechar(); acadEditarFicha(treino.id); }); el.querySelector("[data-sim]").addEventListener("click", () => { fechar(); acadComecar(treino); }); } });
}

function acadEscolherCsv() {
  const inp = Object.assign(document.createElement("input"), { type: "file", accept: ".csv,text/csv" });
  inp.addEventListener("change", async () => {
    if (!inp.files?.[0]) return;
    try {
      const r = await acadRpc("academia.importar", { csv: await inp.files[0].text() });
      showToast(r.registros ? `Importei ${acadSeries(r.registros)} de ${r.treinos} treino${r.treinos === 1 ? "" : "s"}.` : "Nada novo nesse arquivo.");
      void acadReler();
    } catch (e) { showToast(e.message, true); }
  });
  inp.click();
}

async function acadLerFicha(form) {
  const arq = form.foto.files?.[0], texto = form.texto.value.trim();
  if (!arq && !texto) { showToast("Mande a foto ou o texto da ficha.", true); return; }
  acad.tela = { t: "ficha", lendo: true, texto }; acadDesenhar();
  try {
    const params = texto ? { texto } : {};
    if (arq) {
      params.imagem = await new Promise((ok, falha) => { const fr = new FileReader(); fr.onload = () => ok(String(fr.result).split(",")[1]); fr.onerror = falha; fr.readAsDataURL(arq); });
      params.mime = arq.type || "image/jpeg";
    }
    acad.tela = { t: "ficha", treinos: (await acadRpc("academia.ficha", params)).treinos };
  } catch (e) { acad.tela = { t: "ficha", texto }; showToast(e.message, true); }
  acadDesenhar();
}

const ACAD_ACOES = {
  "abrir-de-novo": () => carregarAcademia(),
  voltar: acadVoltar,
  comecar: (b) => acadComecar(acad.copia.treinos.find((t) => t.id === b.dataset.id)),
  continuar: () => { acadIr({ t: "treino" }); acadFocarProxima(); },
  previa: (b) => acadPrevia(acad.copia.treinos.find((t) => t.id === b.dataset.id)),
  guia: (b) => acadComoFazer(b.dataset.nome),
  historico: (b) => acadIr({ t: "historico", h: acad.copia.historico.find((h) => h.id === b.dataset.id) }),
  "editar-hist": () => { const h = acad.tela.h; acad.ex = 0; acadIr({ t: "editar", a: T.ativoDoHistorico(h, acad.copia), min: acadMin(h) }); },
  "menu-hist": (b) => { const h = acad.tela.h; uMenu(b, [{ rotulo: "Apagar treino", icone: "trash", perigo: true, fazer: async () => {
    if (!await uConfirmar("Apagar este treino?", "As séries dele saem do histórico, do anterior e dos recordes.", { sim: "Apagar", perigo: true })) return;
    try { acad.copia = (await acadRpc("academia.apagarTreino", { id: h.id })).copia; acadIr({ t: "inicio" }); showToast("Treino apagado."); } catch (e) { showToast(e.message, true); }
  } }]); },
  "menu-topo": (b) => uMenu(b, [
    ...(acad.copia?.treinos.length ? [{ rotulo: "Editar a ficha", icone: "edit", detalhe: "Ordem, séries, exercícios e treinos", fazer: () => acadEditarFicha() }] : []),
    { rotulo: "Trocar a ficha", icone: "camera", detalhe: "Por foto ou texto", fazer: () => acadIr({ t: "ficha" }) },
    ...(acad.copia?.temFichaAnterior ? [{ rotulo: "Voltar a ficha anterior", icone: "rotate", fazer: async () => {
      if (!await uConfirmar("Voltar a ficha anterior?", "A atual vira a anterior: dá para trocar de novo.", { sim: "Voltar" })) return;
      try { await acadRpc("academia.voltarFicha"); showToast("Voltei a ficha anterior."); void acadReler(); } catch (e) { showToast(e.message, true); }
    } }] : []),
    { rotulo: "Importar histórico (CSV)", icone: "download", fazer: acadEscolherCsv },
  ]),
  "menu-treino": (b) => uMenu(b, [{ rotulo: "Descartar treino", icone: "trash", perigo: true, fazer: async () => {
    if (await uConfirmar("Descartar o treino?", "As séries marcadas somem; nada vai para o histórico.", { sim: "Descartar", nao: "Continuar", perigo: true })) acadDescartar();
  } }]),
  terminar: (b) => acadTerminar(b),
  salvar: acadSalvar,
  "salvar-edicao": (b) => acadSalvarEdicao(b),
  "abrir-ex": (b) => { acad.ex = Number(b.dataset.i); acadDesenhar(); acadEl().querySelector(`.acad-item.aberto`)?.focus(); },
  "add-ex": async () => { const n = await acadNomeDoExercicio("Adicionar exercício"); if (!n) return; acad.ex = acadAtual().exercicios.length; acadMudar((x) => T.adicionarExercicio(x, n, acad.copia)); acadFocarProxima(); },
  "add-serie": () => { acadMudar((x) => T.adicionarSerie(x, acad.ex)); const n = acadAtual().exercicios[acad.ex].series.length - 1; const c = acadEl().querySelector(`[data-foco="${acad.ex}-${n}-kg"]`); c?.focus(); c?.select(); },
  "leve-sim": async () => { await acadPreferir((p) => ({ ...p, leve: T.comecarSemanaLeve(acad.copia, Date.now()) })); acadDesenhar(); },
  "leve-nao": async () => { await acadPreferir((p) => ({ ...p, leveNao: Date.now() })); acadDesenhar(); },
  "leve-desfazer": async () => { await acadPreferir(({ leve: _l, ...p }) => p); acadDesenhar(); },
  marcar: (b) => acadMarcar(Number(b.dataset.i), true),
  copiar: (b) => { const i = Number(b.dataset.i); acadMudar((x) => T.copiarAnterior(x, acad.ex, i, T.anteriorDe(acad.copia, x.exercicios[acad.ex].nome, i))); },
  tipo: (b) => { const i = Number(b.dataset.i), ex = acad.ex; uMenu(b, [
    ...Object.entries(ACAD_TIPO).map(([tipo, rotulo]) => ({ rotulo, icone: acadAtual().exercicios[ex].series[i].tipo === tipo ? "check" : undefined, fazer: () => acadMudar((x) => { let y = x; while (y.exercicios[ex].series[i].tipo !== tipo) y = T.trocarTipo(y, ex, i); return y; }) })),
    { rotulo: "Apagar a série", icone: "trash", perigo: true, fazer: () => acadMudar((x) => T.removerSerie(x, ex, i)) },
  ], `Série ${i + 1}`); },
  "menu-ex": (b) => acadMenuDoExercicio(b),
  nota: () => acadNota(),
  "descanso-ex": (b) => { const ex = acad.ex; uMenu(b, [45, 60, 90, 120, 150, 180, 240].map((s) => ({ rotulo: T.relogio(s * 1000), icone: acad.ativo.exercicios[ex].descansoS === s ? "check" : undefined, fazer: () => acadMudar((x) => T.mudarDescansoDoExercicio(x, ex, s)) })), "Descanso entre séries"); },
  descanso: (b) => acadMudar((x) => T.ajustarDescanso(x, b.dataset.d === "pular" ? "pular" : Number(b.dataset.d), Date.now()), { ja: true }),
  ficha: () => acadIr({ t: "ficha" }),
  "ficha-salvar": async () => { try { await acadRpc("academia.salvarFicha", { treinos: acad.tela.treinos }); acadIr({ t: "inicio" }); showToast("Ficha trocada."); void acadReler(); } catch (e) { showToast(e.message, true); } },
};

(() => {
  const v = document.getElementById("view-academia");
  v.addEventListener("click", (e) => { const b = e.target.closest("[data-ac]"); if (b && !b.disabled) void ACAD_ACOES[b.dataset.ac]?.(b); });
  v.addEventListener("keydown", (e) => {
    if (e.key === "Escape") { e.stopPropagation(); acadVoltar(); return; }
    acadTecla(e);
  });
  v.addEventListener("focusin", (e) => { if (e.target.matches?.(".acad-campo")) e.target.select(); });
  v.addEventListener("input", (e) => {
    const c = e.target;
    if (c.matches(".acad-campo")) { acadMudar((a) => T.editarSerie(a, acad.ex, Number(c.dataset.i), c.dataset.campo, T.lerNumero(c.value)), { desenhar: false }); return; }
    const alvo = acad.tela.t === "editar" ? acad.tela.a : acad.tela;
    if (c.matches("[data-hora]") && c.value) { const [h, m] = c.value.split(":").map(Number); alvo.inicio = new Date(alvo.inicio).setHours(h, m, 0, 0); }
    if (c.matches("[data-min]")) { const n = Math.round(Number(c.value)); if (n > 0) acad.tela.min = Math.min(600, n); }
    if (c.matches("[data-ficha]")) acad.tela.ficha = c.checked;
  });
  v.addEventListener("submit", (e) => { if (e.target.matches("[data-ficha-form]")) { e.preventDefault(); void acadLerFicha(e.target); } });
})();
