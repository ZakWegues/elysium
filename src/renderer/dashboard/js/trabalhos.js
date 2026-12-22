// dashboard/js/trabalhos.js — o cartão das tarefas de segundo plano no chat (21/12).
//
// Um cartão por trabalho: a etapa de agora com "Parar"; a pergunta com Sim/Não quando algo não tem
// volta; e, no fim, o resumo com os arquivos para abrir. Usa `timeline`, `escHtml`, `ico`,
// `isAtBottom`, `scrollToBottom` e `showToast` do núcleo e do chat.

function htmlDoTrabalho(t) {
  const viva = t.estado === "fila" || t.estado === "fazendo";
  const selo = { fila: "Na fila", fazendo: t.pergunta ? "Precisa de você" : "Trabalhando", pronta: "Pronto", falhou: "Não deu", parada: "Parado" }[t.estado];
  const corpo = t.pergunta
    ? `<p class="trab-fala">${escHtml(t.pergunta)}</p>
       <div class="trab-acoes"><button type="button" class="trab-sim" data-trab="sim">Pode fazer</button><button type="button" data-trab="nao">Não</button></div>`
    : viva
      ? `<div class="trab-etapa"><span>${escHtml(t.etapa || "Esperando a vez…")}</span><button type="button" data-trab="parar">Parar</button></div>`
      : `<p class="trab-fala">${escHtml(t.resultado)}</p>${(t.arquivos ?? []).map((c, i) => `
        <div class="trab-arquivo">${ico("file-text", "ico-sm")}<b title="${escHtml(c)}">${escHtml(c.split(/[\\/]/).pop())}</b>
          <button type="button" class="trab-sim" data-trab="abrir" data-i="${i}">Abrir</button>
          <button type="button" data-trab="celular" data-i="${i}" title="Mandar para o celular" aria-label="Mandar para o celular">${ico("smartphone", "ico-sm")}</button></div>`).join("")}`;
  return `<header><i class="trab-luz"></i><span>${selo}</span></header><h4>${escHtml(t.pedido)}</h4>${corpo}`;
}

function desenharTrabalhos(lista) {
  for (const t of [...(lista ?? [])].reverse()) {
    if (t.tipo !== "hermes") continue;
    let el = timeline.querySelector(`.trabalho[data-id="${CSS.escape(t.id)}"]`);
    const noFim = isAtBottom();
    if (!el) {
      document.getElementById("chat-vazio")?.remove();
      el = document.createElement("section");
      el.dataset.id = t.id;
      el.setAttribute("aria-live", "polite");
      timeline.appendChild(el);
    }
    el.className = `trabalho ${t.pergunta ? "pergunta" : t.estado}`;
    const html = htmlDoTrabalho(t);
    if (el.dataset.html !== html) { el.innerHTML = html; el.dataset.html = html; }
    if (noFim) scrollToBottom();
  }
}

timeline.addEventListener("click", async (e) => {
  const b = e.target.closest("[data-trab]");
  if (!b) return;
  const id = b.closest(".trabalho").dataset.id, acao = b.dataset.trab;
  b.disabled = true;
  const r = acao === "parar" ? await window.nx.rpc("tarefas.fundo.parar", { id })
    : acao === "sim" || acao === "nao" ? await window.nx.rpc("tarefas.fundo.responder", { id, sim: acao === "sim" })
      : await window.nx.rpc("tarefas.fundo.arquivo", { id, indice: Number(b.dataset.i), para: acao === "celular" ? "celular" : "pc" });
  b.disabled = false;
  if (r?.error) showToast(r.error, true);
  else if (acao === "celular") showToast(r.result.message);
});

window.nx.onTarefasDeFundo?.(desenharTrabalhos);
// O dashboard recarregou no meio de um trabalho: o cartão volta.
window.nx.rpc("tarefas.fundo").then((r) => desenharTrabalhos((r?.result?.tarefas ?? []).filter((t) => !t.fimEm))).catch(() => {});
