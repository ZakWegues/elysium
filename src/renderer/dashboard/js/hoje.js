// dashboard/js/hoje.js — aba Hoje (repaginada em 01/12, igual à do celular).
//
// O dono: "tem coisa que não faz sentido — bolota no canto, textão, 'briefing', 'despejar', ler o
// briefing, atualizar, avisos de Tailscale e de chaves, modo estudo". Ficou só o que serve ao dia:
// bom dia + o tempo numa linha; o que a Ely notou (services/presenca.ts — só com motivo real, cada
// um com o que ela pode fazer); para hoje (o que vence hoje e os hábitos como toques rápidos); os
// planos (rotina, lista e lembrete num lugar só — services/planos.ts) e um rodapé discreto.
// Scripts clássicos: escopo global com os outros arquivos.

let painelHoje = null;
let tiqueHoje = null;
let planosHoje = [];
let notadosHoje = [];
// 01/12 ("achei bem vazia"): as próximas horas, a música agora e os atalhos.
let climaHoje = null, musicaHoje = null, presetsHoje = [];

const hojeEl = () => document.getElementById("view-hoje");
const ehHojeMs = (ms) => new Date(ms).toDateString() === new Date().toDateString();

function hojeHoraCurta(ms) {
  return new Date(ms).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
}

function hojeRestante(ms) {
  const s = Math.max(0, Math.round((ms - Date.now()) / 1000));
  const m = Math.floor(s / 60), ss = s % 60;
  return m >= 60 ? `${Math.floor(m / 60)}h${String(m % 60).padStart(2, "0")}` : `${m}:${String(ss).padStart(2, "0")}`;
}

/**
 * Lembretes e tarefas (fase 17): a lista de afazeres. Pendentes com o prazo ("atrasada" em
 * vermelho), concluídas de hoje riscadas com a ressalva embaixo. Clicar no círculo abre a
 * conclusão com ressalva opcional.
 */
function quandoTarefa(ms) {
  if (!ms) return "";
  const d = new Date(ms), hoje = new Date();
  const amanha = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() + 1);
  const hora = d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
  if (d.toDateString() === hoje.toDateString()) return `hoje ${hora}`;
  if (d.toDateString() === amanha.toDateString()) return `amanhã ${hora}`;
  return `${d.toLocaleDateString("pt-BR", { weekday: "short", day: "2-digit", month: "2-digit" })} ${hora}`;
}

function concluirTarefaComRessalva(t, depois) {
  abrirGaveta({
    titulo: "Concluir", icone: "check", classe: "gaveta-pc",
    html: `<form class="rot-form">
      <div class="hoje-concluir-nome">${escHtml(t.texto)}</div>
      <label>Ressalva<small>Opcional — o que ficou de fora, uma observação. Fica anotado na tarefa.</small>
        <textarea name="ressalva" maxlength="300" placeholder="Ex.: fiz, mas faltou revisar o capítulo 3"></textarea></label>
      <div class="home-acoes">
        <button type="submit" class="principal">${ico("check", "ico-sm")}<span>Concluir</span></button>
        <button type="button" data-cancelar="1">${ico("x", "ico-sm")}<span>Cancelar</span></button>
      </div>
    </form>`,
    aoAbrir: (corpo) => {
      const f = corpo.querySelector("form");
      f.querySelector("textarea").focus();
      f.querySelector("[data-cancelar]").addEventListener("click", () => fecharGaveta());
      f.addEventListener("submit", async (e) => {
        e.preventDefault();
        const r = await window.nx.rpc("tarefas.concluir", { id: t.id, ressalva: f.ressalva.value.trim() || undefined });
        if (r.error) { showToast(r.error, true); return; }
        fecharGaveta(); showToast("Concluída.");
        estourar(document.querySelector(`[data-tarefa-check="${CSS.escape(t.id)}"]`));
        (depois ?? carregarHoje)();
      });
    },
  });
}

function desenharAgendaHoje(p) {
  const itens = [
    ...p.lembretes.map(l => ({ em: l.em, html: `<span class="hoje-hora">${hojeHoraCurta(l.em)}</span>${ico("bell", "ico-sm")}<span>${escHtml(l.texto)}</span>` })),
    ...(p.proximaRotina ? [{ em: p.proximaRotina.em, html: `<span class="hoje-hora">${hojeHoraCurta(p.proximaRotina.em)}</span>${ico("zap", "ico-sm")}<span>Rotina ${escHtml(p.proximaRotina.nome)}</span>` }] : []),
  ].sort((a, b) => a.em - b.em);
  const timers = p.timers.map(t => `<div class="hoje-linha hoje-timer">${ico("clock", "ico-sm")}<span>${escHtml(t.nome || "Timer")}</span><b data-fim="${t.fimEm}">${hojeRestante(t.fimEm)}</b></div>`).join("");
  if (!itens.length && !timers) return "";
  return timers + itens.map(i => `<div class="hoje-linha">${i.html}</div>`).join("");
}

async function abrirRevisaoSemana() {
  const r = await window.nx.rpc("hoje.revisao");
  if (r.error) { showToast(r.error, true); return; }
  const v = r.result;
  abrirGaveta({
    titulo: "Revisão da semana", icone: "calendar", classe: "gaveta-pc",
    html: `<div class="hoje-revisao">
      <p>${escHtml(v.texto)}</p>
      ${v.habitos.length ? `<h4 class="hoje-sub">Hábitos</h4>${v.habitos.map(h => `<div class="hoje-linha"><span>${escHtml(h.nome)}</span><b>${h.feitos}/${h.dias} · força ${h.forca}%</b></div>`).join("")}` : ""}
      ${v.atrasadas.length ? `<h4 class="hoje-sub">Atrasadas</h4>${v.atrasadas.map(x => `<div class="hoje-linha"><span>${escHtml(x)}</span></div>`).join("")}` : ""}
      <div class="home-acoes"><button class="principal" data-revisao-ouvir="1">${ico("volume", "ico-sm")}<span>Ouvir</span></button>${v.atrasadas.length ? `<button data-revisao-tarefas="1">${ico("layers", "ico-sm")}<span>Ver as tarefas</span></button>` : ""}</div>
    </div>`,
    aoAbrir: (corpo, signal) => corpo.addEventListener("click", (e) => {
      if (e.target.closest("[data-revisao-ouvir]")) { window.nx.chatSend("faz a revisão da semana"); showToast("Lendo a revisão…"); }
      if (e.target.closest("[data-revisao-tarefas]")) { fecharGaveta(); abrirTarefasCheia(); }
    }, { signal }),
  });
}

function formHabito(base = {}) {
  const dias = Array.isArray(base.dias) ? base.dias : [];
  abrirGaveta({
    titulo: base.id ? "Editar hábito" : "Novo hábito", icone: "check", classe: "gaveta-pc",
    html: `<form class="rot-form" id="hoje-form-habito">
      <label>Nome<input type="text" name="nome" value="${escHtml(base.nome ?? "")}" placeholder="Ex.: Academia, Leitura, Água" required autocomplete="off" maxlength="40"></label>
      <label>Dias<small>Nenhum marcado = todo dia. Dia fora da lista não quebra a sequência.</small>
        <div class="rot-dias">${DIAS_CURTOS.map((d, i) => `<button type="button" data-dia="${i}" class="${dias.includes(i) ? "on" : ""}" title="${DIAS_LONGOS[i]}">${d}</button>`).join("")}</div></label>
      <label>Lembrar às<small>Só avisa se ainda não estiver marcado naquele dia. Vazio = sem lembrete.</small>
        <input type="time" name="hora" value="${escHtml(base.horaLembrete ?? "")}"></label>
      <label>Folgas por semana<small>Faltas que não quebram a sequência (a força cai um pouco, mas nada zera).</small>
        <select name="folgas">${[0, 1, 2].map(n => `<option value="${n}"${(base.folgasPorSemana ?? 1) === n ? " selected" : ""}>${n === 0 ? "Nenhuma" : n === 1 ? "1 por semana" : "2 por semana"}</option>`).join("")}</select></label>
      <div class="home-acoes">
        <button type="submit" class="principal">${ico("check", "ico-sm")}<span>${base.id ? "Salvar" : "Criar hábito"}</span></button>
        ${base.id ? `<button type="button" data-congelar="1" title="Viagem, doença: hoje não conta como falta">${ico("moon", "ico-sm")}<span>${base.pausadoHoje ? "Descongelar hoje" : "Congelar hoje"}</span></button>` : ""}
        ${base.id ? `<button type="button" data-apagar="1">${ico("trash", "ico-sm")}<span>Apagar</span></button>` : ""}
        <button type="button" data-cancelar="1">${ico("x", "ico-sm")}<span>Cancelar</span></button>
      </div>
    </form>`,
    aoAbrir: (corpo) => {
      const f = corpo.querySelector("form");
      f.querySelector("[data-congelar]")?.addEventListener("click", async () => {
        const r = await window.nx.rpc("habitos.pausar", { id: base.id, pausar: !base.pausadoHoje });
        if (r.error) { showToast(r.error, true); return; }
        fecharGaveta(); showToast(base.pausadoHoje ? "Hoje volta a contar." : "Hoje congelado — não conta como falta."); carregarHoje();
      });
      f.querySelectorAll("[data-dia]").forEach(b => b.addEventListener("click", () => b.classList.toggle("on")));
      f.querySelector("[data-cancelar]").addEventListener("click", () => fecharGaveta());
      f.querySelector("[data-apagar]")?.addEventListener("click", async () => {
        const r = await window.nx.rpc("habitos.delete", { id: base.id });
        if (r.cancelado) return;
        fecharGaveta(); showToast("Hábito apagado."); carregarHoje();
      });
      f.addEventListener("submit", async (e) => {
        e.preventDefault();
        const d = [...f.querySelectorAll("[data-dia].on")].map(b => Number(b.dataset.dia));
        const r = await window.nx.rpc("habitos.save", { id: base.id, nome: f.nome.value, dias: d, horaLembrete: f.hora.value || undefined, folgasPorSemana: Number(f.folgas.value) });
        if (r.error) { showToast(r.error, true); return; }
        fecharGaveta(); showToast(base.id ? "Hábito salvo." : "Hábito criado."); carregarHoje();
      });
    },
  });
}

function formMeta(base = {}) {
  abrirGaveta({
    titulo: base.id ? "Editar meta" : "Nova meta", icone: "star", classe: "gaveta-pc",
    html: `<form class="rot-form" id="hoje-form-meta">
      <label>Meta<input type="text" name="titulo" value="${escHtml(base.titulo ?? "")}" placeholder="Ex.: Ler livros, Guardar para a viagem" required autocomplete="off" maxlength="60"></label>
      <label>Alvo<input type="number" name="alvo" min="1" step="any" value="${base.alvo ?? 10}" style="width:140px" required></label>
      <label>Unidade<small>Opcional: livros, km, reais…</small><input type="text" name="unidade" value="${escHtml(base.unidade ?? "")}" maxlength="16" autocomplete="off"></label>
      <label>Prazo<small>Opcional.</small><input type="date" name="prazo" value="${escHtml(base.prazo ?? "")}"></label>
      <div class="home-acoes">
        <button type="submit" class="principal">${ico("check", "ico-sm")}<span>${base.id ? "Salvar" : "Criar meta"}</span></button>
        ${base.id ? `<button type="button" data-apagar="1">${ico("trash", "ico-sm")}<span>Apagar</span></button>` : ""}
        <button type="button" data-cancelar="1">${ico("x", "ico-sm")}<span>Cancelar</span></button>
      </div>
    </form>`,
    aoAbrir: (corpo) => {
      const f = corpo.querySelector("form");
      f.querySelector("[data-cancelar]").addEventListener("click", () => fecharGaveta());
      f.querySelector("[data-apagar]")?.addEventListener("click", async () => {
        const r = await window.nx.rpc("metas.delete", { id: base.id });
        if (r.cancelado) return;
        fecharGaveta(); showToast("Meta apagada."); carregarHoje();
      });
      f.addEventListener("submit", async (e) => {
        e.preventDefault();
        const r = await window.nx.rpc("metas.save", { id: base.id, titulo: f.titulo.value, alvo: Number(f.alvo.value), unidade: f.unidade.value, prazo: f.prazo.value || undefined });
        if (r.error) { showToast(r.error, true); return; }
        fecharGaveta(); showToast(base.id ? "Meta salva." : "Meta criada."); carregarHoje();
      });
    },
  });
}

/**
 * Todos os hábitos e metas (revisão de 07/10): a aba só mostra os que valem HOJE e as metas
 * em andamento — sem isto, um hábito de seg/qua/sex não dava para editar na terça, e meta
 * concluída não dava para apagar.
 */
async function gerenciarHabitos() {
  const r = await window.nx.rpc("habitos.list");
  const hs = r.result?.habitos ?? [], ms = r.result?.metas ?? [];
  hojeTodosHabitos = hs; hojeTodasMetas = ms;
  abrirGaveta({
    titulo: "Hábitos e metas", icone: "list", classe: "gaveta-pc",
    html: `<div class="hoje-gerenciar">
      <h4>Hábitos</h4>${hs.length ? hs.map(h => `<button data-g-habito="${escHtml(h.id)}">${ico("check", "ico-sm")}<span>${escHtml(h.nome)}</span><small>${h.dias.length ? h.dias.map(d => DIAS_LONGOS[d]).join(", ") : "todo dia"} · 🔥${h.sequencia}</small></button>`).join("") : '<p class="hoje-vazio">Nenhum hábito.</p>'}
      <h4>Metas</h4>${ms.length ? ms.map(m => `<button data-g-meta="${escHtml(m.id)}">${ico("star", "ico-sm")}<span>${escHtml(m.titulo)}</span><small>${m.progresso}/${m.alvo}${m.concluidaEm ? " · concluída" : ""}</small></button>`).join("") : '<p class="hoje-vazio">Nenhuma meta.</p>'}
    </div>`,
    aoAbrir: (corpo, signal) => corpo.addEventListener("click", (e) => {
      const bh = e.target.closest("[data-g-habito]");
      if (bh) { formHabito(hojeTodosHabitos.find(x => x.id === bh.dataset.gHabito) ?? {}); return; }
      const bm = e.target.closest("[data-g-meta]");
      if (bm) formMeta(hojeTodasMetas.find(x => x.id === bm.dataset.gMeta) ?? {});
    }, { signal }),
  });
}

let hojeTodosHabitos = [], hojeTodasMetas = [];

function climaCurto(c) {
  const desc = c.descricao ? c.descricao.charAt(0).toLowerCase() + c.descricao.slice(1) : "";
  return [`${Math.round(c.temperatura)}°`, desc, `máx ${Math.round(c.max)}°`, c.chuvaHoje ? "leve guarda-chuva" : ""].filter(Boolean).join(" · ");
}

function desenharHabitosChips(habitos) {
  const hs = habitos.filter(h => h.valeHoje !== false);
  if (!hs.length) return "";
  // O ícone do hábito às vezes é nome de ícone ("check"), não emoji: aí não aparece.
  const emoji = (i) => (i && !/^[a-z0-9-]+$/i.test(i) ? desenhoDoEmoji(i, 20) : "");
  return hs.map(h => `<button class="hoje-chip${h.feitoHoje ? " feito" : ""}" data-hoje-marcar="${escHtml(h.id)}" data-feito="${h.feitoHoje ? "1" : ""}" aria-pressed="${h.feitoHoje}" title="${h.feitoHoje ? "Desmarcar" : "Marcar como feito"} · segure Shift para editar">${emoji(h.icone)}${escHtml(h.nome)}${h.sequencia > 1 ? `${desenhoDoEmoji("🔥", 17)}${h.sequencia}` : ""}</button>`).join("")
    + `<button class="hoje-chip fantasma" data-hoje-gerenciar="1" title="Todos os hábitos e metas">${ico("plus", "ico-sm")}</button>`;
}

function desenharTarefasDeHoje(tarefas, temOutros) {
  const agora = Date.now();
  const hoje = (tarefas ?? []).filter(t => !t.feita && t.prazo && (ehHojeMs(t.prazo) || t.prazo < agora));
  if (!hoje.length) return temOutros ? "" : `<div class="hoje-vazio">Nada marcado para hoje.</div>`;
  return hoje.map(t => `
    <div class="hoje-tarefa${t.prazo < agora ? " atrasada" : ""}">
      <button class="hoje-check" data-tarefa-check="${escHtml(t.id)}" title="Concluir" aria-pressed="false">${ico("check", "ico-sm")}</button>
      <div class="hoje-tarefa-meio"><div class="hoje-tarefa-texto">${escHtml(t.texto)}</div></div>
      <span class="hoje-tarefa-quando">${t.prazo < agora ? "atrasada · " : ""}${quandoTarefa(t.prazo)}</span>
    </div>`).join("");
}

// 20/12 (Fase 3): os prazos da ETEC (atrasados, hoje, amanhã) e os blocos do estudo do dia,
// marcáveis aqui. Tocar no nome do bloco leva à aba Estudo.
function desenharEtecDoDia(etec) {
  const itens = etec?.itens ?? [];
  if (!itens.length) return "";
  const agora = Date.now();
  return `<div class="hoje-sub">ETEC</div>` + itens.map(i => `
    <div class="hoje-tarefa${i.feito ? " feita" : i.prazo < agora ? " atrasada" : ""}">
      <button class="hoje-check" data-etec-check="${escHtml(i.item)}" data-feito="${i.feito ? "1" : ""}" title="${i.feito ? "Desmarcar" : "Entreguei"}" aria-pressed="${i.feito}">${ico("check", "ico-sm")}</button>
      <div class="hoje-tarefa-meio"><div class="hoje-tarefa-texto">${escHtml(i.titulo)}</div></div>
      <span class="hoje-tarefa-quando">${i.materia ? `${escHtml(i.materia)} · ` : ""}${!i.feito && i.prazo < agora ? "atrasada · " : ""}${quandoTarefa(i.prazo)}</span>
    </div>`).join("");
}

function desenharEstudoDoDia(blocos) {
  if (!blocos?.length) return "";
  return `<div class="hoje-sub">Estudo</div>` + blocos.map(b => `
    <div class="hoje-tarefa${b.feito ? " feita" : ""}">
      <button class="hoje-check" data-estudo-bloco="${escHtml(b.id)}" data-feito="${b.feito ? "1" : ""}" title="${b.feito ? "Desmarcar" : "Feito"}" aria-pressed="${b.feito}">${ico("check", "ico-sm")}</button>
      <button class="hoje-tarefa-meio hoje-ir-estudo" data-hoje-ir-estudo="1" title="Abrir na aba Estudo"><div class="hoje-tarefa-texto">${escHtml(b.titulo)}</div></button>
    </div>`).join("");
}

// 20/12 (Fase 4): o treino da vez — marcar feito aqui; o nome abre a Academia.
function desenharTreinoDoDia(t) {
  if (!t) return "";
  const daFicha = acad.copia?.treinos.find((x) => x.id === t.id);
  return `<div class="hoje-sub">Academia</div>
    <div class="hoje-tarefa${t.feito ? " feita" : ""}">
      <button class="hoje-check" data-treino-check="${escHtml(t.id)}" data-feito="${t.feito ? "1" : ""}" title="${t.feito ? "Desmarcar" : "Treinei"}" aria-pressed="${t.feito}">${ico("check", "ico-sm")}</button>
      <button class="hoje-tarefa-meio hoje-ir-estudo" data-hoje-academia="1" title="Abrir a academia">${daFicha ? acadParteDoTreino(daFicha) : acadParte(T.parteDoTexto(t.nome))}<div class="hoje-tarefa-texto">${escHtml(t.nome)}</div></button>
      <span class="hoje-tarefa-quando">${t.sessao ? `treinando desde ${new Date(t.sessao.inicio).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}` : `${t.exercicios} exercício${t.exercicios === 1 ? "" : "s"}`}</span>
    </div>`;
}

// 26/12: "Montar meu dia" põe hora em cada coisa de hoje; "Fechar o dia" leva o que ficou para amanhã.
const dadosDoDia = (p) => ({ tarefas: p.tarefas ?? [], escola: p.paraHoje?.etec?.itens ?? [], estudo: p.paraHoje?.estudo ?? [], treino: p.paraHoje?.treino ?? null, jogo: p.paraHoje?.jogo ?? null });
const ICONE_DO_BLOCO = { escola: "book", estudo: "book-open", treino: "activity", tarefa: "check-square", jogo: "gamepad" };

/** O estado de um bloco vem de onde ele nasceu; null = já não é de hoje (apagado ou foi para outro dia). */
function blocoDoDia(b, d) {
  const e = NxDia.estadoDoBloco(b, d), nome = { escola: "etec-check", estudo: "estudo-bloco", treino: "treino-check", tarefa: "tarefa-check" }[b.tipo];
  return e && { feito: e.feito, atributo: nome ? `data-${nome}="${escHtml(e.id)}" data-feito="${e.feito ? "1" : ""}"` : "" };
}

function desenharMeuDia(p, d) {
  return (p.meuDia?.blocos ?? []).map((b) => {
    const e = blocoDoDia(b, d);
    return !e ? "" : `
    <div class="hoje-tarefa hoje-bloco-do-dia${e.feito ? " feita" : ""}">
      <span class="hoje-hora">${escHtml(b.hora)}</span>
      ${b.tipo === "jogo" ? "<i></i>" : `<button class="hoje-check" ${e.atributo} title="${e.feito ? "Desmarcar" : "Feito"}" aria-pressed="${e.feito}">${ico("check", "ico-sm")}</button>`}
      <div class="hoje-tarefa-meio"><div class="hoje-tarefa-texto">${escHtml(b.titulo)}</div></div>
      ${ico(ICONE_DO_BLOCO[b.tipo], "ico-sm")}
    </div>`;
  }).join("");
}

async function guardarDia(blocos) {
  const r = await window.nx.rpc("hoje.guardarDia", { dia: new Date().toLocaleDateString("sv-SE"), blocos });
  if (r.error) showToast(r.error, true);
  carregarHoje();
}
async function fecharODia() {
  const ts = NxDia.sobrouHoje(painelHoje?.tarefas ?? []);
  let n = 0;
  for (const t of ts) if (!(await window.nx.rpc("tarefas.adiar", { id: t.id, para: "amanha" })).error) n++;
  showToast(n === ts.length ? `${n === 1 ? "Uma tarefa foi" : `${n} tarefas foram`} para amanhã.` : `${ts.length - n} não deu para levar. Abra as tarefas e mude o dia.`, n !== ts.length);
  guardarDia([]);
}

const ICONE_NOTADO = { mensagem: "message-circle", plano: "calendar", pc: "monitor", retomar: "sparkles", memoria: "bookmark" };
function desenharNotados() {
  const sec = document.getElementById("hoje-notou-sec");
  if (!sec) return;
  sec.hidden = !notadosHoje.length;
  document.getElementById("hoje-notou").innerHTML = notadosHoje.map(n => `
    <div class="hoje-notado" data-notado="${escHtml(n.id)}">
      <span class="hoje-notado-ico">${ico(ICONE_NOTADO[n.tipo] ?? "bell", "ico-sm")}</span>
      <div class="hoje-notado-meio">
        <b>${escHtml(n.titulo)}</b>
        <p>${escHtml(n.texto)}</p>
        ${n.tipo === "retomar" ? `<button class="hoje-acao principal" data-notado-agir="${escHtml(n.id)}">Contar</button>` : n.acao ? `<button class="hoje-acao principal" data-notado-agir="${escHtml(n.id)}">${escHtml(n.acao.rotulo)}</button>` : ""}
      </div>
      <button class="hoje-tarefa-x" data-notado-dispensar="${escHtml(n.id)}" title="Dispensar">${ico("x", "ico-sm")}</button>
    </div>`).join("");
}

function desenharPlanos() {
  const caixa = document.getElementById("hoje-planos");
  if (!caixa) return;
  if (!planosHoje.length) {
    caixa.innerHTML = `<div class="hoje-vazio">Diga à Ely o que você quer fazer — "quero ver os filmes do Tim Burton", "comprar o material de matemática" — e ela monta aqui, com tudo.</div>`;
    return;
  }
  caixa.innerHTML = planosHoje.map(p => {
    const feitos = p.itens.filter(i => i.feito).length, total = p.itens.length;
    const prox = p.itens.find(i => !i.feito);
    return `<button class="hoje-plano" data-plano-abrir="${escHtml(p.id)}">
      ${desenhoDoEmoji(p.emoji, 40)}
      <span class="hoje-plano-meio">
        <span class="hoje-plano-topo"><b>${escHtml(p.titulo)}</b><small>${total ? `${feitos}/${total}` : ""}</small></span>
        <span class="hoje-plano-trilho"><i style="width:${total ? Math.round(feitos / total * 100) : 0}%"></i></span>
        <small>${p.pendente ? "Fichas a caminho…" : prox ? `Próximo: ${escHtml(prox.titulo)}` : "Completo"}${p.lembrete ? ` · às ${escHtml(p.lembrete.hora)}` : ""}</small>
      </span>
    </button>`;
  }).join("");
}

/** Um plano aberto: as fichas, marcar o que fez, tirar item, lembrete e apagar. */
function abrirPlano(id) {
  const p = planosHoje.find(x => x.id === id);
  if (!p) return;
  const ETIQUETAS = new Set(["Ano", "Gênero", "Nota", "Duração", "Temporadas", "Páginas", "Quantidade", "Matéria", "Tempo estimado"]);
  const itemHtml = (i) => {
    const campos = Object.entries(i.campos ?? {});
    return `<div class="plano-item${i.feito ? " feito" : ""}">
      <button class="hoje-check" data-pi-marcar="${escHtml(i.id)}" aria-pressed="${i.feito}" title="${i.feito ? "Desmarcar" : "Marcar"}">${ico("check", "ico-sm")}</button>
      <details>
        <summary><b>${escHtml(i.titulo)}</b>${campos.filter(([k]) => ETIQUETAS.has(k)).map(([k, v]) => `<span class="plano-etq">${k === "Nota" ? "★ " : ""}${escHtml(v)}</span>`).join("")}</summary>
        ${i.resumo ? `<p>${escHtml(i.resumo)}</p>` : ""}
        ${campos.filter(([k]) => !ETIQUETAS.has(k)).map(([k, v]) => `<div class="plano-campo"><b>${escHtml(k)}:</b> ${escHtml(v)}</div>`).join("")}
        ${i.link ? `<a href="${escHtml(i.link)}" target="_blank" rel="noopener">Abrir</a>` : ""}
      </details>
      <button class="hoje-tarefa-x" data-pi-tirar="${escHtml(i.id)}" title="Tirar do plano">${ico("x", "ico-sm")}</button>
    </div>`;
  };
  abrirGaveta({
    titulo: p.titulo, icone: "list", classe: "gaveta-pc",
    html: `<div class="plano-aberto">
      ${p.descricao ? `<p class="hoje-vazio">${escHtml(p.descricao)}</p>` : ""}
      <div class="plano-lembrete"><label>${ico("bell", "ico-sm")} Lembrete com o próximo item <input type="time" name="hora" value="${escHtml(p.lembrete?.hora ?? "")}"></label><button class="hoje-acao" data-plano-lembrete="1">Salvar</button></div>
      <div class="plano-itens">${p.itens.map(itemHtml).join("")}</div>
      <div class="home-acoes"><button data-plano-pedir="1">${ico("message-circle", "ico-sm")}<span>Pedir à Ely</span></button><button data-plano-apagar="1">${ico("trash", "ico-sm")}<span>Apagar o plano</span></button></div>
    </div>`,
    aoAbrir: (corpo, signal) => corpo.addEventListener("click", async (e) => {
      const alvo = (sel) => e.target.closest(sel);
      const m = alvo("[data-pi-marcar]");
      if (m) {
        const it = p.itens.find(x => x.id === m.dataset.piMarcar);
        const r = await window.nx.rpc("planos.marcar", { plano: p.id, item: it.id, feito: !it.feito });
        if (r.error) { showToast(r.error, true); return; }
        if (!it.feito) estourar(m);
        Object.assign(p, r.result.plano);
        m.closest(".plano-item").outerHTML = itemHtml(p.itens.find(x => x.id === it.id));
        desenharPlanos();
        return;
      }
      const t = alvo("[data-pi-tirar]");
      if (t) {
        const r = await window.nx.rpc("planos.removerItem", { plano: p.id, item: t.dataset.piTirar });
        if (r.error) { showToast(r.error, true); return; }
        Object.assign(p, r.result.plano); t.closest(".plano-item").remove(); desenharPlanos();
        return;
      }
      if (alvo("[data-plano-lembrete]")) {
        const hora = corpo.querySelector("input[name=hora]").value;
        const r = await window.nx.rpc("planos.editar", { id: p.id, lembrete: hora ? { hora, dias: [] } : null });
        if (r.error) { showToast(r.error, true); return; }
        Object.assign(p, r.result.plano); desenharPlanos(); showToast(hora ? `Lembro às ${hora}, com o próximo item.` : "Sem lembrete.");
        return;
      }
      if (alvo("[data-plano-pedir]")) {
        fecharGaveta(); switchView("chat"); switchChatMode("ai");
        const campo = document.getElementById("cmd-input");
        if (campo) { campo.value = `no plano ${p.titulo}, `; campo.focus(); }
        return;
      }
      if (alvo("[data-plano-apagar]")) {
        if (!confirm(`Apagar o plano "${p.titulo}"?`)) return;
        const r = await window.nx.rpc("planos.apagar", { id: p.id });
        if (r.error) { showToast(r.error, true); return; }
        fecharGaveta(); carregarHoje();
      }
    }, { signal }),
  });
}

function novoPlano() {
  const TIPOS = [["filmes", "🎬", "Filmes"], ["series", "📺", "Séries"], ["livros", "📚", "Livros"], ["compras", "🛒", "Compras"], ["estudo", "📝", "Estudo"], ["trabalho", "💼", "Trabalho"], ["geral", "✨", "Outro"]];
  abrirGaveta({
    titulo: "Novo plano", icone: "plus", classe: "gaveta-pc",
    html: `<form class="rot-form">
      <label>O que você quer?<textarea name="pedido" maxlength="600" required placeholder='Ex.: ver os filmes do Tim Burton, já vi o Edward e a Fantástica Fábrica'></textarea></label>
      <fieldset class="plano-tipos"><legend>Tipo</legend>${TIPOS.map(([v, e, r], i) => `<label><input type="radio" name="tipo" value="${v}"${i ? "" : " checked"}>${desenhoDoEmoji(e, 26)}<span>${r}</span></label>`).join("")}</fieldset>
      <label>Lembrete todo dia às<small>Opcional — a Ely avisa com o próximo item.</small><input type="time" name="hora"></label>
      <div class="home-acoes"><button type="submit" class="principal">${ico("check", "ico-sm")}<span>Criar</span></button></div>
    </form>`,
    aoAbrir: (corpo) => {
      const f = corpo.querySelector("form");
      f.pedido.focus();
      f.addEventListener("submit", async (e) => {
        e.preventDefault();
        const botao = f.querySelector("[type=submit]");
        botao.disabled = true; botao.querySelector("span").textContent = "A Ely está montando as fichas…";
        const r = await window.nx.rpc("planos.criar", { pedido: f.pedido.value.trim(), tipo: f.tipo.value, ...(f.hora.value ? { hora: f.hora.value } : {}) });
        if (r.error) { showToast(r.error, true); botao.disabled = false; botao.querySelector("span").textContent = "Criar"; return; }
        fecharGaveta(); showToast(r.result.mensagem);
        planosHoje = r.result.planos; desenharPlanos();
        if (planosHoje[0]) abrirPlano(planosHoje[0].id);
      });
    },
  });
}

function horasDoClima(horas) {
  return (horas ?? []).slice(0, 3).map(h => `${h.hora}h ${h.chuva ? "☔ " : ""}${Math.round(h.temp)}°`);
}

/** O que ainda vem hoje, com hora: lembretes, automações e o lembrete dos planos. */
function proximosDeHoje(p) {
  const agora = Date.now(), hoje = new Date();
  const lista = [];
  for (const l of p.lembretes ?? []) if (ehHojeMs(l.em)) lista.push({ em: l.em, texto: l.texto, ico: "bell" });
  for (const r of p.rotinasHoje ?? []) lista.push({ em: r.em, texto: r.nome, ico: "repeat" });
  for (const pl of planosHoje) {
    if (pl.arquivado || !pl.lembrete || !pl.itens.some(i => !i.feito)) continue;
    if (pl.lembrete.dias.length && !pl.lembrete.dias.includes(hoje.getDay())) continue;
    const [h, m] = pl.lembrete.hora.split(":").map(Number);
    const em = new Date(hoje); em.setHours(h, m, 0, 0);
    lista.push({ em: em.getTime(), texto: `${pl.emoji} ${pl.titulo}`, ico: "calendar" });
  }
  return lista.filter(x => x.em >= agora - 600_000 && ehHojeMs(x.em)).sort((a, b) => a.em - b.em).slice(0, 6);
}

function desenharExtrasHoje() {
  const el = hojeEl();
  if (!el || !painelHoje) return;
  el.querySelector("#hoje-horas").innerHTML = horasDoClima(climaHoje?.horas).map(h => `<span>${escHtml(h)}</span>`).join("");
  el.querySelector("#hoje-proximos").innerHTML = proximosDeHoje(painelHoje).map(x =>
    `<div class="hoje-linha"><span class="hoje-hora">${hojeHoraCurta(x.em)}</span>${ico(x.ico, "ico-sm")}<span>${escHtml(x.texto)}</span></div>`).join("");
  const mus = el.querySelector("#hoje-musica");
  mus.hidden = !musicaHoje;
  mus.innerHTML = musicaHoje ? `<button class="hoje-musica-play" data-hoje-play="1" aria-label="${musicaHoje.isPlaying ? "Pausar" : "Tocar"}">${ico(musicaHoje.isPlaying ? "pause" : "play", "ico-sm")}</button>
    <div><b>${escHtml(musicaHoje.track)}</b><small>${escHtml(musicaHoje.artist ?? "")}</small></div>` : "";
  const at = el.querySelector("#hoje-atalhos-sec");
  at.hidden = !presetsHoje.length;
  el.querySelector("#hoje-atalhos").innerHTML = presetsHoje.map(p => `<button data-hoje-preset="${escHtml(p.name)}"><span>${escHtml(p.icon || "⚡")}</span>${escHtml(p.name.charAt(0).toUpperCase() + p.name.slice(1))}</button>`).join("");
  const fez = (painelHoje.atividade ?? []).slice(0, 3);
  el.querySelector("#hoje-fez-sec").hidden = !fez.length;
  el.querySelector("#hoje-fez").innerHTML = fez.map(a => `<div class="hoje-linha"><span class="hoje-hora">${hojeHoraCurta(a.em)}</span><span>${escHtml(a.texto)}</span></div>`).join("");
}

// 20/12: Escola — menções e faltas do NSA e o próximo prazo do Classroom (as atividades em si
// estão no plano ETEC logo acima). Só aparece com Classroom ou NSA ligado; lê só no Atualizar.
let escolaHoje = null;
function desenharEscolaHoje() {
  const sec = hojeEl()?.querySelector("#hoje-escola-sec");
  if (!sec) return;
  const e = escolaHoje;
  sec.hidden = !(e?.classroom?.conectado || e?.nsa?.entrou);
  if (sec.hidden) return;
  const prox = e.classroom.pendentes?.[0];
  const ms = e.nsa.materias ?? [];
  const alerta = ms.filter(m => m.mencoes.at(-1) === "I" || (m.cabem ?? 99) <= 2);
  sec.querySelector("#hoje-escola").innerHTML = [
    prox ? `<div class="hoje-linha">${ico("clock", "ico-sm")}<span>Próxima entrega: <b>${escHtml(prox.titulo)}</b> · ${escHtml(prox.materia)} · ${escHtml(prox.quando)}${e.classroom.pendentes.length > 1 ? ` <small>(+${e.classroom.pendentes.length - 1})</small>` : ""}</span></div>` : e.classroom.conectado && e.classroom.lidoEm ? `<div class="hoje-linha">${ico("check", "ico-sm")}<span>Nada pendente no Classroom.</span></div>` : "",
    ms.length ? `<div class="hoje-habitos-chips">${ms.map(m => `<span class="hoje-chip${alerta.includes(m) ? " hoje-chip-alerta" : ""}" title="${escHtml(`${m.faltas ?? "?"} falta(s)${m.cabem !== null && m.cabem !== undefined ? ` · cabem mais ${m.cabem}` : ""}`)}">${escHtml(m.nome)} <b>${escHtml(m.mencoes.at(-1) ?? "—")}</b></span>`).join("")}</div>` : "",
    alerta.length ? `<div class="hoje-linha">${ico("alert", "ico-sm")}<span>Atenção em ${escHtml(alerta.map(m => m.nome).join(", "))}.</span></div>` : "",
    !prox && !ms.length && !e.classroom.lidoEm && !e.nsa.lidoEm ? `<div class="hoje-vazio">Toque em Atualizar para ler o Classroom e o NSA.</div>` : "",
  ].join("");
}

function desenharHoje() {
  const el = hojeEl();
  if (!el || !painelHoje) return;
  const p = painelHoje;
  el.querySelector("#hoje-saudacao").textContent = p.saudacao;
  el.querySelector("#hoje-data").textContent = p.data;
  el.querySelector("#hoje-clima-linha").textContent = p.clima ? climaCurto(p.clima) : "";
  // O que já está no dia montado não se repete nas listas de baixo.
  const d = dadosDoDia(p), noDia = new Set((p.meuDia?.blocos ?? []).map(b => b.ref)), montado = noDia.size > 0;
  const etec = p.paraHoje?.etec && { ...p.paraHoje.etec, itens: d.escola.filter(i => !noDia.has(`escola:${i.item}`)) }, estudoDia = d.estudo.filter(b => !noDia.has(`estudo:${b.id}`));
  const treinoDia = d.treino && !noDia.has(`treino:${d.treino.id}`) ? d.treino : null;
  el.querySelector("#hoje-meu-dia").innerHTML = desenharMeuDia(p, d);
  el.querySelector("#hoje-desmontar").hidden = !montado;
  const botao = NxDia.botaoDoDia(d, montado), sobrou = NxDia.sobrouHoje(d.tarefas).length, bd = el.querySelector("#hoje-dia-botao");
  bd.hidden = !botao; bd.dataset.dia = botao ?? "";
  bd.innerHTML = botao === "fechar" ? `${ico("moon")}<span>Fechar o dia<small>${sobrou === 1 ? "Uma tarefa vai" : `${sobrou} tarefas vão`} para amanhã</small></span>` : `${ico("calendar")}<span>Montar meu dia</span>`;
  el.querySelector("#hoje-tarefas").innerHTML = desenharTarefasDeHoje(d.tarefas.filter(t => !noDia.has(`tarefa:${t.id}`)), montado || !!etec?.itens.length || estudoDia.length > 0 || !!treinoDia);
  el.querySelector("#hoje-treino-dia").innerHTML = desenharTreinoDoDia(treinoDia);
  el.querySelector("#hoje-academia").hidden = !!d.treino;
  el.querySelector("#hoje-etec-dia").innerHTML = desenharEtecDoDia(etec);
  el.querySelector("#hoje-estudo-dia").innerHTML = desenharEstudoDoDia(estudoDia);
  el.querySelector("#hoje-agenda").innerHTML = desenharAgendaHoje(p);
  el.querySelector("#hoje-habitos").innerHTML = desenharHabitosChips(p.habitos);
  el.querySelector("#hoje-revisao").hidden = ![0, 6].includes(new Date().getDay());
  desenharNotados();
  desenharPlanos();
  desenharEscolaHoje();
  desenharExtrasHoje();
}

async function carregarHoje() {
  // Volta à aba (08/10): o último painel aparece na hora e o novo chega por trás.
  if (painelHoje) desenharHoje();
  const [pa, pl, no] = await Promise.all([window.nx.rpc("hoje.painel"), window.nx.rpc("planos.listar"), window.nx.rpc("presenca.agora")].map(x => x.catch(() => ({}))));
  if (pa.result) painelHoje = pa.result;
  if (pl.result) planosHoje = pl.result.planos;
  if (no.result) notadosHoje = no.result.notados;
  desenharHoje();
  if (!painelHoje) desenharPlanos();
  if (!painelHoje && hojeEl()) hojeEl().querySelector("#hoje-tarefas").innerHTML = `<div class="u u-vazio">${uDesenho("prancheta", 76)}Não consegui abrir o seu dia.<button class="u-btn acao" data-hoje-de-novo="1">Tentar de novo</button></div>`;
  // O resto chega por trás, cada um por si.
  window.nx.rpc("escola.status").then(r => { escolaHoje = r.result ?? null; desenharEscolaHoje(); }).catch(() => {});
  window.nx.rpc("weather.now").then(r => { climaHoje = r.result && typeof r.result.temperatura === "number" ? r.result : null; desenharExtrasHoje(); }).catch(() => {});
  window.nx.rpc("presets.list").then(r => { presetsHoje = r.result?.presets ?? []; desenharExtrasHoje(); }).catch(() => {});
  window.nx.rpc("spotify.nowPlaying").then(r => { musicaHoje = r.result?.nowPlaying?.track ? r.result.nowPlaying : null; desenharExtrasHoje(); }).catch(() => {});
  // Os timers contam ao vivo enquanto a aba está aberta; fora dela, o tique para.
  clearInterval(tiqueHoje);
  tiqueHoje = setInterval(() => {
    if (document.getElementById("layout")?.dataset.view !== "hoje") { clearInterval(tiqueHoje); return; }
    hojeEl()?.querySelectorAll("[data-fim]").forEach(b => { b.textContent = hojeRestante(Number(b.dataset.fim)); });
  }, 1000);
}

hojeEl()?.addEventListener("click", async (e) => {
  const alvo = (sel) => e.target.closest(sel);
  if (alvo("[data-hoje-de-novo]")) { carregarHoje(); return; }
  const marcar = alvo("[data-hoje-marcar]");
  if (marcar) {
    if (e.shiftKey) { formHabito(painelHoje?.habitos.find(h => h.id === marcar.dataset.hojeMarcar) ?? {}); return; }
    marcar.disabled = true;
    const r = await window.nx.rpc("habitos.marcar", { id: marcar.dataset.hojeMarcar, feito: !marcar.dataset.feito });
    if (r.error) showToast(r.error, true);
    else if (!marcar.dataset.feito) {
      showToast(`${r.result.habito.nome}: ${r.result.habito.sequencia} 🔥`);
      estourar(marcar);
      const hs = (painelHoje?.habitos ?? []).filter(h => h.valeHoje !== false);
      if (hs.length > 1 && hs.every(h => h.feitoHoje || h.id === marcar.dataset.hojeMarcar)) setTimeout(fogos, 250);
    }
    carregarHoje();
    return;
  }
  const ec = alvo("[data-etec-check]");
  if (ec) {
    const plano = painelHoje?.paraHoje?.etec?.plano;
    if (!plano) return;
    ec.disabled = true;
    const r = await window.nx.rpc("planos.marcar", { plano, item: ec.dataset.etecCheck, feito: !ec.dataset.feito });
    if (r.error) showToast(r.error, true); else if (!ec.dataset.feito) estourar(ec);
    carregarHoje();
    return;
  }
  const eb = alvo("[data-estudo-bloco]");
  if (eb) {
    eb.disabled = true;
    const r = await window.nx.rpc("estudo.marcar", { bloco: eb.dataset.estudoBloco, feito: !eb.dataset.feito });
    if (r.error) showToast(r.error, true); else if (!eb.dataset.feito) estourar(eb);
    carregarHoje();
    return;
  }
  if (alvo("[data-hoje-ir-estudo]")) { switchView("estudo"); return; }
  const tr = alvo("[data-treino-check]");
  if (tr) {
    tr.disabled = true;
    const r = await window.nx.rpc("treinos.marcar", { id: tr.dataset.treinoCheck, feito: !tr.dataset.feito });
    if (r.error) showToast(r.error, true); else if (!tr.dataset.feito) estourar(tr);
    carregarHoje();
    return;
  }
  if (alvo("[data-hoje-academia]")) { abrirAcademia(); return; }
  const dia = alvo("#hoje-dia-botao");
  if (dia) { dia.disabled = true; await (dia.dataset.dia === "fechar" ? fecharODia() : guardarDia(NxDia.montarDia(dadosDoDia(painelHoje)))); dia.disabled = false; return; }
  if (alvo("[data-dia-desmontar]")) { guardarDia([]); return; }
  const esc = alvo("[data-hoje-escola]");
  if (esc) {
    esc.disabled = true;
    showToast("Lendo o Classroom e o NSA…");
    const r = (await window.nx.rpc("escola.atualizar")).result ?? {};
    const erros = [r.erroClassroom && escolaHoje?.classroom?.conectado ? `Classroom: ${r.erroClassroom}` : "", r.erroNsa && escolaHoje?.nsa?.entrou ? `NSA: ${r.erroNsa}` : ""].filter(Boolean);
    showToast(erros.length ? erros.join(" · ") : r.classroom?.novas ? `${r.classroom.novas} atividade(s) nova(s) no plano ETEC.` : "Atualizado.", erros.length > 0);
    esc.disabled = false;
    carregarHoje();
    return;
  }
  const tc = alvo("[data-tarefa-check]");
  if (tc) {
    const t = painelHoje?.tarefas.find(x => x.id === tc.dataset.tarefaCheck);
    if (t?.feita) { const r = await window.nx.rpc("tarefas.reabrir", { id: t.id }); if (r.error) showToast(r.error, true); carregarHoje(); }
    else if (t) concluirTarefaComRessalva(t);
    return;
  }
  if (alvo("[data-hoje-gerenciar]")) { gerenciarHabitos(); return; }
  if (alvo("[data-hoje-play]")) {
    if (musicaHoje) { musicaHoje.isPlaying = !musicaHoje.isPlaying; desenharExtrasHoje(); }
    void window.nx.rpc("media.control", { operation: "play" });
    return;
  }
  const pr = alvo("[data-hoje-preset]");
  if (pr) {
    const r = await window.nx.rpc("presets.run", { name: pr.dataset.hojePreset });
    showToast(r.error ?? r.result?.reply ?? "Pronto.", !!r.error);
    return;
  }
  if (alvo("[data-hoje-novo-plano]")) { novoPlano(); return; }
  const pa = alvo("[data-plano-abrir]");
  if (pa) { abrirPlano(pa.dataset.planoAbrir); return; }
  if (alvo("[data-hoje-rotinas]")) { switchView("rotinas"); return; }
  if (alvo("#hoje-revisao")) { abrirRevisaoSemana(); return; }
  const nd = alvo("[data-notado-dispensar]");
  if (nd) {
    const id = nd.dataset.notadoDispensar;
    notadosHoje = notadosHoje.filter(n => n.id !== id); desenharNotados();
    void window.nx.rpc("presenca.dispensar", { id });
    return;
  }
  const na = alvo("[data-notado-agir]");
  if (na) {
    const n = notadosHoje.find(x => x.id === na.dataset.notadoAgir);
    if (!n) return;
    notadosHoje = notadosHoje.filter(x => x.id !== n.id); desenharNotados();
    if (n.tipo === "retomar") {
      const r = await window.nx.rpc("acompanhamento.abrir", { id: n.id.replace(/^r:/, "") });
      switchView("chat"); switchChatMode("ai");
      addBubble("reply", r.result?.pergunta ?? n.texto);
      document.getElementById("cmd-input")?.focus();
      return;
    }
    void window.nx.rpc("presenca.dispensar", { id: n.id });
    switchView("chat"); switchChatMode("ai");
    window.nx.chatSend(n.acao.pedido);
  }
});

// Nova tarefa: com dia, vira lembrete (16h sem hora; véspera para prova e consulta).
document.getElementById("hoje-nova-tarefa")?.addEventListener("submit", async (e) => {
  e.preventDefault();
  const f = e.currentTarget;
  const texto = f.texto.value.trim();
  if (!texto) return;
  const hora = f.hora.value;
  // Hora sem dia: hoje.
  const dia = f.dia.value || (hora ? new Date().toLocaleDateString("sv-SE") : "");
  const r = await window.nx.rpc("tarefas.criar", { texto, quando: dia ? (hora ? `${dia}T${hora}` : dia) : undefined });
  if (r.error) { showToast(r.error, true); return; }
  f.reset();
  showToast(r.result?.mensagem ?? "Anotado.");
  carregarHoje();
});

