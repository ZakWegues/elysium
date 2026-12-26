// dashboard/js/palco.js — 22/12: a Início nova. O PALCO é o único lugar que se mexe: mostra o que
// importa agora, diz por que está ali e age sem sair da tela. As regras (o que aparece, o que ele
// aprende, a linha do dia) são as do celular, em gerado/palco.js (NxPalco) e gerado/estudo.js.
// O que ele usa fica só neste PC (localStorage). Scripts clássicos: escopo global.

const PALCO_CHAVE = "elysium-inicio-palco";
const palco = {
  memoria: NxPalco.lerMemoria(localStorage.getItem(PALCO_CHAVE)),
  entrada: null, ordem: [], opcoes: [], i: 0,
  saiu: true,          // voltou para a tela: escolhe de novo
  tocou: false,        // mexeu no palco: nada troca até ele voltar
  treinando: false, descansava: false, visto: 0, frase: "", verQuietos: false,
  ex: null,            // o exercício que ele escolheu ver no treino (null = o da vez)
};
const rapida = { q: null, marcou: null, pulos: 0 };

const palcoVisivel = () => !document.hidden && layoutEl.getAttribute("data-view") === "inicio";
function palcoGuardar(m) { palco.memoria = m; try { localStorage.setItem(PALCO_CHAVE, JSON.stringify(m)); } catch { /* aprende na próxima */ } }

// ── dados ───────────────────────────────────────────────────────────────────

/** O que o palco e os cards vivos leem além dos dados de sempre. Cada fonte falha por conta própria. */
async function palcoCarregar() {
  const pega = async (metodo, guardar) => { try { const r = await window.nx.rpc(metodo); if (r?.result) guardar(r.result); } catch { /* fica com o de antes */ } };
  await Promise.all([
    pega("hoje.painel", (r) => { painelHoje = r; }),
    pega("planos.listar", (r) => { planosHoje = r.planos; }),
    pega("academia.copia", (r) => { acad.copia = r; }),
    pega("jogos.estado", (r) => { jg.r = r; }),
    acadAcertar(),
    estCarregar().then(() => pega("estudo.copia", (r) => { est.copia = { ...N.COPIA_VAZIA, ...r }; })).catch(() => { /* sem o conteúdo, sem palco */ }),
  ]);
}

function palcoEntrada() {
  const c = dadosInicio.clima;
  palco.entrada = N ? N.montarEntrada({
    agora: Date.now(), aparelho: "pc", academia: acad.copia, ativo: acad.ativo, estudo: est.copia, sessao: est.sessao, prova: est.prova,
    painel: painelHoje, planos: planosHoje, clima: typeof c?.temperatura === "number" ? c : null, sugestoes: dadosInicio.sugestoes ?? [],
    pc: { ligado: true, telaCheiaDesde: null },
  }) : null;
  return palco.entrada;
}

// ── escolha e desenho ───────────────────────────────────────────────────────

/** Chamado com os dados frescos. Só escolhe de novo se ele acabou de chegar à tela. */
function palcoMostrar() {
  const e = palcoEntrada(), el = document.getElementById("home-palco");
  if (el) el.hidden = !e;
  if (!e) return;
  if (palco.saiu || !palco.ordem.length) {
    palco.saiu = false; palco.tocou = false;
    palcoEscolher();
    clearTimeout(palco.visto);
    // Ficou 5 s na frente dele: conta como visto.
    palco.visto = setTimeout(() => { if (!palco.tocou && palcoVisivel() && palco.ordem[0]) palcoGuardar(NxPalco.viuPalco(palco.memoria, palco.ordem[0], Date.now())); }, 5000);
  }
  palcoPintar();
  palco.frase = NxPalco.fraseDoTopo(e, painelHoje);
  const sub = document.getElementById("home-sub");
  if (sub) sub.textContent = `${dataPorExtenso()}. ${palco.frase}`;
}

function palcoEscolher() {
  palco.ordem = NxPalco.escolherPalco(palco.entrada, palco.memoria).map((o) => o.tipo);
  palco.treinando = !!palco.entrada.treinando;
  palco.i = 0;
}

/** O tempo andou (descanso, relógio do dia): muda o texto, nunca a ordem. Começou ou acabou um treino: aí troca. */
function palcoAtualizar() {
  if (!palcoEntrada()) return;
  if (!!palco.entrada.treinando !== palco.treinando) palcoEscolher();
  palcoPintar();
}

const palcoBotoes = (o) => o.botoes.map((b) => `<button class="cheio" data-pal="${escHtml(b.acao)}">${escHtml(b.texto)}</button>`).join("");

/** A linha de dentro. Com `medida`, ela anda e mostra quanto (0 a 1); sem, dá a volta inteira, fraca. */
const linhaHtml = (medida) => `<svg class="jan-linha${medida === undefined ? "" : " mede"}" aria-hidden="true"><rect class="base" pathLength="100"/>${medida === undefined ? "" : `<rect class="foi" pathLength="100" style="stroke-dashoffset:${linhaFalta(medida)}"/>`}</svg>`;
const linhaFalta = (medida) => (100 - Math.min(1, Math.max(0, medida)) * 100).toFixed(2);

/** O fundo e o desenho de cada destaque. O corpo do treino já vem no verde da cena e some nas bordas. */
const palcoFundo = (o) => `${NxPalco.fundoDaCena(o.cena)}${o.parte
  ? `<img class="palco-corpo" src="dashboard/img/corpo/solto/${o.parte}.webp" alt="">`
  : o.trecho ? "" : `<span class="palco-arte">${NxPalco.arteDoPalco(o)}</span>`}`;

const numeroBr = (n) => String(n).replace(".", ",");
/** O treino inteiro aqui: séries, peso, repetições, descanso e troca de exercício. */
function treinoHtml() {
  const a = acad.ativo, p = a && T.painelDoTreino(a, acad.copia, palco.ex);
  if (!p) return "";
  const descansa = !!a.descansoAte && a.descansoAte > Date.now();
  const passo = (campo, texto, rotulo) => `<div class="tr-passo"><button data-pal="menos:${campo}" aria-label="Diminuir ${rotulo}">${ico("minus", "ico-sm")}</button><b>${texto}<small>${rotulo}</small></b><button data-pal="mais:${campo}" aria-label="Aumentar ${rotulo}">${ico("plus", "ico-sm")}</button></div>`;
  return `<div class="tr-tempo"><strong data-tempo></strong>${descansa ? `<span><button data-pal="tempo:15">+15 s</button><button data-pal="tempo:pular">Pular</button></span>` : ""}</div>
    <div class="tr-meio"><div class="tr-ex"><h2>${escHtml(p.exercicio)}</h2><button data-pal="ex:-1" aria-label="Exercício anterior"${p.ex ? "" : " disabled"}>${ico("chevron-left", "ico-sm")}</button><button data-pal="ex:1" aria-label="Próximo exercício"${p.ex < p.nExercicios - 1 ? "" : " disabled"}>${ico("chevron-right", "ico-sm")}</button></div>
    <div class="tr-series">${p.series.map((s, i) => `<button class="${s.feita ? "feita" : s.atual ? "atual" : ""}" data-pal="marcar:${i}" aria-pressed="${s.feita}" title="Série ${i + 1}${s.reps ? `: ${s.kg === null ? "" : `${numeroBr(s.kg)} kg × `}${s.reps}` : ""}"></button>`).join("")}</div></div>
    ${p.i === null ? `<div class="tr-acao"><button class="cheio" data-pal="ex:1"${p.proximo ? "" : " hidden"}>Próximo exercício</button></div>` : `<div class="tr-acao">${passo("kg", p.kg === null ? "–" : numeroBr(p.kg), "kg")}${passo("reps", p.reps ?? "–", "reps")}<button class="cheio" data-pal="marcar:${p.i}">Série feita</button></div>`}`;
}

function palcoPintar() {
  const el = document.getElementById("home-palco");
  if (!el) return;
  palco.opcoes = NxPalco.manterOrdem(palco.ordem, palco.entrada, palco.memoria);
  const jeito = palco.opcoes.map((o) => `${o.tipo}|${o.cena}|${o.parte ?? ""}|${o.ceu ? Math.floor(o.ceu / 9e5) : ""}|${o.medida === undefined}|${!!o.trecho}`).join(" ");
  if (el.dataset.jeito !== jeito) {
    el.dataset.jeito = jeito;
    palco.i = Math.min(palco.i, palco.opcoes.length - 1);
    el.innerHTML = palco.opcoes.map((o) => {
      const [a, b, c] = NxPalco.CORES_DA_CENA[o.cena], treinando = o.tipo === "treinando";
      return `<article class="palco-cena ${o.tipo}" data-pal="${escHtml(NxPalco.toqueDoPalco(o))}" style="--c1:${a};--c2:${b};--c3:${c};--luz:${NxPalco.LUZ_DA_CENA[o.cena]}">
        <div class="palco-luz" aria-hidden="true">${palcoFundo(o)}</div>${linhaHtml(o.medida)}
        <div class="palco-topo"><span class="palco-porque"></span><button data-pal="menu" aria-label="Mais opções deste destaque" title="Mais opções">${ico("mais", "ico-sm")}</button></div>
        ${treinando ? `<div class="tr"></div>` : `<div class="palco-txt"><strong></strong><h2></h2><p></p></div>
        <div class="palco-acoes"></div>`}${o.trecho ? `<div class="palco-cartas" aria-hidden="true"><i></i><i></i><blockquote></blockquote></div>` : ""}</article>`;
    }).join("") + (palco.opcoes.length > 1 ? `<div class="palco-depois" role="group" aria-label="Destaques" style="--n:${palco.opcoes.length}"><u aria-hidden="true"></u>${palco.opcoes.map((o, i) => `<button data-pal="vai:${i}"><i aria-hidden="true">${o.parte ? `<img src="dashboard/img/corpo/solto/${escHtml(o.parte)}.webp" alt="">` : NxPalco.arteDoPalco(o)}</i>${NxPalco.NOME_DO_PALCO[o.tipo]}</button>`).join("")}</div>` : "");
  }
  const troca = (n, texto) => { if (n.textContent !== texto) n.textContent = texto; };
  el.querySelectorAll(".palco-cena").forEach((cena, i) => {
    const o = palco.opcoes[i], botoes = palcoBotoes(o);
    troca(cena.querySelector(".palco-porque"), o.tipo === "treinando" && !o.grande ? (T.esquecido(acad.ativo, Date.now()) ? "Esqueceu de terminar?" : acad.ativo.nome) : o.porque);
    const foi = cena.querySelector(".foi");
    if (foi) foi.style.strokeDashoffset = linhaFalta(o.medida);
    if (o.tipo === "treinando") {
      const tr = cena.querySelector(".tr"), html = treinoHtml();
      if (tr.dataset.h !== html) { tr.dataset.h = html; tr.innerHTML = html; }
      const tempo = tr.querySelector("[data-tempo]");
      if (tempo) troca(tempo, o.grande ?? T.relogio(Date.now() - acad.ativo.inicio));
      return;
    }
    troca(cena.querySelector("strong"), o.grande ?? "");
    troca(cena.querySelector("h2"), o.titulo);
    troca(cena.querySelector("p"), o.detalhe);
    const trecho = cena.querySelector("blockquote");
    if (trecho) troca(trecho, o.trecho ?? "");
    const pe = cena.querySelector(".palco-acoes");
    if (pe.dataset.b !== botoes) { pe.dataset.b = botoes; pe.innerHTML = botoes; }
  });
  palcoIr(palco.i);
}

function palcoIr(i) {
  const el = document.getElementById("home-palco"), n = palco.opcoes.length;
  palco.i = ((i % n) + n) % n;
  el.querySelectorAll(".palco-cena").forEach((c, k) => { c.classList.toggle("ativa", k === palco.i); c.inert = k !== palco.i; });
  el.querySelectorAll(".palco-depois button").forEach((p, k) => p.setAttribute("aria-pressed", String(k === palco.i)));
  // Arrastando, a pílula é do ponteiro (o relógio do descanso redesenha a cada segundo).
  el.querySelector(".palco-depois:not(.arrastando)")?.style.setProperty("--i", palco.i);
}

/**
 * A pílula da barra se arrasta: ela segue o ponteiro, o destaque troca quando passa do meio e, ao
 * soltar, encaixa. Um clique sem arrastar continua trocando pelo botão.
 */
function palcoArrastar(el) {
  let pega = null;
  el.addEventListener("pointerdown", (e) => {
    const barra = e.button === 0 && e.target.closest(".palco-depois");
    if (barra) pega = { barra, id: e.pointerId, x: e.clientX, i: palco.i, andou: false };
  });
  el.addEventListener("pointermove", (e) => {
    if (!pega || e.pointerId !== pega.id) return;
    const dx = e.clientX - pega.x, n = palco.opcoes.length;
    if (!pega.andou) {
      if (Math.abs(dx) < 5) return;
      pega.andou = palco.tocou = true;
      pega.barra.setPointerCapture(e.pointerId);
      pega.barra.classList.add("arrastando");
    }
    const i = Math.min(n - 1, Math.max(0, pega.i + dx / ((pega.barra.clientWidth - 10) / n)));
    if (Math.round(i) !== palco.i) palcoIr(Math.round(i));
    pega.barra.style.setProperty("--i", i);
  });
  const soltar = (e) => {
    if (!pega || e.pointerId !== pega.id) return;
    const { barra, andou } = pega;
    pega = null;
    if (!andou) return;
    barra.classList.remove("arrastando");
    palcoIr(palco.i);
    // O clique que vem depois de arrastar não conta como toque no botão.
    const engole = (c) => { c.stopPropagation(); c.preventDefault(); };
    window.addEventListener("click", engole, { capture: true, once: true });
    setTimeout(() => window.removeEventListener("click", engole, true), 0);
  };
  el.addEventListener("pointerup", soltar);
  el.addEventListener("pointercancel", soltar);
}

function palcoMenu(botao) {
  const o = palco.opcoes[palco.i], m = palco.memoria, fixo = m.fixo === o.tipo;
  const refazer = (nova) => { palcoGuardar(nova); palcoEscolher(); palcoPintar(); };
  uMenu(botao, [
    { rotulo: fixo ? "Soltar" : "Fixar na frente", icone: "pin", detalhe: fixo ? "Volta a mudar com o seu dia" : "Aparece primeiro sempre que tiver algo", fazer: () => refazer(NxPalco.fixarPalco(m, o.tipo)) },
    { rotulo: "Menos disso", icone: "thumbs-down", detalhe: "Some por duas semanas", fazer: () => refazer(NxPalco.menosPalco(m, o.tipo, Date.now())) },
    { rotulo: "Esquecer o que aprendeu", icone: "rotate", detalhe: "Só este PC guarda o que você usa aqui", fazer: () => refazer(NxPalco.MEMORIA_VAZIA) },
  ], [o.grande, o.titulo].filter(Boolean).join(" "));
}

// ── o que cada botão faz ────────────────────────────────────────────────────

const PALCO_ABRIR = {
  academia: () => switchView("academia"), jogos: () => switchView("jogos"), hoje: () => switchView("hoje"), pc: () => abrirCentral(), musica: () => abrirMusica(),
  estudo: () => switchView("estudo"),
  cartoes: () => { est.pilha = [{ nome: "inicio" }, { nome: "cartoes", i: 0, certos: 0 }]; switchView("estudo"); },
  sessao: () => { est.pilha = [{ nome: "inicio" }, { nome: "quiz", sel: null }]; switchView("estudo"); },
  clima: () => document.getElementById("home-clima-chip")?.click(),
  chat: () => { switchView("chat"); switchChatMode("ai"); document.getElementById("cmd-input")?.focus(); },
  saude: () => estPedirAEly("O que está errado no meu PC?"),
};

/** O treino daqui muda e vai na hora para o serviço (o celular vê junto). */
function palcoTreino(novo) { acad.ativo = { ...novo, rev: (acad.ativo.rev ?? 0) + 1 }; acadMandar(true); }

async function palcoAgir(acao, botao) {
  const [tipo, ...resto] = acao.split(":"), alvo = resto.join(":"), a = acad.ativo;
  if (tipo === "abrir") PALCO_ABRIR[alvo]?.();
  else if (tipo === "conversa") { switchView("chat"); void openConversation(alvo, true); }
  else if (tipo === "concluir") {
    const [etec, plano, item] = alvo.split("/");
    botao.disabled = true;
    const r = await (etec === "etec" ? window.nx.rpc("planos.marcar", { plano, item, feito: true }) : window.nx.rpc("tarefas.concluir", { id: alvo })).catch((e) => ({ error: e.message }));
    botao.disabled = false;
    if (r?.error) { showToast(typeof r.error === "string" ? r.error : r.error.message, true); return; }
    estourar(botao);
    await palcoCarregar();
  } else if (tipo === "comecar") {
    const treino = acad.copia?.treinos.find((x) => x.id === alvo);
    if (!treino || a) { switchView("academia"); return; }
    palco.ex = null;
    acad.ativo = { ...T.montarAtivo(treino, acad.copia, Date.now()), rev: 1 };
    acad.ex = 0;
    acadMandar(true);
  } else if (a && ["marcar", "ex", "mais", "menos", "tempo"].includes(tipo)) {
    const p = T.painelDoTreino(a, acad.copia, palco.ex);
    if (tipo === "ex") palco.ex = Math.min(p.nExercicios - 1, Math.max(0, p.ex + Number(alvo)));
    else if (tipo === "tempo") palcoTreino(T.ajustarDescanso(a, alvo === "pular" ? "pular" : Number(alvo), Date.now()));
    else if (tipo === "marcar") {
      const i = Number(alvo), novo = T.marcarNaInicio(a, acad.copia, p.ex, i, Date.now());
      // Sem repetição digitada nem de antes, só ele sabe o que fez.
      if (!novo) { showToast("Diga quantas repetições antes de marcar."); return; }
      palcoTreino(novo);
      // Acabou o exercício: volta a seguir a ordem do treino.
      if (T.painelDoTreino(novo, acad.copia, p.ex).i === null) palco.ex = null;
    } else palcoTreino(T.ajustarSerie(a, acad.copia, p.ex, alvo, tipo === "mais" ? 1 : -1));
  }
  else if (acao === "desligar") { const b = document.createElement("button"); b.dataset.quick = "shutdown"; await acaoRapida(b); }
  else if (acao === "atualizar") {
    const r = await window.nx.rpc("update.install").catch((e) => ({ error: e.message }));
    if (r?.error) showToast(typeof r.error === "string" ? r.error : r.error.message, true);
    else if (!r?.result?.cancelado) showToast("Instalando. O app volta sozinho.");
    return;
  }
  palcoAtualizar();
  desenharInicio();
}

document.getElementById("view-inicio")?.addEventListener("click", (e) => {
  const b = e.target.closest("[data-pal]");
  if (!b) return;
  const acao = b.dataset.pal, noPalco = !!b.closest("#home-palco");
  if (noPalco) palco.tocou = true;
  if (acao === "menu") { palcoMenu(b); return; }
  if (acao.startsWith("vai:")) { palcoIr(Number(acao.slice(4))); return; }
  if (acao === "quietos") { palco.verQuietos = !palco.verQuietos; desenharInicio(); return; }
  if (acao.startsWith("resp:")) { rapidaResponder(Number(acao.slice(5))); return; }
  if (acao === "outra") { rapida.pulos = rapida.marcou === null ? rapida.pulos + 1 : 0; rapida.q = null; rapida.marcou = null; desenharInicio(); return; }
  if (noPalco) palcoGuardar(NxPalco.usouPalco(palco.memoria, palco.opcoes[palco.i].tipo, Date.now()));
  void palcoAgir(acao, b);
});
// Os cards que abrem algo são blocos com role=button: o teclado abre também.
document.getElementById("view-inicio")?.addEventListener("keydown", (e) => {
  if ((e.key === "Enter" || e.key === " ") && e.target.matches?.("[data-pal][role=button]")) { e.preventDefault(); e.target.click(); }
  if ((e.key === "ArrowRight" || e.key === "ArrowLeft") && e.target.closest?.("#home-palco")) { e.preventDefault(); palco.tocou = true; palcoIr(palco.i + (e.key === "ArrowRight" ? 1 : -1)); }
});
// Dois dedos para o lado no touchpad passam os destaques, um por gesto.
{
  let soma = 0, parado = 0, livre = true;
  const caixa = document.getElementById("home-palco");
  if (caixa) palcoArrastar(caixa);
  caixa?.addEventListener("wheel", (e) => {
    if (Math.abs(e.deltaX) <= Math.abs(e.deltaY) || palco.opcoes.length < 2) return;
    e.preventDefault();
    clearTimeout(parado);
    parado = setTimeout(() => { soma = 0; livre = true; }, 140);
    soma += e.deltaX;
    if (livre && Math.abs(soma) > 60) { livre = false; palco.tocou = true; palcoIr(palco.i + Math.sign(soma)); }
  }, { passive: false });
}

// Um relógio só: o descanso anda de segundo em segundo, o treino do celular chega a cada 5 s e o
// resto do dia a cada meio minuto. Com a tela escondida, só anota que ele saiu.
{
  let volta = 0;
  setInterval(() => {
    if (!palcoVisivel()) { palco.saiu = true; return; }
    volta++;
    // Voltou em menos de 30 s: ninguém busca de novo, mas o destaque é outro.
    if (palco.saiu && document.hasFocus() && Date.now() - inicioAtualizadoEm < 30_000) palcoMostrar();
    const a = acad.ativo, descansa = !!a?.descansoAte && a.descansoAte > Date.now();
    if (volta % (a ? 5 : 30) === 0 && !acad.salvar) void acadAcertar().then(() => { if (palcoVisivel()) { palcoAtualizar(); desenharInicio(); } });
    else if (a || palco.descansava) palcoAtualizar();
    palco.descansava = descansa;
  }, 1000);
}
window.addEventListener("blur", () => { palco.saiu = true; });

// ── card sem novidade vira uma linha ────────────────────────────────────────

function palcoQuietos(visiveis) {
  if (palco.verQuietos || !N || document.getElementById("home-personalizar")?.classList.contains("aberto")) return [];
  return visiveis.filter((id) => CARDS[id].vazio?.(dadosInicio));
}
function palcoLinhaQuieta(quietos) {
  const el = document.getElementById("home-quietos");
  if (!el) return;
  el.hidden = !quietos.length && !palco.verQuietos;
  const nomes = quietos.map((id, i) => (i ? CARDS[id].titulo.charAt(0).toLowerCase() + CARDS[id].titulo.slice(1) : CARDS[id].titulo));
  el.innerHTML = `<span>${quietos.length ? `Sem novidade: ${escHtml(nomes.join(", "))}` : ""}</span><button data-pal="quietos">${quietos.length ? "Ver" : "Recolher os vazios"}</button>`;
}

// ── os cards vivos ──────────────────────────────────────────────────────────

/** O tempo de agora no card: cor, desenho e a linha do dia, que fecha quando o sol se põe. */
function palcoCeu(c) {
  if (typeof c?.temperatura !== "number") return null;
  const d = new Date(), min = d.getHours() * 60 + d.getMinutes(), x = NxPalco.tempoDaInicio(c.icone ?? "sun", c.descricao ?? "", min, c.nascer, c.porDoSol);
  return { estilo: `--c1:${x.cores[0]};--c2:${x.cores[1]};--c3:${x.cores[2]};--luz:#FFE3A1`, fundo: NxPalco.fundoDoTempo(x.arte), medida: NxPalco.posicaoDoSol(min, c.nascer, c.porDoSol) ?? undefined, arte: NxPalco.ARTES_DO_TEMPO[x.arte] };
}
/** As próximas horas, cada uma com o seu desenho. */
const palcoHoras = (c) => (c.horas ?? []).slice(0, 4).map((h) => {
  const x = NxPalco.tempoDaInicio(h.icone, h.chuva ? "chuva" : "", h.hora * 60, c.nascer, c.porDoSol);
  return `<span><small>${h.hora}h</small><i aria-hidden="true">${NxPalco.ARTES_DO_TEMPO[x.arte]}</i><b>${Math.round(h.temp)}°</b></span>`;
}).join("");
/** O fundo do card colorido e a linha que mede. */
const janelaHtml = (j) => `<span class="jan" aria-hidden="true">${j.fundo}</span>${linhaHtml(j.medida)}`;

const rapidaTexto = (t) => escHtml(t.replace(/\*+/g, ""));
function rapidaResponder(i) {
  const q = rapida.q;
  if (!q || rapida.marcou !== null) return;
  rapida.marcou = i;
  const feita = N.corrigir({ id: `r-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, tipo: "rapida", prova: est.prova, questoes: [q] }, { [q.id]: i });
  est.copia = N.copiaComSessao(est.copia, feita);
  desenharInicio();
  if (i === q.c) estourar(document.querySelector(".rapida-op.certa"));
  estRpc("estudo.registrar", feita).catch((e) => showToast(`Não salvei a resposta: ${e.message}`, true));
}

Object.assign(CARDS, {
  /** A linha do tempo de hoje, com o "agora" andando. */
  dia: {
    titulo: "Seu dia", icone: "sun", span: 2, precisa: [], classe: "vivo dia",
    render: () => {
      if (!palco.entrada) return `<div class="home-empty">Abrindo o seu dia…</div>`;
      const dia = NxPalco.linhaDoDia(palco.entrada), p = dia.pontos;
      // Só os três próximos levam nome; o resto do dia são os pontos.
      const nomes = new Set([...p.filter((x) => !x.passou), ...p.filter((x) => x.passou).reverse()].slice(0, 3)), v = p.filter((x) => nomes.has(x));
      const linha = p.map((x) => {
        const i = v.indexOf(x);
        // O nome usa o espaço livre até os vizinhos e, nas pontas, encosta na borda.
        const w = Math.min(34, Math.max(16, Math.min(x.x - (v[i - 1]?.x ?? -60), (v[i + 1]?.x ?? 160) - x.x) - 2));
        const lado = x.x < w / 2 ? "left" : x.x > 100 - w / 2 ? "right" : "center";
        const esq = lado === "left" ? 0 : lado === "right" ? 100 - w : x.x - w / 2;
        return `<div class="dia-ponto${x.passou ? " passou" : ""}" style="--area:var(--area-${x.area})"><i style="left:${x.x}%" title="${escHtml(`${x.hora} ${x.texto}`)}"></i>
          ${i < 0 ? "" : `<span style="left:${esq}%;width:${w}%;text-align:${lado}" title="${escHtml(x.texto)}"><b>${escHtml(x.texto)}</b><small>${escHtml(x.hora)}${x.mais ? ` +${x.mais}` : ""}</small></span>`}</div>`;
      }).join("");
      return `<div class="dia-corpo" data-pal="abrir:hoje" role="button" tabindex="0" aria-label="Abrir o Hoje">${p.length
        ? `<div class="dia-linha"><u></u><u class="foi" style="width:${dia.agora}%"></u>${linha}<em style="left:${dia.agora}%"><span>agora</span></em></div>`
        : `<p class="dia-livre">Nada com hora marcada hoje.</p>`}</div>`;
    },
  },

  academia: {
    titulo: "Academia", icone: "activity", span: 1, precisa: [], classe: "vivo academia",
    janela: () => {
      const a = acad.ativo, parte = a ? T.parteDoTreino(a, acad.copia) : palco.entrada?.treino?.parte, [c1, c2, c3] = NxPalco.CORES_DA_CENA.treino;
      return { estilo: `--c1:${c1};--c2:${c2};--c3:${c3};--luz:${NxPalco.LUZ_DA_CENA.treino}`, medida: a ? T.marcadas(a) / Math.max(1, T.marcadas(a) + T.naoMarcadas(a)) : undefined,
        fundo: parte ? `<img class="palco-corpo" src="dashboard/img/corpo/solto/${parte}.webp" alt="">` : "" };
    },
    render: () => {
      const e = palco.entrada, a = acad.ativo, t = e?.treino;
      if (!e) return `<div class="home-empty">Abrindo…</div>`;
      if (!a && !t) return `<p class="dia-livre">Mande a foto ou o texto da sua ficha.</p><div class="vivo-pe"><button class="vivo-bt" data-pal="abrir:academia">Montar a ficha</button></div>`;
      const feitas = a ? T.marcadas(a) : 0;
      const detalhe = a ? `${feitas} de ${feitas + T.naoMarcadas(a)} séries` : t.feito ? "Treino de hoje feito" : `${t.exercicios} ${t.exercicios === 1 ? "exercício" : "exercícios"}`;
      const dias = NxPalco.diasTreinados(acad.copia?.historico ?? [], Date.now());
      return `<div class="acad-mini" data-pal="abrir:academia" role="button" tabindex="0" aria-label="Abrir a Academia">
          <span><b>${escHtml(a ? a.nome : t.nome)}</b><small>${escHtml(detalhe)}</small></span></div>
        <div class="acad-semana" aria-label="Dias treinados nesta semana">${dias.map((d) => `<i class="${d.treinou ? "foi" : ""}${d.hoje ? " hoje" : ""}"></i>`).join("")}</div>`;
    },
  },

  /** 25/12: o último jogo, com um dado, ou o de graça da semana. As capas são as da aba Jogos. */
  jogos: {
    titulo: "Jogos", icone: "gamepad", span: 1, precisa: [], classe: "vivo jogos-ini",
    vazio: () => !!jg.r && !jgNoTopo() && jg.r.destaque?.tipo !== "gratis",
    janela: () => {
      const j = jg.r && jgNoTopo();
      return { estilo: jgCores(["#C93B80", "#6B43D8", "#2F6BDD"]), fundo: j ? `<div class="jg-cor jg-fundo" data-capa="${escHtml(j.id)}" data-cores></div>` : "" };
    },
    render: () => {
      if (!jg.r) return `<div class="home-empty">Vendo os seus jogos…</div>`;
      const d = jg.r.destaque, g = d?.tipo === "gratis" ? d.jogo : null, j = jgNoTopo();
      if (!g && !j) return `<p class="dia-livre">Nenhum jogo por aqui ainda.</p>`;
      const dado = g ? (g.de ? `De graça, custa ${jgReais(g.de)}` : "De graça agora") : d?.tipo === "jogando" ? "Jogando agora"
        : j.semana ? `${jgTempo(j.semana)} esta semana` : j.ultimaVez ? `Jogado ${jgQuando(j.ultimaVez)}` : "Pronto para jogar";
      // A capa entra depois de o card estar na tela.
      queueMicrotask(() => { const c = document.querySelector('[data-card="jogos"]'); if (c) jgVestir(c); });
      return `<div class="jogos-ini-corpo" data-pal="abrir:jogos" role="button" tabindex="0" aria-label="Abrir os Jogos">
          <span><b>${escHtml((g ?? j).nome)}</b><small>${escHtml(dado)}</small></span>${g ? jgFoto(g.imagem) : jgCapa(j)}</div>`;
    },
  },

  /** Uma questão curta, respondida ali. Conta no desempenho como qualquer outra. */
  rapida: {
    titulo: "Uma rápida", icone: "bulb", span: 2, precisa: [], classe: "vivo rapida",
    // A cor é a da matéria: dá para saber o assunto antes de ler.
    estilo: () => { const c = NxPalco.corDaMateria(rapida.q ? N.temaDe(rapida.q.tema)?.materia : undefined); return `--mat-e:${c.escuro};--mat-c:${c.claro}`; },
    direita: () => (rapida.q ? N.temaDe(rapida.q.tema)?.nomeMateria : ""),
    render: () => {
      // A pergunta fica parada na tela: só troca quando ele pede.
      if (N && est.copia) rapida.q ??= N.perguntaRapida(est.copia, rapida.pulos);
      const q = rapida.q, m = rapida.marcou;
      if (!q) return `<div class="home-empty">Abrindo…</div>`;
      return `<p class="rapida-q">${rapidaTexto(q.e)}</p>
        <div class="rapida-ops">${q.opcoes.map((i) => `<button class="rapida-op${m === null ? "" : i === q.c ? " certa" : i === m ? " errada" : " fora"}" data-pal="resp:${i}"${m === null ? "" : " disabled"}>${m !== null && (i === q.c || i === m) ? ico(i === q.c ? "check" : "x", "ico-sm") : ""}<span>${rapidaTexto(q.a[i].replace(/\.$/, ""))}</span></button>`).join("")}</div>
        ${m === null ? "" : `<p class="rapida-x">${rapidaTexto(q.x)}</p>`}
        ${m === null ? `<button class="rapida-troca" data-pal="outra" aria-label="Trocar a pergunta" title="Trocar a pergunta">${ico("refresh", "ico-sm")}</button>` : `<div class="rapida-pe"><button data-pal="outra">Mais uma</button><button data-pal="abrir:estudo">Abrir o Estudo</button></div>`}`;
    },
  },
});
