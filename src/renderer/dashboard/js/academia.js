// dashboard/js/academia.js — a gaveta "Academia" (20/12, Fase 4 do plano "app de todo dia").
//
// Abre pelo treino do "Para hoje" (ou pelo rodapé, sem ficha). Mostra o treino da vez com a última
// vez e o recorde de cada exercício, um campo para anotar ("supino 4x10 com 40") e, se ele quiser,
// a troca da ficha por foto ou texto (o modelo lê, ele confere, só então grava).
// Scripts clássicos: escopo global com os outros arquivos.

let acadEstado = null;
let acadFicha = null;
/** O resumo do treino que acabou de fechar (fica no topo até fechar a gaveta). */
let acadResumo = null;
/** 20/12: as imagens dos exercícios (id do catálogo → data URL; null = não tem) e o guia aberto. */
const acadImagens = {};
let acadGuiaAberto = null;

const acadKg = (n) => String(n).replace(".", ",");
const acadRegistro = (r) => `${r.series}×${r.reps}${r.kg !== undefined ? ` com ${acadKg(r.kg)} kg` : ""}`;
const acadData = (d) => d.split("-").reverse().slice(0, 2).join("/");

const acadRelogio = (ms) => { const s = Math.max(0, Math.floor(ms / 1000)); const h = Math.floor(s / 3600); const m = Math.floor((s % 3600) / 60); return `${h ? `${h}:${String(m).padStart(2, "0")}` : m}:${String(s % 60).padStart(2, "0")}`; };

/** A carga de cada dia num risco só (o gráfico de evolução). */
function acadGrafico(h) {
  if (!h || h.length < 2) return "";
  const kgs = h.map(p => p.kg), min = Math.min(...kgs), max = Math.max(...kgs), larg = 96, alt = 22;
  const pts = h.map((p, i) => `${(i / (h.length - 1) * larg).toFixed(1)},${(max === min ? alt / 2 : alt - (p.kg - min) / (max - min) * alt).toFixed(1)}`).join(" ");
  return `<svg class="acad-graf" viewBox="-2 -2 ${larg + 4} ${alt + 4}" width="${larg + 4}" height="${alt + 4}" aria-label="Carga de ${acadKg(h[0].kg)} a ${acadKg(h.at(-1).kg)} kg"><title>${h.map(p => `${acadData(p.data)}: ${acadKg(p.kg)} kg`).join("\n")}</title><polyline points="${pts}"/></svg>`;
}

/** A imagem do exercício (se o PC tiver) ou o mapa dos músculos no lugar. */
function acadFigura(g) {
  const img = acadImagens[g.id];
  return img ? `<img src="${img}" alt="${escHtml(g.nome)}">` : g.mapa;
}

function acadHtmlGuia(g) {
  return `<div class="acad-guia">
    <div class="acad-guia-fig">${acadImagens[g.id] ? `<span class="acad-guia-img" data-acad-img="${escHtml(g.id)}">${acadFigura(g)}</span>` : ""}${acadImagens[g.id] ? "" : `<span class="acad-guia-mapa">${g.mapa}</span>`}</div>
    <small class="acad-guia-musc"><b>${escHtml(g.primarios.join(", "))}</b>${g.secundarios.length ? ` · também ${escHtml(g.secundarios.join(", "))}` : ""}</small>
    <ol>${g.passos.map(p => `<li>${escHtml(p)}</li>`).join("")}</ol>
  </div>`;
}

/** Busca as imagens que ainda não vieram e troca as figuras na tela (sem redesenhar o que ele digita). */
async function acadCarregarImagens(corpo) {
  const ids = [...new Set((acadEstado?.exercicios ?? []).map(x => x.guia?.id).filter(id => id && !(id in acadImagens)))];
  for (const id of ids) {
    acadImagens[id] = null;
    try {
      const r = await acadRpc("academia.imagem", { id });
      if (!r) continue;
      acadImagens[id] = `data:${r.mime};base64,${r.base64}`;
      const g = acadEstado.exercicios.find(x => x.guia?.id === id)?.guia;
      corpo.querySelectorAll(`[data-acad-img="${id}"]`).forEach(el => { el.innerHTML = acadFigura(g); });
      if (acadGuiaAberto === id) acadDesenhar(corpo);
    } catch { /* fica o mapa */ }
  }
}

function acadHtmlSessao() {
  const e = acadEstado, s = e.sessao;
  if (!s) {
    const outros = e.treinos.filter(t => t.id !== e.vez.treino.id);
    return `<div class="acad-sessao">
      <button class="hoje-acao principal" data-acad-iniciar="">${ico("clock", "ico-sm")}<span>Começar o treino</span></button>
      ${outros.length ? `<small>ou ${outros.map(t => `<button class="acad-link" data-acad-iniciar="${escHtml(t.id)}">${escHtml(t.nome.split(/\s+[—-]\s+/)[0])}</button>`).join(" ")}</small>` : ""}
    </div>`;
  }
  const desc = s.descansoAte && s.descansoAte > Date.now();
  return `<div class="acad-sessao viva">
    <div><small>Treinando há</small><b data-acad-relogio>${acadRelogio(Date.now() - s.inicio)}</b></div>
    <div class="acad-desc"${desc ? "" : " hidden"}><small>Descanso${s.descansoDe ? ` · ${escHtml(s.descansoDe)}` : ""}</small><b data-acad-desc>${desc ? acadRelogio(s.descansoAte - Date.now()) : ""}</b>
      <span><button data-acad-descanso="mais30">+30 s</button><button data-acad-descanso="pular">Pular</button></span></div>
    <button class="hoje-acao principal" data-acad-terminar="1">${ico("check", "ico-sm")}<span>Terminar</span></button>
  </div>`;
}

function acadHtmlResumo() {
  if (!acadResumo) return "";
  return `<div class="acad-resumo">${ico("sparkles", "ico-sm")}<span>${escHtml(acadResumo)}</span><button data-acad-fechar-resumo="1" aria-label="Fechar">${ico("x", "ico-sm")}</button></div>`;
}

async function acadRpc(metodo, params) {
  const r = await window.nx.rpc(metodo, params);
  if (r.error) throw new Error(typeof r.error === "string" ? r.error : "falhou");
  return r.result;
}

function acadHtmlTreino() {
  const e = acadEstado;
  if (!e?.vez) {
    return `<p class="acad-vazio">Ainda não há ficha. Mande a foto da ficha ou cole o texto dela.</p>
      <div class="home-acoes"><button class="principal" data-acad-ficha="1">${ico("camera", "ico-sm")}<span>Mandar a ficha</span></button></div>`;
  }
  const nomes = new Set(e.exercicios.map(x => x.nome.toLowerCase()));
  const fora = e.hoje.filter(r => !nomes.has(r.exercicio.toLowerCase()));
  const chip = (r) => `<span class="acad-chip">${escHtml(acadRegistro(r))}<button data-acad-apagar="${escHtml(r.id)}" title="Apagar" aria-label="Apagar">${ico("x", "ico-sm")}</button></span>`;
  const naSessao = !!e.sessao;
  const marcar = (x) => {
    const feitas = x.hoje.reduce((n, r) => n + r.series, 0);
    const kg = x.sugestao ?? x.ultimo?.kg ?? (Number(String(x.carga ?? "").replace(",", ".").match(/[\d.]+/)?.[0]) || "");
    const reps = String(x.reps).match(/\d+/)?.[0] ?? "";
    return `<form class="acad-serie" data-acad-serie="${escHtml(x.nome)}" autocomplete="off">
      <small>${feitas}/${x.series}</small>
      <input name="reps" type="number" min="1" max="100" value="${escHtml(reps)}" aria-label="Repetições"><span>×</span>
      <input name="kg" type="number" min="0" max="500" step="0.5" value="${escHtml(String(kg))}" aria-label="Carga em kg"><span>kg</span>
      <button type="submit" class="hoje-acao" title="Marcar a série (o descanso começa sozinho)" aria-label="Marcar a série">${ico("check", "ico-sm")}</button>
    </form>`;
  };
  return `${acadHtmlResumo()}
    <div class="acad-topo"><b>${escHtml(e.vez.treino.nome)}</b><small>${naSessao ? "em andamento" : e.vez.feitoHoje ? "feito hoje" : "o da vez"}${e.vez.proximo ? ` · depois: ${escHtml(e.vez.proximo)}` : ""} · ${e.treinosNoMes} este mês</small></div>
    ${acadHtmlSessao()}
    <form class="acad-anotar" data-acad-form="1" autocomplete="off">
      <label class="sr-only" for="acad-texto">Anotar</label>
      <input id="acad-texto" name="texto" maxlength="300" placeholder='Anotar — "supino 4x10 com 40, rosca 3x12 com 12"' required>
      <button type="submit" class="hoje-acao principal">${ico("plus", "ico-sm")}<span>Anotar</span></button>
    </form>
    <div class="acad-lista">${e.exercicios.map(x => `
      <div class="acad-ex${x.guia ? " com-fig" : ""}">
        ${x.guia ? `<button class="acad-thumb${acadGuiaAberto === x.guia.id ? " aberto" : ""}" data-acad-guia="${escHtml(x.guia.id)}" data-acad-img="${escHtml(x.guia.id)}" title="Como fazer" aria-label="Como fazer ${escHtml(x.nome)}" aria-expanded="${acadGuiaAberto === x.guia.id}">${acadFigura(x.guia)}</button>` : ""}
        <div class="acad-ex-nome"><b>${escHtml(x.nome)}</b><small>${escHtml(`${x.aquecimento ? `${x.aquecimento} aquec. + ` : ""}${x.series}×${x.reps}`)}${x.carga ? ` · ${escHtml(x.carga)}` : ""}</small></div>
        <small class="acad-ex-ult">${x.ultimo ? `última (${acadData(x.ultimo.data)}): ${escHtml(acadRegistro(x.ultimo))}` : "sem registro"}${x.recorde !== null ? ` · recorde ${acadKg(x.recorde)} kg` : ""}${x.sugestao ? ` · <b class="acad-sobe">tenta ${acadKg(x.sugestao)} kg</b>` : ""}</small>
        ${acadGrafico(x.historico)}
        ${naSessao ? marcar(x) : ""}
        ${x.hoje.length ? `<div class="acad-chips">${x.hoje.map(chip).join("")}</div>` : ""}
        ${x.guia && acadGuiaAberto === x.guia.id ? acadHtmlGuia(x.guia) : ""}
      </div>`).join("")}
    </div>
    ${fora.length ? `<div class="hoje-sub">Também hoje</div><div class="acad-chips">${fora.map(r => `<span class="acad-chip">${escHtml(r.exercicio)} ${escHtml(acadRegistro(r))}<button data-acad-apagar="${escHtml(r.id)}" title="Apagar" aria-label="Apagar">${ico("x", "ico-sm")}</button></span>`).join("")}</div>` : ""}
    <div class="home-acoes"><button data-acad-ficha="1">${ico("camera", "ico-sm")}<span>Trocar a ficha</span></button>${e.temFichaAnterior ? `<button data-acad-ficha-antes="1">${ico("refresh", "ico-sm")}<span>Voltar a ficha anterior</span></button>` : ""}<button data-acad-importar="1">${ico("plus", "ico-sm")}<span>Importar histórico</span></button></div>
    <input type="file" accept=".csv,text/csv" data-acad-csv hidden>
    <small class="acad-dica">Pela Ely também: "começa o treino", "peguei 45 no supino", "muda o supino pra 4x8", "terminei o treino".</small>`;
}

function acadHtmlFicha() {
  if (acadFicha?.treinos) {
    return `<p class="acad-vazio">Confira o que li. Salvar troca a ficha atual (o histórico continua).</p>
      <div class="acad-lista">${acadFicha.treinos.map(t => `<div class="acad-ex"><div class="acad-ex-nome"><b>${escHtml(t.nome)}</b><small>${t.exercicios.length} exercício${t.exercicios.length === 1 ? "" : "s"}</small></div>
        <small class="acad-ex-ult">${t.exercicios.map(x => escHtml(`${x.nome} ${x.series}×${x.reps}${x.carga ? ` (${x.carga})` : ""}`)).join(" · ")}</small></div>`).join("")}</div>
      <div class="home-acoes"><button class="principal" data-acad-salvar="1">${ico("check", "ico-sm")}<span>Salvar a ficha</span></button><button data-acad-voltar="1">${ico("x", "ico-sm")}<span>Cancelar</span></button></div>`;
  }
  return `<form class="rot-form" data-acad-ler="1">
      <label>Foto da ficha<small>JPG ou PNG.</small><input type="file" name="foto" accept="image/png,image/jpeg,image/webp"></label>
      <label>Ou o texto<small>Cole como está na ficha.</small><textarea name="texto" maxlength="6000" placeholder="Treino A: supino reto 4x10, crucifixo 3x12…"></textarea></label>
      <div class="home-acoes"><button type="submit" class="principal">${ico("sparkles", "ico-sm")}<span>${acadFicha?.lendo ? "Lendo…" : "Ler a ficha"}</span></button><button type="button" data-acad-voltar="1">${ico("x", "ico-sm")}<span>Cancelar</span></button></div>
    </form>`;
}

function acadDesenhar(corpo) {
  corpo.innerHTML = acadFicha ? acadHtmlFicha() : acadHtmlTreino();
  if (!acadFicha) void acadCarregarImagens(corpo);
}

async function abrirAcademia() {
  acadFicha = null;
  try { acadEstado = await acadRpc("academia.estado"); } catch (err) { showToast(err.message, true); return; }
  abrirGaveta({
    titulo: "Academia", icone: "activity", classe: "gaveta-pc acad",
    html: "",
    aoFechar: () => { if (typeof carregarHoje === "function") carregarHoje(); },
    aoAbrir: (corpo, signal) => {
      acadDesenhar(corpo);
      corpo.querySelector("#acad-texto")?.focus();
      // O relógio do treino e o descanso andam sem redesenhar a gaveta (o que ele digita não some).
      const tique = setInterval(() => {
        const s = acadEstado?.sessao;
        if (!s) return;
        const rel = corpo.querySelector("[data-acad-relogio]");
        if (rel) rel.textContent = acadRelogio(Date.now() - s.inicio);
        const d = corpo.querySelector("[data-acad-desc]");
        if (!d) return;
        const falta = (s.descansoAte ?? 0) - Date.now();
        d.closest(".acad-desc").hidden = falta <= 0;
        d.textContent = falta > 0 ? acadRelogio(falta) : "";
      }, 1000);
      signal.addEventListener("abort", () => { clearInterval(tique); acadResumo = null; });
      corpo.addEventListener("change", async (ev) => {
        const inp = ev.target.closest("[data-acad-csv]");
        const arq = inp?.files?.[0];
        if (!arq) return;
        try {
          const r = await acadRpc("academia.importar", { csv: await arq.text() });
          acadEstado = r.estado;
          showToast(r.registros ? `Importei ${r.registros} série${r.registros === 1 ? "" : "s"} de ${r.treinos} treino${r.treinos === 1 ? "" : "s"}.` : "Nada novo nesse arquivo — já estava tudo aqui.");
          acadDesenhar(corpo);
        } catch (err) { showToast(err.message, true); }
        inp.value = "";
      }, { signal });
      corpo.addEventListener("submit", async (ev) => {
        const form = ev.target;
        if (form.matches("[data-acad-serie]")) {
          ev.preventDefault();
          try {
            const r = await acadRpc("academia.serie", { exercicio: form.dataset.acadSerie, reps: Number(form.reps.value), kg: form.kg.value === "" ? null : Number(form.kg.value) });
            acadEstado = r.estado;
            if (r.recordes?.length) { showToast(r.frase); estourar(form.querySelector("button")); }
            acadDesenhar(corpo);
          } catch (err) { showToast(err.message, true); }
          return;
        }
        if (form.matches("[data-acad-form]")) {
          ev.preventDefault();
          try {
            const r = await acadRpc("academia.registrar", { texto: form.texto.value });
            acadEstado = r.estado;
            showToast(r.frase);
            if (r.recordes?.length) estourar(form.querySelector("button"));
            acadDesenhar(corpo);
            corpo.querySelector("#acad-texto")?.focus();
          } catch (err) { showToast(err.message, true); }
          return;
        }
        if (form.matches("[data-acad-ler]")) {
          ev.preventDefault();
          const arq = form.foto.files?.[0];
          const texto = form.texto.value.trim();
          if (!arq && !texto) { showToast("Mande a foto ou o texto da ficha.", true); return; }
          acadFicha = { lendo: true }; acadDesenhar(corpo);
          try {
            const params = { texto: texto || undefined };
            if (arq) {
              params.imagem = await new Promise((ok, falha) => { const fr = new FileReader(); fr.onload = () => ok(String(fr.result).split(",")[1]); fr.onerror = falha; fr.readAsDataURL(arq); });
              params.mime = arq.type || "image/jpeg";
            }
            acadFicha = await acadRpc("academia.ficha", params);
          } catch (err) { acadFicha = {}; showToast(err.message, true); }
          acadDesenhar(corpo);
        }
      }, { signal });
      corpo.addEventListener("click", async (ev) => {
        const alvo = (sel) => ev.target.closest(sel);
        const ap = alvo("[data-acad-apagar]");
        if (ap) {
          try { acadEstado = await acadRpc("academia.apagar", { id: ap.dataset.acadApagar }); acadDesenhar(corpo); } catch (err) { showToast(err.message, true); }
          return;
        }
        const guia = alvo("[data-acad-guia]");
        if (guia) { acadGuiaAberto = acadGuiaAberto === guia.dataset.acadGuia ? null : guia.dataset.acadGuia; acadDesenhar(corpo); return; }
        const ini = alvo("[data-acad-iniciar]");
        if (ini) {
          try { acadEstado = await acadRpc("academia.iniciar", ini.dataset.acadIniciar ? { treino: ini.dataset.acadIniciar } : {}); acadResumo = null; acadDesenhar(corpo); } catch (err) { showToast(err.message, true); }
          return;
        }
        const desc = alvo("[data-acad-descanso]");
        if (desc) {
          try { acadEstado = await acadRpc("academia.descanso", { acao: desc.dataset.acadDescanso }); acadDesenhar(corpo); } catch (err) { showToast(err.message, true); }
          return;
        }
        if (alvo("[data-acad-terminar]")) {
          try { const r = await acadRpc("academia.terminar"); acadEstado = r.estado; acadResumo = r.frase; if (r.resumo?.recordes?.length) estourar(corpo.querySelector(".acad-topo")); acadDesenhar(corpo); } catch (err) { showToast(err.message, true); }
          return;
        }
        if (alvo("[data-acad-fechar-resumo]")) { acadResumo = null; acadDesenhar(corpo); return; }
        if (alvo("[data-acad-importar]")) { corpo.querySelector("[data-acad-csv]")?.click(); return; }
        if (alvo("[data-acad-ficha-antes]")) {
          try { acadEstado = await acadRpc("academia.voltarFicha"); showToast("Voltei a ficha anterior."); acadDesenhar(corpo); } catch (err) { showToast(err.message, true); }
          return;
        }
        if (alvo("[data-acad-ficha]")) { acadFicha = {}; acadDesenhar(corpo); return; }
        if (alvo("[data-acad-voltar]")) { acadFicha = null; acadDesenhar(corpo); return; }
        if (alvo("[data-acad-salvar]")) {
          try { acadEstado = await acadRpc("academia.salvarFicha", { treinos: acadFicha.treinos }); acadFicha = null; showToast("Ficha salva."); acadDesenhar(corpo); } catch (err) { showToast(err.message, true); }
        }
      }, { signal });
    },
  });
}
