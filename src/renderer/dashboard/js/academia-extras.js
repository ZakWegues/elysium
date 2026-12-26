// dashboard/js/academia-extras.js — 21/12: editar a ficha na tela, a biblioteca de exercícios, as séries
// por músculo e a conta das anilhas. As regras são as do celular (NxTreino, academiaExtras.ts).
// Scripts clássicos: usa `acad`, `T`, `acadRpc`… de academia.js, que carrega antes.

// ── biblioteca ──────────────────────────────────────────────────────────────

/** Escolher um exercício por imagem, nome ou músculo. Devolve o nome, ou null se desistiu. */
function acadBiblioteca(titulo, fora, inicial = "") {
  return new Promise((resolver) => {
    let resposta = null, musculo = inicial; // trocar um exercício já abre no músculo dele
    const cartoes = (texto) => {
      const xs = T.opcoesDeExercicio(acad.copia, texto, musculo, fora), livre = texto.trim();
      return xs.map((o) => `<button class="acad-op" data-nome="${escHtml(o.nome)}">${acadFig(o.nome, o.guia)}<span class="u-cresce"><b>${escHtml(o.nome)}</b><small>${escHtml(o.guia?.primarios.join(", ") ?? "")}${o.meu ? `${o.guia ? " · " : ""}você já faz` : ""}</small></span></button>`).join("")
        + (livre && !xs.some((o) => T.norm(o.nome) === T.norm(livre)) ? `<button class="acad-op" data-nome="${escHtml(livre)}"><span class="acad-fig">${ico("plus")}</span><span class="u-cresce"><b>Usar “${escHtml(livre)}”</b><small>${xs.length ? "com esse nome" : "não está na biblioteca"}</small></span></button>` : "")
        || `<p class="u-leg">Nada com esse músculo.</p>`;
    };
    uFolha({
      titulo, larga: true, aoFechar: () => resolver(resposta),
      html: `<div class="u-campo"><input type="search" maxlength="80" placeholder="Nome ou músculo" autocomplete="off" aria-label="Procurar exercício"></div>
        <div class="u-fila acad-chips">${T.musculosDaBiblioteca(acad.copia).map((m) => `<button class="u-chip" data-m="${escHtml(m)}" aria-pressed="${m === inicial}">${escHtml(m)}</button>`).join("")}</div>
        <div class="acad-ops">${cartoes("")}</div>`,
      aoAbrir: (el, fechar) => {
        const campo = el.querySelector("input"), lista = el.querySelector(".acad-ops");
        const ver = () => { lista.innerHTML = cartoes(campo.value); };
        campo.focus();
        campo.addEventListener("input", ver);
        campo.addEventListener("keydown", (e) => { if (e.key === "Enter" && campo.value.trim()) { e.preventDefault(); lista.querySelector("[data-nome]")?.click(); } });
        el.addEventListener("click", (e) => {
          const m = e.target.closest("[data-m]"), n = e.target.closest("[data-nome]");
          if (m) { musculo = musculo === m.dataset.m ? "" : m.dataset.m; el.querySelectorAll("[data-m]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.m === musculo))); ver(); }
          if (n) { resposta = n.dataset.nome; fechar(); }
        });
      },
    });
  });
}

// ── preferências (barra, anilhas, faixas) ───────────────────────────────────

async function acadPreferir(mudar) {
  const base = T.limparPreferencias(acad.copia?.preferencias), p = T.limparPreferencias(mudar(base));
  if (acad.copia) acad.copia.preferencias = p;
  try { await acadRpc("academia.preferencias", { preferencias: p, base }); } catch (e) { showToast(`Não guardei: ${e.message}`, true); }
}

// ── séries por músculo ──────────────────────────────────────────────────────

/** As barras: cada uma vai até o fim da faixa; o traço marca onde ela começa. Clicar muda a faixa. */
function acadMusculos(lista) {
  const n = T.mostrarNumero;
  return `<div class="acad-musculos">${lista.map((m) => {
    const max = Math.max(m.alvo[1], m.series);
    return `<button class="acad-musculo ${m.estado === "abaixo" ? "" : m.estado === "acima" ? "acima" : "ok"}" data-ac="faixa" data-m="${escHtml(m.musculo)}" title="${m.falta ? `Faltam ${n(m.falta)}` : m.estado === "acima" ? "Passou da faixa" : "Na faixa"}. Clique para mudar a faixa.">
      ${acadParte(T.parteDoTexto(m.musculo))}<span class="nome">${escHtml(m.musculo)}</span><span class="trilho"><i style="width:${(m.series / max) * 100}%"></i><em style="left:${(m.alvo[0] / max) * 100}%"></em></span><span class="u-num"><b>${n(m.series)}</b> / ${m.alvo[0]}–${m.alvo[1]}</span></button>`;
  }).join("")}</div>`;
}

function acadFaixa(musculo) {
  const p = T.limparPreferencias(acad.copia?.preferencias), padrao = T.alvoPadrao(musculo), [de, ate] = p.alvos[musculo] ?? padrao;
  const guardar = (alvo) => acadPreferir((x) => { const alvos = { ...x.alvos }; if (alvo) alvos[musculo] = alvo; else delete alvos[musculo]; return { ...x, alvos }; });
  uFolha({
    titulo: `Faixa de ${musculo}`,
    html: `<form class="u-pilha"><p class="u-leg" style="margin:0">Séries por semana. O músculo principal conta 1 e o que ajuda conta meia; aquecimento não conta.</p>
      <div class="acad-horas"><label class="u-campo">De<input name="de" type="number" min="0" max="40" value="${de}" required></label><label class="u-campo">Até<input name="ate" type="number" min="1" max="40" value="${ate}" required></label></div>
      <div class="pe"><button type="button" class="u-btn fantasma" data-padrao>Padrão (${padrao[0]} a ${padrao[1]})</button><button class="u-btn acao">Guardar</button></div></form>`,
    aoAbrir: (el, fechar) => {
      const f = el.querySelector("form");
      f.de.select();
      f.addEventListener("submit", (e) => { e.preventDefault(); const a = Number(f.de.value), b = Number(f.ate.value); if (a > b) { showToast("O “de” precisa ser menor que o “até”.", true); return; } void guardar([a, b]); fechar(); acadDesenhar(); });
      el.querySelector("[data-padrao]").addEventListener("click", () => { void guardar(null); fechar(); acadDesenhar(); });
    },
  });
}

// ── anilhas ─────────────────────────────────────────────────────────────────

/** Qual anilha pôr de cada lado, com a barra e as anilhas da academia dele. `usar(kg)` põe na série. */
function acadAnilhas(nome, kg, usar) {
  const inicial = kg || T.barraDe(acad.copia?.preferencias, nome) || 20;
  uFolha({
    titulo: "Anilhas",
    html: `<div class="u-fila"><b class="u-cresce">${escHtml(nome)}</b><div class="u-fila acad-peso"><button class="u-ico" data-d="-2.5" aria-label="Menos 2,5 kg">${ico("minus")}</button><input class="u-num" value="${T.mostrarNumero(inicial)}" inputmode="decimal" maxlength="6" aria-label="Peso total em kg"><button class="u-ico" data-d="2.5" aria-label="Mais 2,5 kg">${ico("plus")}</button></div></div><div data-conta class="u-pilha"></div>`,
    aoAbrir: (el, fechar) => {
      const campo = el.querySelector("input"), conta = el.querySelector("[data-conta]"), n = T.mostrarNumero;
      let minhas = false;
      const ver = () => {
        const p = T.limparPreferencias(acad.copia?.preferencias), barra = T.barraDe(p, nome), peso = Math.min(500, T.lerNumero(campo.value) ?? 0), m = T.montarAnilhas(peso, barra, p.placas);
        const placa = (x) => { const [cor, alto] = T.VISUAL_DA_ANILHA[x]; return `<i style="height:${alto}px;background:${cor}"></i>`; };
        const pesos = m.exato || peso < barra ? [m.total] : [m.abaixo, m.acima].filter((x) => x !== null);
        conta.innerHTML = `<div class="acad-barra${m.lado.length > 7 ? " cheia" : ""}" role="img" aria-label="${m.lado.length ? `Cada lado: ${m.lado.map(n).join(", ")}` : "Sem anilhas"}"><s></s>${[...m.lado].reverse().map(placa).join("")}<u></u><s class="meio${barra ? "" : " fina"}"></s><u></u>${m.lado.map(placa).join("")}<s></s></div>
          <div class="acad-lado-txt"><small>${m.lado.length ? "Cada lado" : "&nbsp;"}</small><b class="u-num">${m.lado.length ? m.lado.map(n).join(" + ") : barra ? "Só a barra" : "Nenhuma"}</b>${m.exato ? "" : `<span>${peso < barra ? `A barra sozinha já pesa ${n(barra)} kg.` : `${n(peso)} kg não dá com as suas anilhas. O mais perto é ${n(m.total)} kg.`}</span>`}</div>
          <div class="u-fila">${pesos.map((x) => `<button class="u-btn g u-cresce${x === m.total ? " acao" : ""}" data-usar="${x}">Usar ${n(x)} kg</button>`).join("")}</div>
          <div class="u-fila"><span class="u-leg u-cresce">Barra deste exercício</span>${uSeg("barra", [["0", "Sem barra"], ["10", "10"], ["15", "15"], ["20", "20"]], String(barra))}</div>
          <div class="u-fila acad-chips"><button class="u-btn p fantasma" data-minhas aria-expanded="${minhas}">Anilhas da academia</button>${minhas ? T.PLACAS.map((x) => `<button class="u-chip u-num" data-placa="${x}" aria-pressed="${p.placas.includes(x)}">${n(x)}</button>`).join("") : `<span class="u-leg u-num">${p.placas.map(n).join(" · ")}</span>`}</div>`;
      };
      ver();
      campo.select();
      campo.addEventListener("input", ver);
      const passar = (d) => { campo.value = T.passar(campo.value || "0", d, 0, 500); ver(); };
      campo.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); conta.querySelector(".acao")?.click(); } else if (e.key === "ArrowUp" || e.key === "ArrowDown") { e.preventDefault(); passar(e.key === "ArrowUp" ? 2.5 : -2.5); } });
      el.addEventListener("click", (e) => {
        const b = e.target.closest("button"), d = b?.dataset;
        if (!d) return;
        if (d.d) passar(Number(d.d));
        if (d.usar) { fechar(); usar(Number(d.usar)); }
        if (d.seg) { void acadPreferir((x) => ({ ...x, barras: { ...x.barras, [nome]: Number(d.v) } })); ver(); }
        if ("minhas" in d) { minhas = !minhas; ver(); }
        if (d.placa) { const x = Number(d.placa); void acadPreferir((y) => { const placas = y.placas.includes(x) ? y.placas.filter((z) => z !== x) : [...y.placas, x]; return placas.length ? { ...y, placas } : y; }); ver(); }
      });
    },
  });
}

// ── editar a ficha ──────────────────────────────────────────────────────────

/** `t` = { t: "editarFicha", treinos, qual, voltas } — nada vale até Salvar; Ctrl+Z desfaz. */
function acadEditarFicha(id) {
  const treinos = acad.copia.treinos;
  acadIr({ t: "editarFicha", treinos, base: treinos, qual: id ?? acad.copia.vez ?? treinos[0]?.id, voltas: [] });
}
const acadMudouFicha = () => JSON.stringify(acad.tela.treinos) !== JSON.stringify(acad.copia.treinos);

function acadFichaMudar(novo, { qual, desenhar = true } = {}) {
  const t = acad.tela;
  if (novo === t.treinos) return;
  t.voltas = [...t.voltas, { treinos: t.treinos, qual: t.qual }].slice(-50);
  t.treinos = novo;
  if (qual) t.qual = qual;
  if (desenhar) acadDesenhar(); else acadFichaPlacar();
}
function acadFichaDesfazer() {
  const v = acad.tela.voltas.pop();
  if (v) { Object.assign(acad.tela, v); acadDesenhar(); }
}
async function acadFichaSair() {
  if (acadMudouFicha() && !await uConfirmar("Sair sem salvar?", "As mudanças na ficha somem.", { sim: "Sair sem salvar", nao: "Continuar editando", perigo: true })) return;
  acadIr({ t: "inicio" });
}
async function acadFichaGuardar() {
  const problema = T.problemaDaFicha(acad.tela.treinos);
  if (problema) { showToast(problema, true); return; }
  if (!acadMudouFicha()) { acadIr({ t: "inicio" }); return; }
  try {
    await acadRpc("academia.salvarFicha", { treinos: acad.tela.treinos.map(({ id, nome, exercicios }) => ({ id, nome, exercicios })), base: acad.tela.base });
    acad.copia = await acadRpc("academia.copia");
    acadIr({ t: "inicio" });
    showToast("Ficha salva. A de antes ficou guardada.");
  } catch (e) { showToast(`Não salvei: ${e.message}`, true); }
}

const acadFichaResumo = (t) => `${t.exercicios.length} ${t.exercicios.length === 1 ? "exercício" : "exercícios"} · ${acadSeries(t.exercicios.reduce((s, e) => s + e.series, 0))}`;
function acadFichaMusculos() {
  const xs = T.seriesDaFicha(acad.tela.treinos, acad.copia);
  return xs.length ? `<h3 class="u-t2">${escHtml(T.fraseDoQueFalta(xs))}</h3><p class="u-mini" style="margin:2px 0 12px">Fazendo cada treino uma vez por semana</p>${acadMusculos(xs)}` : `<p class="u-leg" style="margin:0">As séries por músculo aparecem aqui.</p>`;
}
/** Só o que as séries mudam: as barras e a contagem, sem redesenhar o campo em que ele digita. */
function acadFichaPlacar() {
  const el = acadEl(), t = acad.tela.treinos.find((x) => x.id === acad.tela.qual);
  el.querySelector("[data-ficha-musculos]").innerHTML = acadFichaMusculos();
  el.querySelectorAll("[data-ficha-resumo]").forEach((s) => { const x = acad.tela.treinos.find((y) => y.id === s.dataset.fichaResumo); if (x) s.textContent = acadFichaResumo(x); });
  el.querySelector('[data-ac="ficha-desfazer"]').disabled = !acad.tela.voltas.length;
  if (!t) acadDesenhar();
}

function acadHtmlEditarFicha() {
  const s = acad.tela, t = s.treinos.find((x) => x.id === s.qual) ?? s.treinos[0];
  s.qual = t?.id;
  const descansos = (e) => [...new Set([...T.DESCANSOS, ...(e.descanso ? [e.descanso] : [])])].sort((a, b) => a - b);
  const num = (e, i, campo, min, max, rotulo) => `<span class="acad-num"><button data-ac="ficha-passo" data-i="${i}" data-campo="${campo}" data-d="-1" tabindex="-1" aria-label="Menos ${rotulo}">${ico("minus", "ico-sm")}</button><input class="u-num" data-fc="${campo}" data-i="${i}" data-foco="f-${i}-${campo}" inputmode="numeric" maxlength="2" value="${e[campo]}" aria-label="${rotulo} de ${escHtml(e.nome)}, ${min} a ${max}"><button data-ac="ficha-passo" data-i="${i}" data-campo="${campo}" data-d="1" tabindex="-1" aria-label="Mais ${rotulo}">${ico("plus", "ico-sm")}</button></span>`;
  const linha = (e, i) => `<div class="acad-fl" data-linha="${i}">
      <button class="acad-pega" data-pega="${i}" data-foco="p-${i}" aria-label="Mover ${escHtml(e.nome)}: arraste, ou use as setas" title="Arraste, ou use ↑ ↓">${ico("grip")}</button>
      <button class="acad-quem" data-ac="guia" data-nome="${escHtml(e.nome)}" ${acadGuia(e.nome) ? 'title="Como fazer"' : "disabled"}>${acadFig(e.nome)}<b>${escHtml(e.nome)}</b></button>
      ${num(e, i, "aquecimento", 0, 5, "aquecimento")}${num(e, i, "series", 1, 10, "séries")}
      <input class="acad-reps u-num" data-fc="reps" data-i="${i}" data-foco="f-${i}-reps" list="acad-faixas" maxlength="12" value="${escHtml(e.reps)}" aria-label="Repetições de ${escHtml(e.nome)}">
      <select class="acad-reps u-num" data-fc="descanso" data-i="${i}" data-foco="f-${i}-descanso" aria-label="Descanso de ${escHtml(e.nome)}">${descansos(e).map((d) => `<option value="${d}" ${d === (e.descanso ?? acad.copia.exercicios[e.nome]?.descansoS) ? "selected" : ""}>${T.relogio(d * 1000)}</option>`).join("")}</select>
      <button class="u-ico" data-ac="ficha-menu-ex" data-i="${i}" aria-label="Opções de ${escHtml(e.nome)}">${ico("menu")}</button></div>`;
  return acadTopo("Editar a ficha", "Sair da edição", `<button class="u-btn fantasma" data-ac="ficha-desfazer" title="Ctrl+Z" ${s.voltas.length ? "" : "disabled"}>${ico("rotate", "ico-sm")}Desfazer</button><button class="u-btn acao" data-ac="ficha-guardar">Salvar</button>`) + `<div class="acad-treino acad-ficha">
    <div class="acad-lado"><nav class="acad-lista u-bloco" aria-label="Treinos">${s.treinos.map((x) => `<button class="acad-item${x.id === s.qual ? " aberto" : ""}" data-ac="ficha-treino" data-id="${escHtml(x.id)}" aria-current="${x.id === s.qual}"><span class="u-cresce"><b>${escHtml(x.nome)}</b><small data-ficha-resumo="${escHtml(x.id)}">${acadFichaResumo(x)}</small></span></button>`).join("")}
      ${s.treinos.length < 14 ? `<button class="u-btn fantasma largo" data-ac="ficha-novo">${ico("plus", "ico-sm")}Treino</button>` : ""}</nav>
      <div class="u-bloco" data-ficha-musculos>${acadFichaMusculos()}</div></div>
    ${t ? `<section class="u-bloco acad-painel"><div class="acad-cabeca"><h3 class="u-t2 u-cresce">${escHtml(t.nome)}</h3><button class="u-btn p fantasma" data-ac="ficha-renomear">Renomear</button><button class="u-ico" data-ac="ficha-menu" aria-label="Opções de ${escHtml(t.nome)}">${ico("menu")}</button></div>
      ${t.exercicios.length ? `<div class="acad-fl cab"><span></span><span>Exercício</span><span>Aquec.</span><span>Séries</span><span>Reps</span><span>Descanso</span><span></span></div><div data-linhas>${t.exercicios.map(linha).join("")}</div>` : `<div class="u-vazio">Nenhum exercício ainda.</div>`}
      <button class="u-btn largo" style="margin-top:12px" data-ac="ficha-add">${ico("plus", "ico-sm")}Exercício</button>
      <datalist id="acad-faixas">${T.FAIXAS_DE_REPS.map((r) => `<option value="${r}">`).join("")}</datalist></section>` : `<div class="u-vazio">A ficha ficou sem treinos.<button class="u-btn acao" data-ac="ficha-novo">Novo treino</button></div>`}</div>`;
}

const acadFichaTreino = () => acad.tela.treinos.find((x) => x.id === acad.tela.qual);

/** Arrastar pela alça: a linha segue o ponteiro, as outras abrem espaço, soltar grava a ordem. */
function acadFichaArrastar(e, pega) {
  const linhas = [...acadEl().querySelectorAll("[data-linha]")], de = Number(pega.dataset.pega), eu = linhas[de];
  const alto = eu.offsetHeight, y0 = e.clientY, fim = new AbortController();
  let para = de;
  e.preventDefault();
  pega.setPointerCapture(e.pointerId);
  eu.classList.add("vai");
  const soltar = (vale) => { fim.abort(); if (vale && para !== de) { acadFichaMudar(T.moverNaFicha(acad.tela.treinos, acad.tela.qual, de, para)); return; } linhas.forEach((l) => { l.style.transform = ""; l.classList.remove("vai"); }); };
  pega.addEventListener("pointermove", (m) => {
    const dy = Math.max(-de * alto, Math.min((linhas.length - 1 - de) * alto, m.clientY - y0));
    para = de + Math.round(dy / alto);
    linhas.forEach((l, i) => { l.style.transform = i === de ? `translateY(${dy}px)` : i > de && i <= para ? `translateY(${-alto}px)` : i < de && i >= para ? `translateY(${alto}px)` : ""; });
  }, { signal: fim.signal });
  pega.addEventListener("pointerup", () => soltar(true), { signal: fim.signal });
  pega.addEventListener("pointercancel", () => soltar(false), { signal: fim.signal });
}

Object.assign(ACAD_ACOES, {
  "ficha-editar": (b) => acadEditarFicha(b.dataset.id),
  "ficha-guardar": acadFichaGuardar,
  "ficha-desfazer": acadFichaDesfazer,
  "ficha-treino": (b) => { acad.tela.qual = b.dataset.id; acadDesenhar(); acadEl().querySelector(".acad-item.aberto")?.focus(); },
  "ficha-novo": () => { const r = T.treinoNovo(acad.tela.treinos); acadFichaMudar(r.treinos, { qual: r.id }); },
  "ficha-renomear": async () => { const t = acadFichaTreino(), n = await uPedir("Nome do treino", { valor: t.nome, max: 40 }); if (n && n !== t.nome) acadFichaMudar(T.renomearTreino(acad.tela.treinos, t.id, n)); },
  "ficha-menu": (b) => { const t = acadFichaTreino(), ts = acad.tela.treinos, i = ts.indexOf(t), por = (j) => acadFichaMudar(T.moverNaLista(ts, i, j).map((x, ordem) => ({ ...x, ordem }))); uMenu(b, [
    { rotulo: "Duplicar", icone: "copy", fazer: () => { const r = T.duplicarTreino(ts, t.id); acadFichaMudar(r.treinos, { qual: r.id }); } },
    ...(i > 0 ? [{ rotulo: "Subir na lista", icone: "chevron-up", fazer: () => por(i - 1) }] : []),
    ...(i < ts.length - 1 ? [{ rotulo: "Descer na lista", icone: "chevron-down", fazer: () => por(i + 1) }] : []),
    { rotulo: "Apagar treino", icone: "trash", perigo: true, fazer: () => acadFichaMudar(T.apagarDaFicha(ts, t.id)) },
  ], t.nome); },
  "ficha-add": async () => { const t = acadFichaTreino(), n = await acadBiblioteca("Adicionar exercício", t.exercicios.map((e) => e.nome)); if (!n) return; acadFichaMudar(T.porNaFicha(acad.tela.treinos, t.id, n)); acadEl().querySelector(`[data-foco="f-${t.exercicios.length}-series"]`)?.focus(); },
  "ficha-menu-ex": (b) => { const t = acadFichaTreino(), i = Number(b.dataset.i), e = t.exercicios[i]; uMenu(b, [
    { rotulo: "Trocar exercício", icone: "repeat", fazer: async () => { const n = await acadBiblioteca("Trocar por", t.exercicios.map((x) => x.nome), T.musculoDe(acad.copia, e.nome)); if (n) acadFichaMudar(T.trocarNaFicha(acad.tela.treinos, t.id, i, n)); } },
    { rotulo: "Tirar da ficha", icone: "trash", perigo: true, fazer: () => acadFichaMudar(T.tirarDaFicha(acad.tela.treinos, t.id, i)) },
  ], e.nome); },
  "ficha-passo": (b) => { const i = Number(b.dataset.i), c = b.dataset.campo, v = acadFichaTreino().exercicios[i][c] + Number(b.dataset.d); acadFichaMudar(T.mudarNaFicha(acad.tela.treinos, acad.tela.qual, i, { [c]: v }), { desenhar: false }); acadEl().querySelector(`[data-foco="f-${i}-${c}"]`).value = acadFichaTreino().exercicios[i][c]; },
  faixa: (b) => acadFaixa(b.dataset.m),
  anilhas: () => {
    const ex = acad.ex, e = acadAtual().exercicios[ex], falta = e.series.findIndex((s) => !s.feita), i = acad.serie?.ex === ex && e.series[acad.serie.i] ? acad.serie.i : Math.max(0, falta);
    acadAnilhas(e.nome, e.series[i]?.kg ?? T.valorDaVez(acadAtual(), acad.copia, ex, i)?.kg ?? 0, (kg) => { acadMudar((a) => T.editarSerie(a, ex, i, "kg", kg)); const c = acadEl().querySelector(`[data-foco="${ex}-${i}-reps"]`); c?.focus(); c?.select(); });
  },
});

(() => {
  const v = document.getElementById("view-academia");
  const naFicha = () => acad.tela.t === "editarFicha";
  v.addEventListener("pointerdown", (e) => { const p = e.target.closest?.("[data-pega]"); if (p && e.button === 0) acadFichaArrastar(e, p); });
  v.addEventListener("focusin", (e) => {
    const c = e.target;
    if (c.matches?.("input[data-fc]")) c.select();
    if (c.matches?.('.acad-campo[data-campo="kg"]')) acad.serie = { ex: acad.ex, i: Number(c.dataset.i) };
  });
  // Vale ao sair do campo (ou no Enter): digitar "1" para chegar em "12" não muda a ficha no meio.
  v.addEventListener("change", (e) => {
    const c = e.target;
    if (!naFicha() || !c.matches("[data-fc]")) return;
    const i = Number(c.dataset.i), campo = c.dataset.fc, atual = acadFichaTreino().exercicios[i][campo], valor = campo === "reps" ? c.value : Number(c.value);
    if (campo !== "reps" && (!c.value.trim() || !Number.isFinite(valor))) { c.value = atual; return; }
    acadFichaMudar(T.mudarNaFicha(acad.tela.treinos, acad.tela.qual, i, { [campo]: valor }), { desenhar: false });
    c.value = acadFichaTreino().exercicios[i][campo];
  });
  v.addEventListener("keydown", (e) => {
    if (!naFicha()) return;
    if (e.ctrlKey && !e.shiftKey && e.key.toLowerCase() === "z") { e.preventDefault(); acadFichaDesfazer(); return; }
    const p = e.target.closest?.("[data-pega]"), num = e.target.matches?.(".acad-num input"), d = e.key === "ArrowUp" ? -1 : e.key === "ArrowDown" ? 1 : 0;
    if (e.key === "Enter" && e.target.matches?.("input[data-fc]")) { e.preventDefault(); e.target.blur(); return; }
    if (!d) return;
    if (num) { e.preventDefault(); e.target.parentElement.querySelector(`[data-d="${-d}"]`).click(); return; }
    if (!p) return;
    e.preventDefault();
    const i = Number(p.dataset.pega), j = i + d;
    if (j < 0 || j >= acadFichaTreino().exercicios.length) return;
    acadFichaMudar(T.moverNaFicha(acad.tela.treinos, acad.tela.qual, i, j));
    acadEl().querySelector(`[data-foco="p-${j}"]`)?.focus();
  });
})();
