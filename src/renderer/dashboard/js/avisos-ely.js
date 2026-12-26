// ── A Ely puxa conversa: o controle (21/12) ──────────────────────────────────────────────
// Quantas vezes por dia, sobre o quê, assuntos bloqueados e o que ela disse por último, com
// Gostei / Não gostei. No chat, os mesmos dois botões vêm embaixo de cada fala dela.

let controleAvisos = null;

function botoesDeGosto(id, op) {
  return `<span class="gosto" data-gosto-id="${escHtml(id)}">
    <button type="button" data-gosto="1" aria-pressed="${op === "gostou"}" title="Gostei: pode falar mais disso">${ico("thumbs-up", "ico-sm")}</button>
    <button type="button" data-gosto="0" aria-pressed="${op === "nao"}" title="Não gostei: falar menos disso">${ico("thumbs-down", "ico-sm")}</button>
  </span>`;
}

function pintarAvisosEly() {
  const alvo = document.getElementById("avisos-ely-corpo"), c = controleAvisos;
  if (!alvo || !c) return;
  const quando = (em) => new Date(em).toLocaleString("pt-BR", { weekday: "short", hour: "2-digit", minute: "2-digit" });
  alvo.innerHTML = `
    <p class="cfg-nota" style="margin-top:0">Às vezes a Ely fala primeiro: um compromisso chegando, uma tarefa do dia, uma novidade. Nunca de noite, em jogo ou no foco.</p>
    <h4 class="ave-tit">Quantas vezes por dia</h4>
    <div class="ave-seg" role="radiogroup" aria-label="Quantas vezes por dia">${[0, 1, 2, 3, 4, 5, 6].map(n =>
      `<button type="button" role="radio" aria-checked="${n === c.porDia}" data-ave-dia="${n}">${n || "Nunca"}</button>`).join("")}</div>
    <p class="cfg-nota ave-hoje">${c.porDia ? `Hoje ela já falou ${c.hoje === 1 ? "1 vez" : `${c.hoje} vezes`}.` : "Ela só responde quando você chama."}</p>
    <div class="ave-resto${c.porDia ? "" : " apagado"}">
      <h4 class="ave-tit">Sobre o quê</h4>
      ${c.tipos.map(t => `<label class="ave-linha"><span>${escHtml(t.rotulo)}</span>
        <span class="cfg-switch"><input type="checkbox" data-ave-tipo="${t.tipo}"${t.ligado ? " checked" : ""}><span></span></span></label>`).join("")}
      <h4 class="ave-tit">Assuntos que não quero</h4>
      <div class="ave-assuntos">${c.semAssuntos.map(a => `<span class="ave-ficha">${escHtml(a)}<button type="button" data-ave-tirar="${escHtml(a)}" title="Liberar ${escHtml(a)}">${ico("x", "ico-sm")}</button></span>`).join("")}
        <form data-ave-form><input name="assunto" maxlength="40" autocomplete="off" placeholder="${c.semAssuntos.length ? "Mais um…" : "Ex.: futebol"}" aria-label="Assunto que não quero"></form></div>
      ${c.aprendi?.length ? `<h4 class="ave-tit">O que aprendi com você</h4><div class="ave-assuntos">${c.aprendi.map(a => `<span class="ave-ficha">${escHtml(a)}</span>`).join("")}<button type="button" class="gosto-bloquear" data-ave-esquecer>Esquecer isso</button></div>` : ""}
      ${c.recentes.length ? `<h4 class="ave-tit">O que ela falou</h4>${c.recentes.map(r => `<div class="ave-dita"><div><span>${escHtml(r.texto)}</span><em>${escHtml(quando(r.em))}</em></div>${botoesDeGosto(r.id, r.op)}</div>`).join("")}` : ""}
    </div>`;
}

async function desenharAvisosEly() {
  try { controleAvisos = (await window.nx.rpc("iniciativas.get")).result?.controle ?? null; } catch { controleAvisos = null; }
  pintarAvisosEly();
}

async function salvarAvisosEly(mudanca) {
  const r = await window.nx.rpc("iniciativas.salvar", mudanca).catch(() => null);
  if (!r?.result?.controle) { showToast(r?.error ?? "Não consegui salvar.", true); return; }
  controleAvisos = r.result.controle;
  cfgAtual.iniciativasPorDia = controleAvisos.porDia;
  pintarAvisosEly();
}

document.getElementById("avisos-ely-corpo")?.addEventListener("click", (e) => {
  const dia = e.target.closest("[data-ave-dia]"), tirar = e.target.closest("[data-ave-tirar]");
  if (e.target.closest("[data-ave-esquecer]")) void salvarAvisosEly({ esquecerAprendido: true });
  else if (dia) void salvarAvisosEly({ porDia: Number(dia.dataset.aveDia) });
  else if (tirar) void salvarAvisosEly({ semAssuntos: controleAvisos.semAssuntos.filter(a => a !== tirar.dataset.aveTirar) });
});
document.getElementById("avisos-ely-corpo")?.addEventListener("change", (e) => {
  const t = e.target.closest("[data-ave-tipo]");
  if (t) void salvarAvisosEly({ tipo: t.dataset.aveTipo, ligado: t.checked });
});
document.getElementById("avisos-ely-corpo")?.addEventListener("submit", async (e) => {
  e.preventDefault();
  const novo = e.target.elements.assunto.value.trim();
  if (!novo) return;
  await salvarAvisosEly({ semAssuntos: [...controleAvisos.semAssuntos, novo] });
  document.querySelector("[data-ave-form] input")?.focus();
});

// Gostei / Não gostei, no chat e na lista. Não gostou de uma novidade: dá para bloquear o assunto.
document.addEventListener("click", async (e) => {
  const b = e.target.closest("[data-gosto]");
  if (b) {
    const caixa = b.closest("[data-gosto-id]"), gostou = b.dataset.gosto === "1";
    const r = await window.nx.rpc("iniciativas.opinar", { id: caixa.dataset.gostoId, gostou }).catch(() => null);
    if (!r?.result) { showToast(r?.error ?? "Não consegui anotar.", true); return; }
    controleAvisos = r.result.controle;
    for (const x of caixa.querySelectorAll("[data-gosto]")) x.setAttribute("aria-pressed", String(x === b));
    showToast(r.result.fala);
    const assunto = caixa.dataset.assunto;
    caixa.querySelector(".gosto-bloquear")?.remove();
    if (!gostou && assunto) caixa.insertAdjacentHTML("beforeend", `<button type="button" class="gosto-bloquear" data-gosto-bloquear="${escHtml(assunto)}">Nunca sobre ${escHtml(assunto)}</button>`);
    return;
  }
  const bloq = e.target.closest("[data-gosto-bloquear]");
  if (!bloq) return;
  await salvarAvisosEly({ semAssuntos: [...(controleAvisos?.semAssuntos ?? []), bloq.dataset.gostoBloquear] });
  bloq.remove();
  showToast("Certo, não falo mais disso por conta própria.");
});
