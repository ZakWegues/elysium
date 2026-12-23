// dashboard/js/conheca.js — "Conheça o ELYSIUM" (23/12): o que ele faz de diferente.
//
// Os destaques são os mesmos do celular (NxPalco.DESTAQUES). Abre depois da primeira abertura e no
// fim da lista dos Ajustes. Experimentar leva à tela ou deixa a frase escrita no Chat, sem mandar.

const CONHECA_VISTOS = "elysium-tour-vistos";
let cnhAtual = null, cnhPrimeira = false, cnhVolta = null;

function vistosDoConheca() {
  try { const v = JSON.parse(localStorage.getItem(CONHECA_VISTOS) || "[]"); return Array.isArray(v) ? v : []; } catch { return []; }
}
function resumoDoConheca() { return NxPalco.resumoDoTour(vistosDoConheca()); }

function abrirConheca(primeira = false) {
  document.getElementById("cnh")?.remove();
  cnhPrimeira = primeira;
  cnhVolta = document.activeElement;
  const veu = document.createElement("div");
  veu.id = "cnh";
  veu.className = "u u-veu";
  veu.setAttribute("role", "dialog");
  veu.setAttribute("aria-modal", "true");
  veu.setAttribute("aria-label", "Conheça o ELYSIUM");
  document.body.appendChild(veu);
  mostrarDestaque(null);
}

function fecharConheca() {
  document.getElementById("cnh")?.remove();
  desenharHub();
  if (cnhVolta?.isConnected) cnhVolta.focus({ preventScroll: true });
  else document.querySelector("#aj-lista [data-conheca]")?.focus({ preventScroll: true });
}

function mostrarDestaque(i) {
  const veu = document.getElementById("cnh"), todos = NxPalco.DESTAQUES;
  if (!veu) return;
  const vistos = vistosDoConheca(), antes = cnhAtual;
  cnhAtual = i;
  if (i === null) {
    const novo = todos.findIndex(d => !vistos.includes(d.id));
    veu.innerHTML = `<div class="cnh-dentro">
      <header class="cnh-topo"><div class="u-cresce"><h2 class="u-t1">Conheça o ELYSIUM</h2><p class="u-leg">${escHtml(resumoDoConheca())}</p></div>
        ${cnhPrimeira ? `<button type="button" class="u-btn fantasma" data-cnh-sair>Pular</button>` : `<button type="button" class="u-ico" data-cnh-sair aria-label="Fechar" title="Fechar (Esc)">${ico("x")}</button>`}</header>
      <div class="cnh-grade">${todos.map((d, k) => `<button type="button" class="cnh-azulejo" data-cnh="${k}" style="--c1:${d.cores[0]};--c2:${d.cores[1]}">
        ${uDesenho(d.desenho, 72)}<b>${escHtml(d.titulo)}</b>${vistos.includes(d.id) ? `<i class="cnh-visto" role="img" aria-label="Visto">${ico("check", "ico-sm")}</i>` : ""}</button>`).join("")}</div>
      <button type="button" class="u-btn acao g cnh-comecar" data-cnh="${Math.max(0, novo)}">${!vistos.length ? "Começar o tour" : novo < 0 ? "Ver de novo" : "Continuar"}</button>
    </div>`;
    veu.querySelector(antes === null ? ".cnh-comecar" : `[data-cnh="${antes}"]`)?.focus();
    return;
  }
  const d = todos[i];
  if (!vistos.includes(d.id)) localStorage.setItem(CONHECA_VISTOS, JSON.stringify([...vistos, d.id]));
  veu.innerHTML = `<section class="cnh-slide" style="--c1:${d.cores[0]};--c2:${d.cores[1]}" aria-labelledby="cnh-titulo">
    <header><button type="button" class="u-ico" data-cnh-grade aria-label="Voltar aos destaques" title="Voltar (Esc)">${ico("arrow-left")}</button>
      <div class="cnh-tracos" role="img" aria-label="${i + 1} de ${todos.length}">${todos.map((_, k) => `<i class="${k <= i ? "feito" : ""}"></i>`).join("")}</div></header>
    <div class="cnh-meio">${uDesenho(d.desenho, 220)}
      <div class="cnh-texto"><h2 id="cnh-titulo">${escHtml(d.titulo)}</h2><p>${escHtml(d.texto)}</p>
        ${d.fala ? `<p class="cnh-fala">“${escHtml(d.fala)}”</p>` : ""}${d.precisa ? `<small>${escHtml(d.precisa)}</small>` : ""}
        <div class="cnh-acoes"><button type="button" class="cnh-principal" data-cnh-usar>Experimentar</button>
          <button type="button" class="cnh-segundo" data-cnh-proximo>${i === todos.length - 1 ? "Terminar" : "Próximo"}</button></div></div></div>
  </section>`;
  veu.querySelector("[data-cnh-proximo]").focus();
}

const cnhProximo = () => mostrarDestaque(cnhAtual < NxPalco.DESTAQUES.length - 1 ? cnhAtual + 1 : null);

function experimentarDestaque(d) {
  document.getElementById("cnh")?.remove();
  desenharHub();
  if (d.fala) {
    switchView("chat");
    switchChatMode("ai");
    const campo = document.getElementById("cmd-input"), tinha = campo.value.trim();
    // O que ele já tinha escrito não se perde.
    campo.value = tinha && tinha !== d.fala ? `${tinha}\n${d.fala}` : d.fala;
    campo.dispatchEvent(new Event("input", { bubbles: true }));
    campo.focus();
    return;
  }
  const [aba, secao] = d.tela.pc.split("/");
  switchView(aba);
  if (secao) abrirSecao(secao);
}

document.addEventListener("click", (e) => {
  if (!e.target.closest("#cnh")) return;
  const azulejo = e.target.closest("[data-cnh]");
  if (azulejo) mostrarDestaque(Number(azulejo.dataset.cnh));
  else if (e.target.closest("[data-cnh-usar]")) experimentarDestaque(NxPalco.DESTAQUES[cnhAtual]);
  else if (e.target.closest("[data-cnh-proximo]")) cnhProximo();
  else if (e.target.closest("[data-cnh-grade]")) mostrarDestaque(null);
  else if (e.target.closest("[data-cnh-sair]")) fecharConheca();
});

// Captura: a janela por cima responde antes das abas. Tab dá a volta dentro dela.
document.addEventListener("keydown", (e) => {
  const veu = document.getElementById("cnh");
  if (!veu) return;
  if (e.key === "Escape") { if (cnhAtual === null) fecharConheca(); else mostrarDestaque(null); }
  else if (e.key === "ArrowRight" && cnhAtual !== null) cnhProximo();
  else if (e.key === "ArrowLeft" && cnhAtual > 0) mostrarDestaque(cnhAtual - 1);
  else if (e.key === "Tab") {
    const b = [...veu.querySelectorAll("button")], ponta = e.shiftKey ? b[0] : b[b.length - 1];
    if (document.activeElement !== ponta && veu.contains(document.activeElement)) return;
    (e.shiftKey ? b[b.length - 1] : b[0]).focus();
  } else return;
  e.preventDefault();
  e.stopPropagation();
}, true);
