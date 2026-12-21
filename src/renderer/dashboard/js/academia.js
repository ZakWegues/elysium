// dashboard/js/academia.js — a gaveta "Academia" (20/12, Fase 4 do plano "app de todo dia").
//
// Abre pelo treino do "Para hoje" (ou pelo rodapé, sem ficha). Mostra o treino da vez com a última
// vez e o recorde de cada exercício, um campo para anotar ("supino 4x10 com 40") e, se ele quiser,
// a troca da ficha por foto ou texto (o modelo lê, ele confere, só então grava).
// Scripts clássicos: escopo global com os outros arquivos.

let acadEstado = null;
let acadFicha = null;

const acadKg = (n) => String(n).replace(".", ",");
const acadRegistro = (r) => `${r.series}×${r.reps}${r.kg !== undefined ? ` com ${acadKg(r.kg)} kg` : ""}`;
const acadData = (d) => d.split("-").reverse().slice(0, 2).join("/");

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
  return `
    <div class="acad-topo"><b>${escHtml(e.vez.treino.nome)}</b><small>${e.vez.feitoHoje ? "feito hoje" : "o da vez"}${e.vez.proximo ? ` · depois: ${escHtml(e.vez.proximo)}` : ""} · ${e.treinosNoMes} este mês</small></div>
    <form class="acad-anotar" data-acad-form="1" autocomplete="off">
      <label class="sr-only" for="acad-texto">Anotar</label>
      <input id="acad-texto" name="texto" maxlength="300" placeholder='Anotar — "supino 4x10 com 40, rosca 3x12 com 12"' required>
      <button type="submit" class="hoje-acao principal">${ico("plus", "ico-sm")}<span>Anotar</span></button>
    </form>
    <div class="acad-lista">${e.exercicios.map(x => `
      <div class="acad-ex">
        <div class="acad-ex-nome"><b>${escHtml(x.nome)}</b><small>${escHtml(`${x.aquecimento ? `${x.aquecimento} aquec. + ` : ""}${x.series}×${x.reps}`)}${x.carga ? ` · ${escHtml(x.carga)}` : ""}</small></div>
        <small class="acad-ex-ult">${x.ultimo ? `última (${acadData(x.ultimo.data)}): ${escHtml(acadRegistro(x.ultimo))}` : "sem registro"}${x.recorde !== null ? ` · recorde ${acadKg(x.recorde)} kg` : ""}</small>
        ${x.hoje.length ? `<div class="acad-chips">${x.hoje.map(chip).join("")}</div>` : ""}
      </div>`).join("")}
    </div>
    ${fora.length ? `<div class="hoje-sub">Também hoje</div><div class="acad-chips">${fora.map(r => `<span class="acad-chip">${escHtml(r.exercicio)} ${escHtml(acadRegistro(r))}<button data-acad-apagar="${escHtml(r.id)}" title="Apagar" aria-label="Apagar">${ico("x", "ico-sm")}</button></span>`).join("")}</div>` : ""}
    <div class="home-acoes"><button data-acad-ficha="1">${ico("camera", "ico-sm")}<span>Trocar a ficha</span></button></div>`;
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
      corpo.addEventListener("submit", async (ev) => {
        const form = ev.target;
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
        if (alvo("[data-acad-ficha]")) { acadFicha = {}; acadDesenhar(corpo); return; }
        if (alvo("[data-acad-voltar]")) { acadFicha = null; acadDesenhar(corpo); return; }
        if (alvo("[data-acad-salvar]")) {
          try { acadEstado = await acadRpc("academia.salvarFicha", { treinos: acadFicha.treinos }); acadFicha = null; showToast("Ficha salva."); acadDesenhar(corpo); } catch (err) { showToast(err.message, true); }
        }
      }, { signal });
    },
  });
}
