// dashboard/js/ajustes-lume.js — 24/12: os ajustes do Lume. O visual fica em Aparência, só no
// ELYSIUM; o cursor, os dados e as senhas são os mesmos aqui e na janela do Lume, que carrega este arquivo.
// "Meus dados" (cifrada; só vale depois de conferida) e o cofre de senhas (a senha entra e não volta).

const SETA_DO_LUME = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 3l16 7-7 2.5L10 20z"/></svg>`;

const CORES_DO_CURSOR = [["#f0b955", "Dourado"], ["#ff6b8b", "Rosa"], ["#ff8a3d", "Laranja"], ["#39d98a", "Verde"], ["#38bdf8", "Azul"], ["#a78bfa", "Violeta"], ["#ffffff", "Branco"]];
let cursorDoLume = null;
/** A mesma conta de `msDoCursor` (services/lume/regras.ts). */
const msDaVelocidade = (v) => Math.round(1200 * 0.125 ** (v / 100));
const nomeDaVelocidade = (v) => (v < 20 ? "Bem devagar" : v < 40 ? "Calmo" : v < 60 ? "Normal" : v < 85 ? "Rápido" : "Muito rápido");
async function desenharCursorDoLume() {
  const el = document.getElementById("lume-cursor");
  if (!el || el.contains(document.activeElement)) return;
  const c = cursorDoLume = await window.nx.lumeAjustes().catch(() => null);
  if (!c) { el.innerHTML = `<p class="cfg-nota">Não consegui abrir os ajustes.</p>`; return; }
  el.innerHTML = `<div class="cursor-demo" aria-hidden="true"><i></i><svg viewBox="0 0 64 64"><path d="M6 6l40 17-18 6-7 18z"/></svg></div>
    <div class="cursor-linha"><span>Velocidade</span><b id="lume-vel-nome"></b></div>
    <div class="cfg-faixa"><input type="range" id="lume-vel" min="0" max="100" step="5" value="${c.lumeVelocidade}" aria-label="Velocidade do cursor e da escrita"></div>
    <div class="cursor-linha"><span>Cor do cursor</span></div>
    <div class="cursor-cores" role="group" aria-label="Cor do cursor">${CORES_DO_CURSOR.map(([h, n]) => `<button type="button" data-cursor-cor="${h}" style="--c:${h}" aria-label="${n}" title="${n}"></button>`).join("")}
      <label class="outra" title="Outra cor"><input type="color" id="lume-cor-livre" value="${c.lumeCor}" aria-label="Outra cor"></label></div>
    <label class="lume-fala"><span class="lume-fala-txt">Explicar os jogos em voz alta<small>Por escrito ele sempre explica</small></span><div class="cfg-switch"><input type="checkbox" id="lume-fala-jogo" ${c.lumeFalaNoJogo ? "checked" : ""}><span></span></div></label>
    <label class="lume-fala"><span class="lume-fala-txt">Pesquisar quando não souber<small>Procura na internet como se faz. Vai só o nome do app e a ação</small></span><div class="cfg-switch"><input type="checkbox" id="lume-pesquisa" ${c.lumePesquisa ? "checked" : ""}><span></span></div></label>
    <label class="lume-fala"><span class="lume-fala-txt">Aprender com o uso<small>Guarda o caminho que deu certo em cada app, só os nomes dos botões</small></span><div class="cfg-switch"><input type="checkbox" id="lume-aprende" ${c.lumeAprende ? "checked" : ""}><span></span></div></label>
    <label class="lume-fala"><span class="lume-fala-txt">Pegar o jogo grátis da semana<small>Na Epic, com o PC parado. Só confirma com total R$ 0,00</small></span><div class="cfg-switch"><input type="checkbox" id="lume-resgata" ${c.lumeResgata ? "checked" : ""}><span></span></div></label>
    <div id="lume-caminhos"></div>`;
  desenharCaminhosDoLume();
  mostrarCursorDoLume();
}
/** Pinta o que está escolhido e faz a setinha andar no mesmo tempo que o cursor de verdade. */
function mostrarCursorDoLume() {
  const el = document.getElementById("lume-cursor"), c = cursorDoLume;
  const vel = document.getElementById("lume-vel"), demo = el.querySelector(".cursor-demo");
  document.getElementById("lume-vel-nome").textContent = nomeDaVelocidade(Number(vel.value));
  vel.style.setProperty("--cheio", `${vel.value}%`);
  demo.style.setProperty("--c", c.lumeCor);
  const pronta = [...el.querySelectorAll("[data-cursor-cor]")].map((b) => { const e = b.dataset.cursorCor === c.lumeCor.toLowerCase(); b.setAttribute("aria-pressed", e); return e; }).some(Boolean);
  const outra = el.querySelector(".outra"); outra.classList.toggle("sim", !pronta); outra.style.setProperty("--c", pronta ? "" : c.lumeCor);
  const seta = demo.querySelector("svg"), indo = seta.dataset.la !== "1", pontas = ["10px", "calc(100% - 52px)"];
  seta.dataset.la = indo ? "1" : "";
  seta.animate((indo ? pontas : [...pontas].reverse()).map((left) => ({ left })), { duration: msDaVelocidade(Number(vel.value)), easing: "cubic-bezier(.6,0,.4,1)", fill: "forwards" });
}
/** O que ele aprendeu, por app. Apagar um é um toque: ele aprende de novo se der certo outra vez. */
let caminhosDoLume = [];
async function desenharCaminhosDoLume(op) {
  const el = document.getElementById("lume-caminhos"); if (!el) return;
  const l = caminhosDoLume = await window.nx.lumeCaminhos(op).catch(() => null); if (!l) return;
  const aberto = el.querySelector("details")?.open;
  el.innerHTML = l.length ? `<details class="ensinada"${aberto ? " open" : ""}><summary><span>O que ele aprendeu</span><em>${l.length} ${l.length === 1 ? "caminho" : "caminhos"}</em></summary>
    <ol class="aprendidos">${l.map((c, i) => `<li><span><b>${escHtml(c.app)}</b> ${escHtml(c.passos.join(" › "))}</span><button type="button" class="u-ico" data-caminho="${i}" title="Esquecer" aria-label="Esquecer: ${escHtml(c.pedido)}, em ${escHtml(c.app)}">${ico("trash", "ico-sm")}</button></li>`).join("")}</ol>
    <button type="button" class="ensinada-apagar" data-caminho="todos">Esquecer tudo</button></details>` : "";
}
document.addEventListener("click", (e) => {
  const b = e.target.closest?.("[data-caminho]"); if (!b) return;
  if (b.dataset.caminho !== "todos") { const c = caminhosDoLume[Number(b.dataset.caminho)]; desenharCaminhosDoLume({ apagar: `${c.app}|${c.pedido}` }); }
  else if (b.dataset.certeza) { desenharCaminhosDoLume({ apagar: "todos" }); showToast("Esqueci tudo."); }
  else { b.dataset.certeza = "1"; b.textContent = "Toque de novo para esquecer"; }
});
async function salvarCursorDoLume(novo) {
  Object.assign(cursorDoLume, novo); mostrarCursorDoLume();
  await window.nx.lumeAjustes(novo).catch(() => showToast("Não consegui salvar."));
}
document.addEventListener("input", (e) => {
  if (e.target.id === "lume-vel") { document.getElementById("lume-vel-nome").textContent = nomeDaVelocidade(Number(e.target.value)); e.target.style.setProperty("--cheio", `${e.target.value}%`); }
});
document.addEventListener("change", (e) => {
  if (e.target.id === "lume-vel") salvarCursorDoLume({ lumeVelocidade: Number(e.target.value) });
  else if (e.target.id === "lume-fala-jogo") salvarCursorDoLume({ lumeFalaNoJogo: e.target.checked });
  else if (e.target.id === "lume-aprende") salvarCursorDoLume({ lumeAprende: e.target.checked });
  else if (e.target.id === "lume-resgata") salvarCursorDoLume({ lumeResgata: e.target.checked });
  else if (e.target.id === "lume-pesquisa") salvarCursorDoLume({ lumePesquisa: e.target.checked });
  else if (e.target.id === "lume-cor-livre") salvarCursorDoLume({ lumeCor: e.target.value });
});

let fichaDoLume = null;
async function desenharMeusDados() {
  const el = document.getElementById("meus-dados-corpo");
  if (!el || el.contains(document.activeElement)) return;
  const d = fichaDoLume = await window.nx.lumeDados().catch(() => null);
  if (!d) { el.innerHTML = `<p class="cfg-nota">Não consegui abrir seus dados.</p>`; return; }
  const vazia = !Object.keys(d.ficha.campos).length && !d.ficha.conferida;
  const valor = (k) => d.ficha.campos[k] ?? (vazia ? d.sugestoes[k] ?? "" : "");
  el.innerHTML = `<form id="meus-dados" autocomplete="off">
    <p class="cfg-nota">${d.ficha.conferida ? "O Lume usa isto para preencher formulários. Fica cifrado neste PC e não vai para a IA." : "Confira, complete o que quiser e salve. O Lume só usa depois disso."}</p>
    <div class="dados-grade">${d.campos.map(([k, n]) => `<label>${escHtml(n)}<input type="text" name="${k}" value="${escHtml(valor(k))}" maxlength="160" spellcheck="false" autocomplete="off"></label>`).join("")}</div>
    <label class="dados-outros">Outros, um por linha<textarea name="outros" rows="3" maxlength="4000" spellcheck="false" placeholder="Nome da mãe: …">${escHtml(d.ficha.outros.map((c) => `${c.nome}: ${c.valor}`).join("\n"))}</textarea></label>
    <div class="home-acoes"><button type="submit" class="primario">Está certo, salvar</button></div>
  </form>`;
}

async function desenharSenhasDoLume(op) {
  const el = document.getElementById("lume-senhas-corpo");
  if (!el) return;
  const r = await window.nx.lumeSenhas(op).catch((e) => ({ erro: String(e?.message ?? e).replace(/^.*Error: /, ""), lista: [] }));
  if (r.erro) { showToast(r.erro); if (op) return; }
  el.innerHTML = `<p class="cfg-nota">O Lume põe a senha só no site ou programa certo e nunca a mostra. Senha de banco não entra.</p>
    <div class="home-list">${r.lista.map((s) => `<div class="home-item">${ico("key", "ico-sm")}<div class="home-item-txt"><span>${escHtml(s.onde)}</span><em>${escHtml(s.usuario || "Sem usuário")}</em></div>
      <button type="button" class="u-ico" data-lume-senha-apagar="${escHtml(s.onde)}" title="Apagar" aria-label="Apagar a senha de ${escHtml(s.onde)}">${ico("trash", "ico-sm")}</button></div>`).join("")}</div>
    <form id="lume-senha-nova" class="atu-form" autocomplete="off">
      <input type="text" name="onde" placeholder="Site ou programa" maxlength="200" spellcheck="false" autocomplete="off">
      <input type="text" name="usuario" placeholder="Usuário" maxlength="120" spellcheck="false" autocomplete="off">
      <input type="password" name="senha" placeholder="Senha" maxlength="200" autocomplete="new-password">
      <button type="submit">Guardar</button>
    </form>`;
  if (op && !r.erro) showToast(op.apagar ? "Apaguei." : "Guardei.");
}

// ── Ensinar e repetir: ele faz uma vez, o Lume guarda os passos pelo nome dos botões ───────
let tarefaAberta = "";
async function desenharTarefasDoLume(op) {
  const el = document.getElementById("lume-tarefas-corpo");
  if (!el) return;
  const r = await window.nx.lumeTarefas(op).catch((e) => ({ lista: [], aviso: String(e?.message ?? e).replace(/^.*Error: /, "") }));
  if (r.aviso) showToast(r.aviso);
  const passo = (t, p, i) => `<li>${p.escreve === null ? `<span>${escHtml(p.texto)}</span>` : `<label><span>Escrever</span><input type="text" data-ensinada-texto="${i}" value="${escHtml(p.escreve)}" maxlength="1500" spellcheck="false"></label>`}
    ${t.passos.length > 1 ? `<button type="button" class="u-ico" data-ensinada-tirar="${i}" title="Tirar este passo" aria-label="Tirar: ${escHtml(p.texto)}">${ico("trash", "ico-sm")}</button>` : ""}</li>`;
  el.innerHTML = `<form id="lume-ensinar" autocomplete="off"><input type="text" name="nome" placeholder="Nome da tarefa" maxlength="60" spellcheck="false" aria-label="Nome da tarefa"><button type="submit" class="primario">Ensinar</button></form>
    <p class="cfg-nota">Faça uma vez do seu jeito e aperte Parar. Depois é só pedir pelo nome, por voz, no Chat ou no celular.</p>
    ${r.lista.map((t) => `<details class="ensinada" data-ensinada="${escHtml(t.id)}"${t.id === tarefaAberta ? " open" : ""}><summary><span>${escHtml(t.nome)}</span><em>${t.passos.length} ${t.passos.length === 1 ? "passo" : "passos"}</em><button type="button" class="primario" data-ensinada-rodar aria-label="Repetir ${escHtml(t.nome)}">Repetir</button></summary>
      <label class="ensinada-nome"><span>Nome</span><input type="text" data-ensinada-nome value="${escHtml(t.nome)}" maxlength="60" spellcheck="false"></label>
      <ol>${t.passos.map((p, i) => passo(t, p, i)).join("")}</ol>
      <button type="button" class="ensinada-apagar" data-ensinada-apagar>Apagar tarefa</button></details>`).join("")}`;
}
document.addEventListener("submit", (e) => {
  if (e.target.id !== "lume-ensinar") return;
  e.preventDefault();
  desenharTarefasDoLume({ ensinar: String(new FormData(e.target).get("nome") ?? "") });
});
document.addEventListener("change", (e) => {
  const id = e.target.closest?.("[data-ensinada]")?.dataset.ensinada;
  if (!id) return;
  tarefaAberta = id;
  if ("ensinadaNome" in e.target.dataset) desenharTarefasDoLume({ salvar: { id, nome: e.target.value } });
  else if (e.target.dataset.ensinadaTexto) desenharTarefasDoLume({ salvar: { id, textos: { [e.target.dataset.ensinadaTexto]: e.target.value } } });
});
document.addEventListener("click", (e) => {
  const b = e.target.closest?.("[data-ensinada] button"), id = b?.closest("[data-ensinada]").dataset.ensinada;
  if (!b) return;
  e.preventDefault(); tarefaAberta = id;
  if ("ensinadaRodar" in b.dataset) desenharTarefasDoLume({ rodar: id });
  else if (b.dataset.ensinadaTirar) desenharTarefasDoLume({ salvar: { id, tirar: Number(b.dataset.ensinadaTirar) } });
  // Dois toques para apagar: não tem volta.
  else if (b.dataset.certeza) { desenharTarefasDoLume({ apagar: id }); showToast("Apaguei."); }
  else { b.dataset.certeza = "1"; b.textContent = "Toque de novo para apagar"; }
});

document.addEventListener("click", async (e) => {
  const c = e.target.closest?.("[data-cursor-cor]");
  if (c) { salvarCursorDoLume({ lumeCor: c.dataset.cursorCor }); return; }
  const a = e.target.closest?.("[data-lume-senha-apagar]");
  if (a) desenharSenhasDoLume({ apagar: a.dataset.lumeSenhaApagar });
});
document.addEventListener("submit", async (e) => {
  if (e.target.id === "meus-dados") {
    e.preventDefault();
    const f = new FormData(e.target), campos = {};
    for (const [k] of fichaDoLume.campos) campos[k] = f.get(k);
    const outros = String(f.get("outros")).split("\n").map((l) => { const i = l.indexOf(":"); return i > 0 ? { nome: l.slice(0, i), valor: l.slice(i + 1) } : null; }).filter(Boolean);
    try { await window.nx.lumeDados({ conferida: true, campos, outros }); document.activeElement?.blur(); showToast("Guardei."); desenharMeusDados(); }
    catch { showToast("Não consegui guardar."); }
  } else if (e.target.id === "lume-senha-nova") {
    e.preventDefault();
    const f = new FormData(e.target);
    desenharSenhasDoLume({ onde: f.get("onde"), usuario: f.get("usuario"), senha: f.get("senha") });
  }
});
