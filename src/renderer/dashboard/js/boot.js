// dashboard/js/boot.js — arranque: carrega config/histórico/cards, restaura a aba, ouvintes de foco.
//
// Era um trecho do <script> único do dashboard.html (bloco 76). Scripts clássicos, não
// módulos: o escopo global é um só, e a ORDEM dos <script> no HTML é a ordem em que o
// código estava. Função declarada aqui pode ser chamada de qualquer arquivo em tempo de
// execução; chamada SÍNCRONA no nível do arquivo só pode apontar para arquivo anterior.

// ─────────────────────────────────────────────────
// INIT
// ─────────────────────────────────────────────────
// 25/12: o painel guardado sai da memória. A conversa volta como estava, com o que chegou sem ele.
// Síncrono de propósito: daqui em diante quem grava é esta página, e nada pode chegar no meio.
{
  const r = window.nx.painelPronto();
  if (r?.sessao) {
    desenharConversa(r.sessao);
    r.extras.forEach(anexarExtras);
    for (const t of r.telas) aoChegarTela({ id: t.id, estado: "gerando", msg: t.msg });
    // Com o Chat fora da vista não há o que rolar: o fim aparece na primeira vez que ele abre.
    new ResizeObserver((_e, o) => { if (timeline.clientHeight) { timeline.scrollTop = timeline.scrollHeight; o.disconnect(); } }).observe(timeline);
  }
  desenharTrabalhos(r?.trabalhos);
}

(async () => {
  await Promise.all([loadHistory(), loadConfig(), loadApiKey(), carregarCards()]);
  carregarBolhasChat();
  // Non-blocking telemetry history + insights
  // Refresh every 30 s
  if (!timeline.childElementCount) mostrarChatVazio();
  // Sem a chave da Groq a Ely não responde: a primeira abertura leva em quatro passos.
  if ((await window.nx.chaveGroq().catch(() => null))?.existe === false) abrirPrimeiraVez();
})();

// Recado novo acende o ponto no lado "Celular" do switch — e também na aba Chat, para
// quem estiver em outra tela. Antes isso marcava a aba Caixa, que não existe mais.
window.nx.onMailboxMessage(() => {
  if (chatMode !== "self") document.getElementById("chat-tab-self")?.classList.add("tem-novidade");
  if (layoutEl.getAttribute("data-view") !== "chat") {
    document.querySelector('.vtab[data-view="chat"]')?.classList.add("has-news");
  }
});

// Restaura a última aba. `body.tabs` esconde os botões de gaveta, que não fazem mais
// sentido — as gavetas não deslizam mais.
document.body.classList.add("tabs");
try {
  let salva = localStorage.getItem(VIEW_KEY);   // `let`: a linha de baixo reatribui (era const e lançava)
  if (salva === "programas") salva = "pc";   // nome antigo da aba, gravado antes do bloco 66
  if (salva && document.querySelector(`.vtab[data-view="${salva}"]`)) switchView(salva);
  else switchView("inicio");
} catch { switchView("inicio"); }

// As bolhas trocam a cada volta para a janela — é o que faz a tela ter algo novo a dizer
// sem ficar redesenhando sozinha o tempo todo. O debounce existe porque `focus` e
// `visibilitychange` disparam juntos ao restaurar, e sem ele seriam dois sorteios.
let reSorteio = 0;
function reabriu() {
  const view = layoutEl.getAttribute("data-view");
  clearTimeout(reSorteio);
  if (view === "chat") { carregarBolhasChat(); return; }
  if (view !== "inicio") return;
  reSorteio = setTimeout(() => atualizarInicio().then(ligarArrasto), 120);
}
window.addEventListener("focus", reabriu);
document.addEventListener("visibilitychange", () => { if (!document.hidden) reabriu(); });

// A configuração dos cards chega depois do boot; redesenha assim que ela existir.
carregarCards().then(() => {
  if (layoutEl.getAttribute("data-view") === "inicio") atualizarInicio().then(ligarArrasto);
});

// Os desenhos fixos do HTML (rodapé da Hoje).
for (const el of document.querySelectorAll("i[data-desenho]")) el.outerHTML = uDesenho(el.dataset.desenho, 24);

// ─────────────────────────────────────────────────
// EM USO? (janelaParada.ts pergunta antes de soltar o painel guardado)
// ─────────────────────────────────────────────────
/** Algo aqui some se o painel sair da memória? Na dúvida, sim. Estado novo que só vive na página entra aqui. */
function painelEmUso() {
  const t = timerEstado;
  return appState !== "idle" || ttsFalando || aoVivo.ligado || !!bolhaEmCurso || telasGerando.size > 0
    || anexosPendentes.length > 0 || !!bolhaEmEdicao
    || !!timeline.querySelector(".bubble.reply")   // a conversa ao vivo só existe na tela
    || !!t.fim || t.restaMs !== t.totalMs
    || ["editar", "editarFicha", "ficha", "resumo"].includes(acad.tela.t) || !!acad.salvar || !!acad.encerrou
    || !!est.foto || ["correcao", "resultado"].includes(estRota().nome)
    || !!document.querySelector("#gaveta-veu.aberto, #paleta-veu.aberto, .u-veu, .confirma-veu, .tela-cheia")
    || [...document.querySelectorAll("input, textarea, select")].some(campoMexido);
}
/** O campo está diferente de como a tela o desenhou. Régua e cor gravam na hora; a paleta limpa ao abrir. */
function campoMexido(c) {
  if (c.readOnly || c.id === "paleta-input" || c.type === "range" || c.type === "color") return false;
  // Fora de formulário, chave e lista gravam no clique.
  if (c.type === "checkbox" || c.type === "radio") return !!c.form && c.checked !== c.defaultChecked;
  if (c.tagName === "SELECT") return !!c.form && c.selectedIndex !== Math.max(0, [...c.options].findIndex((o) => o.defaultSelected));
  return c.value !== c.defaultValue;
}
