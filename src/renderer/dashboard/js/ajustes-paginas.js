// dashboard/js/ajustes-paginas.js — 21/12: os Ajustes em grupos, os mesmos do celular
// (elysium-m/src/lib/ajustesIndice.ts): lista à esquerda, página à direita, busca no alto.
//
// Cada página é montada UMA vez e fica no DOM; trocar de página só mostra e esconde. As linhas
// do esquema AJUSTES (js/ajustes.js) entram em `campos`; o que já era markup do dashboard.html
// é movido para o bloco dele em `nos` (os mesmos nós, com os ouvintes que já tinham).

const PAGINAS_AJUSTES = [
  { id: "voce", titulo: "Você", icone: "user", area: "ely",
    resumo: (c) => [c.nomeDoUsuario, c.climaCidade].filter(Boolean).join(" · ") || "Nome, cidade e contas",
    blocos: [
      { titulo: "Como a Ely te trata", campos: ["nomeDoUsuario", "tratamento", "instrucoesPessoais"] },
      { titulo: "O que ela sabe", link: { titulo: "Memória", detalhe: "Fatos e conversas que ela lembra", icone: "bookmark", abrir: () => abrirPainelPc("memoria") } },
      { id: "clima", titulo: "Clima", nos: ["#sec-clima"] },
      { id: "escola", titulo: "Escola (ETEC)", nos: ["#sec-escola"], aoAbrir: () => desenharEscola() },
      { id: "agenda", titulo: "Google Agenda", nos: ["#sec-agenda"], aoAbrir: () => desenharAgenda() },
      // 22/12: o aviso mandava "conectar de novo nos Ajustes", e aqui não havia onde.
      { titulo: "Spotify", link: { titulo: "Reconectar o Spotify", detalhe: "Abre a autorização no navegador; é só aceitar", icone: "music",
        abrir: () => window.nx.spotifyLogin().then(() => showToast("Terminando no navegador…"), () => showToast("Não consegui abrir o login do Spotify.")) } },
    ] },
  { id: "ely", titulo: "Ely", icone: "message-circle", area: "ely",
    resumo: (c) => (c.vozProvedor === "voicestudio" ? "VoiceStudio" : c.vozProvedor === "edge" ? "Voz da Microsoft" : `Voz ${c.vozGemini || "Kore"}`),
    abas: [["conversa", "Conversa"], ["voz", "Voz"], ["ouvir", "Ouvir"], ["modos", "Modos"], ["comandos", "Comandos"]],
    blocos: [
      { aba: "conversa", titulo: "Respostas", campos: ["estiloResposta", "respostasInterativas", "telasComInternet"] },
      { aba: "conversa", titulo: "Botões de resposta", campos: ["respostasRapidas", "respostasProntas"] },
      { aba: "conversa", titulo: "Sem censura", campos: ["semCensura", "semCensuraSoLocal"] },
      { aba: "conversa", avancado: true, campos: ["chatHistoryTurns", "chatIdleResetMs"] },
      { aba: "voz", titulo: "Quem fala", campos: ["vozProvedor", "vozGemini", "voice", "voiceStudioVoz", "_amostra"] },
      { aba: "voz", titulo: "Jeito de falar", campos: ["velocidadeFala", "falaAntecipada", "vozBaixaDeNoite"] },
      { aba: "voz", titulo: "Cota", campos: ["_cota"], aoAbrir: () => desenharCota() },
      { aba: "ouvir", titulo: "Chamar a Ely", campos: ["palavraDeAtivacao", "continuarConversa", "somDeEscuta"] },
      { aba: "ouvir", titulo: "Interromper", campos: ["interromperFalando", "interromperComQualquerFala"] },
      { aba: "ouvir", titulo: "Ditado", campos: ["ditadoLimpo"] },
      { aba: "ouvir", avancado: true, campos: ["silenceMs", "maxRecordMs"] },
      { aba: "modos", id: "modos", nos: ["#sec-modos"], aoAbrir: () => desenharModosAjustes() },
      { aba: "comandos", id: "comandos", titulo: "Comandos de IA", nos: ["#sec-comandos"], aoAbrir: () => desenharComandos() },
      { aba: "comandos", id: "recentes", titulo: "O que você mais pede", nos: ["#sec-recentes"] },
    ] },
  { id: "lume", titulo: "Lume", icone: "navigation", area: "hoje",
    resumo: (c) => `${{ basico: "Básico", colorido: "Colorido" }[c.lumeDesign] ?? "Galático"} · ${(c.atalhoFlutuante || "sem atalho").replace("Control", "Ctrl").replace("Space", "Espaço").replace("PageDown", "Page Down")}`,
    abas: [["jeito", "Jeito"], ["dados", "Meus dados"], ["senhas", "Senhas"], ["ensinar", "Ensinar"]],
    blocos: [
      { aba: "jeito", titulo: "Cursor", nos: ["#sec-lume-cursor"], aoAbrir: () => desenharCursorDoLume() },
      { aba: "jeito", titulo: "Privacidade", campos: ["lumeBloqueados"] },
      { aba: "jeito", link: { titulo: "Visual do Lume", detalhe: "Galático, Básico ou Colorido, em Aparência", icone: "droplet", abrir: () => abrirSecao("aparencia") } },
      { aba: "jeito", link: { titulo: "Abrir o Lume", detalhe: "A tela ao vivo, a conversa e os passos", icone: "maximize", abrir: () => window.nx.abrirLume() } },
      { aba: "dados", id: "meus-dados", nos: ["#sec-meus-dados"], aoAbrir: () => desenharMeusDados() },
      { aba: "senhas", id: "lume-senhas", nos: ["#sec-lume-senhas"], aoAbrir: () => desenharSenhasDoLume() },
      { aba: "ensinar", id: "lume-tarefas", nos: ["#sec-lume-tarefas"], aoAbrir: () => desenharTarefasDoLume() },
    ] },
  { id: "aparencia", titulo: "Aparência", icone: "droplet", area: "clima",
    resumo: (c) => { const t = THEMES[c.theme]; return t ? `${NOME_DO_ESTILO[t.grupo]} · ${t.name}` : "Tema"; },
    blocos: [
      { nos: ["#theme-swatches"] },
      { campos: ["temaJunto"] },
      { titulo: "Barra de abas", nos: ["#barra-opcoes"] },
      { titulo: "Movimento e bateria", campos: ["movimento", "vidroLiquido", "esferaChat"] },
    ] },
  { id: "avisos", titulo: "Notificações", icone: "bell", area: "hoje",
    resumo: (c) => ((c.iniciativasPorDia ?? 4) ? `Ely puxa conversa até ${c.iniciativasPorDia ?? 4}× por dia` : "A Ely só responde"),
    blocos: [
      { titulo: "Ely puxa conversa", nos: ["#sec-avisos-ely"], aoAbrir: () => desenharAvisosEly() },
      { titulo: "Resumo da manhã", campos: ["resumoAutomatico", "resumoHoras"] },
    ] },
  { id: "pc", titulo: "PC", icone: "cpu", area: "pc",
    resumo: (c) => (c.cerebro === "hermes" ? "Cérebro Hermes" : "Cérebro rápido"),
    abas: [["cerebro", "Cérebro"], ["chaves", "Chaves"], ["atalhos", "Atalhos"], ["windows", "Windows"]],
    blocos: [
      { aba: "cerebro", titulo: "Quem responde", nos: ["#linha-provedores", "#hermes-estado"], campos: ["cerebro", "viaRapida"], aoAbrir: () => desenharEstadoHermes() },
      { aba: "cerebro", titulo: "Trabalhos do Hermes", campos: ["hermesQuando", "hermesContextoPessoal"] },
      { aba: "cerebro", titulo: "Reserva neste PC", campos: ["ollamaReserva", "evitarGpuOcupada"] },
      { aba: "cerebro", avancado: true, campos: ["routerProvider", "chatProvider", "ollamaRouterModel", "cerebroFerramentas", "fallbackToGroq", "sttModel", "routerModel", "brainModel"] },
      { aba: "chaves", nota: "Ficam só neste PC. Nenhuma é paga.", nos: ["#linha-groq", "#sec-gemini"] },
      { aba: "atalhos", nos: ["#sec-atalho"] },
      { aba: "windows", campos: ["autoLaunch"] },
    ] },
  { id: "conexao", titulo: "Conexão e aparelhos", icone: "wifi", area: "planos",
    resumo: () => { const n = conexoesVistas.filter(c => c.estado === "parado").length; return n ? `${n} ${n === 1 ? "parada" : "paradas"}` : "Celular, IAs, Spotify, clima e Escola"; },
    aoAbrir: () => loadPairing(),
    blocos: [
      { id: "conexoes", titulo: "Tudo que a Ely usa", nos: ["#lista-conexoes"], aoAbrir: () => desenharConexoes() },
      { id: "celular", titulo: "Parear o celular", nos: ["#orbe-pop > .pop-corpo"] },
      { titulo: "Ely no celular sem o PC", nos: ["#linha-chaves-celular"] },
      { titulo: "Acesso de fora", campos: ["acessoRemotoNaSaude"] },
    ] },
  { id: "sobre", titulo: "Sobre e ajuda", icone: "info", area: null,
    resumo: () => (atualizacaoAtual?.desktop?.pronto ? `Versão ${atualizacaoAtual.desktop.versao} pronta` : "Versão, cópia e diagnóstico"),
    aoAbrir: () => { desenharSobre(); desenharAtualizacao(); },
    blocos: [
      { titulo: "Versão", nos: ["#sobre-atualizacao"], campos: ["atualizarDeMadrugada"] },
      { titulo: "Cópia e diagnóstico", nos: ["#sec-dados"] },
      { titulo: "Este PC", nos: ["#sobre-corpo"] },
    ] },
  { id: "perigo", titulo: "Zona de perigo", icone: "alert", area: null,
    resumo: () => "Trocar o token, importar cópia",
    blocos: [{ nos: ["#sec-perigo"] }] },
];

/** Os ids de antes da reorganização (a Ely, a paleta e o Início ainda mandam alguns). */
const AJUSTES_ANTIGOS = {
  atalho: ["pc", "atalhos"], cerebro: ["pc", "cerebro"], voz: ["ely", "voz"], conversa: ["ely", "conversa"], sistema: ["pc", "windows"],
  "avisos-ely": ["avisos"], memoria: ["voce"], dados: ["sobre"], chaves: ["pc", "chaves"], pareamento: ["conexao"],
};

/** Sinônimos da busca, por chave do esquema ou pelo começo do nome da linha. */
const PALAVRAS_AJUSTES = {
  nomeDoUsuario: "apelido quem sou", tratamento: "chefe senhor apelido", instrucoesPessoais: "preferencias jeito instrucoes personalidade",
  estiloResposta: "curto longo direto detalhado", respostasRapidas: "botoes sim nao", respostasInterativas: "telas graficos quiz",
  vozProvedor: "falar tts microsoft gemini", velocidadeFala: "rapido devagar", vozBaixaDeNoite: "volume noite", palavraDeAtivacao: "ei ely acordar microfone",
  ditadoLimpo: "digitar escrever falando", movimento: "animacao efeitos desempenho", vidroLiquido: "transparencia lente desfoque", esferaChat: "bolota planeta", lumeBloqueados: "privado banco nao ver bloquear",
  resumoAutomatico: "bom dia briefing manha", cerebro: "modelo ia inteligencia hermes", hermesQuando: "segundo plano tarefas criar documento",
  ollamaReserva: "local offline modelo", evitarGpuOcupada: "jogo placa de video", autoLaunch: "ligar junto inicializar windows", atualizarDeMadrugada: "atualizacao instalar versao",
  acessoRemotoNaSaude: "tailscale vpn fora de casa", semCensura: "recusa livre", chatHistoryTurns: "memoria contexto", silenceMs: "microfone parar",
  _cota: "limite acabou gemini", somDeEscuta: "barulho som",
};
const EXTRAS_DA_BUSCA = [
  ["aparencia", null, "Design de cada lugar", "visual do lume galatico basico colorido inicio central widgets capsula"],
  ["lume", null, "Velocidade do cursor", "ritmo rapido calmo devagar mouse lume"],
  ["lume", null, "Cor do cursor", "mouse seta pintar lume"],
  ["lume", "dados", "Meus dados", "formulario nome endereco cpf telefone preencher"],
  ["lume", "senhas", "Senhas do Lume", "login cofre entrar"],
  ["aparencia", null, "Estilo", "tema basico glass vidro stark noite dark"],
  ["aparencia", null, "Claro ou escuro", "modo claro modo escuro branco preto automatico"],
  ["aparencia", null, "Cor de destaque", "cores dourado mare crepusculo neon"],
  ["aparencia", null, "Fundo", "papel de parede imagem wallpaper"],
  ["aparencia", null, "Barra de abas", "menu lado esquerda topo"],
  ["voce", null, "Memória", "fatos lembrancas esquecer o que sabe"],
  ["voce", null, "Escola (ETEC)", "classroom nsa notas"],
  ["voce", null, "Google Agenda", "calendario compromissos"],
  ["avisos", null, "Ely puxa conversa", "iniciativa quantas vezes assuntos falar sozinha notificacao barulho incomodar silencio"],
  ["ely", "modos", "Modos", "entrevistador matematica ingles"],
  ["ely", "comandos", "Comandos de IA", "corrigir traduzir resumir"],
  ["conexao", null, "Tudo que a Ely usa", "conexoes funcionando parado groq gemini openrouter spotify clima ponte classroom nsa status"],
  ["conexao", null, "Parear o celular", "qr codigo token conectar telefone"],
  ["sobre", null, "Conheça o ELYSIUM", "tutorial tour ajuda como usar funcionalidades o que faz"],
  ["sobre", null, "Versão", "atualizar atualizacao"],
  ["sobre", null, "Copiar diagnóstico", "log problema erro"],
  ["sobre", null, "Exportar uma cópia", "backup copia de seguranca tudo"],
  ["perigo", null, "Trocar o token do celular", "desparear desconectar"],
  ["perigo", null, "Importar uma cópia", "backup restaurar"],
];

/** Linhas que só fazem sentido com outra ligada: fora disso, somem. */
const AJUSTE_SO_SE = {
  vozGemini: (c) => c.vozProvedor !== "edge", voiceStudioVoz: (c) => c.vozProvedor === "voicestudio",
  semCensuraSoLocal: (c) => !!c.semCensura, resumoHoras: (c) => !!c.resumoAutomatico, respostasProntas: (c) => !!c.respostasRapidas,
  interromperComQualquerFala: (c) => !!c.interromperFalando, hermesContextoPessoal: (c) => c.hermesQuando !== "nunca" || c.cerebro === "hermes",
};
function esconderSemUso() {
  for (const [k, vale] of Object.entries(AJUSTE_SO_SE)) { const l = document.querySelector(`#aj-pagina [data-campo="${k}"]`); if (l) l.hidden = !vale(cfgAtual); }
}

let ajAtual = { pagina: "voce", aba: {} };
let ajMontado = false;

const ajCampo = (chave) => AJUSTES.flatMap(g => g.campos).find(c => c.chave === chave);
const ajEl = (id) => document.getElementById(id);

/** A primeira frase da explicação aparece; o resto abre no "mais". Pura. */
function partirDica(dica) {
  const m = /^(.{12,}?[.!?])\s+(?=\S)/.exec(dica);
  return m && dica.length > 90 ? [m[1], dica.slice(m[0].length)] : [dica, ""];
}

function linhaDeAjuste(c, v) {
  let controle, larga = false;
  if (c.tipo === "select") {
    controle = `<select data-cfg="${c.chave}" aria-label="${escHtml(c.rotulo)}">` + c.opcoes.map(([val, txt]) =>
      `<option value="${escHtml(val)}"${val === v ? " selected" : ""}>${escHtml(txt)}</option>`).join("") + `</select>`;
  } else if (c.tipo === "bool") {
    controle = `<input type="checkbox" class="u-liga" data-cfg="${c.chave}"${v ? " checked" : ""} aria-label="${escHtml(c.rotulo)}">`;
  } else if (c.tipo === "faixa") {
    // `Number(v) || min` transformava o 0 legítimo (velocidade normal) no mínimo da faixa.
    const num = v === undefined || v === null || v === "" || !Number.isFinite(Number(v)) ? c.min : Number(v);
    controle = `<div class="cfg-faixa">
      <input type="range" data-cfg="${c.chave}" min="${c.min}" max="${c.max}" step="${c.passo}" value="${num}" aria-label="${escHtml(c.rotulo)}">
      <span class="cfg-faixa-val" data-val-de="${c.chave}">${escHtml(valorLegivel(c, num))}</span></div>`;
  } else if (c.tipo === "lista") {
    larga = true;
    controle = `<textarea data-cfg="${c.chave}" data-lista="${c.maximo ?? 6}" aria-label="${escHtml(c.rotulo)}" rows="4" maxlength="${c.maximo ? 4000 : 400}" spellcheck="false">${escHtml(Array.isArray(v) ? v.join("\n") : "")}</textarea>`;
  } else if (c.tipo === "acao") {
    controle = `<button type="button" class="u-btn p" data-acao="${c.acao}">${escHtml(c.botao)}</button>`;
  } else if (c.tipo === "info") {
    larga = true;
    controle = `<span class="cfg-info" data-info="${c.chave}">…</span>`;
  } else if (c.tipo === "area") {
    larga = true;
    controle = `<textarea data-cfg="${c.chave}" aria-label="${escHtml(c.rotulo)}" rows="4" maxlength="1500" placeholder="Como você quer que ela responda…">${escHtml(String(v ?? ""))}</textarea>`;
  } else {
    controle = `<input type="text" data-cfg="${c.chave}" aria-label="${escHtml(c.rotulo)}" value="${escHtml(String(v ?? ""))}" spellcheck="false">`;
  }
  const [curta, resto] = c.dica ? partirDica(c.dica) : ["", ""];
  return `<div class="cfg-row${larga ? " larga" : ""}" data-campo="${c.chave}">
    <label>${escHtml(c.rotulo)}${curta ? `<small>${escHtml(curta)}${resto ? ` <span class="aj-resto" hidden>${escHtml(resto)}</span><button type="button" class="aj-mais" aria-expanded="false">mais</button>` : ""}</small>` : ""}</label>
    <div class="cfg-controle">${controle}</div></div>`;
}

/** Monta as oito páginas (uma vez) e põe dentro delas os nós que já existiam no HTML. */
function montarAjustes() {
  if (ajMontado) return;
  const raiz = ajEl("aj-pagina");
  if (!raiz) return;
  ajMontado = true;
  try { ajAtual = { ...ajAtual, ...JSON.parse(localStorage.getItem("elysium-ajustes") || "{}") }; } catch { /* começa em Você */ }
  if (!PAGINAS_AJUSTES.some(p => p.id === ajAtual.pagina)) ajAtual.pagina = "voce";
  for (const p of PAGINAS_AJUSTES) {
    const pag = document.createElement("section");
    pag.className = "aj-pag"; pag.dataset.pag = p.id; pag.hidden = true;
    pag.innerHTML = `<header class="aj-pag-topo"><button type="button" class="u-ico aj-voltar" aria-label="Voltar" title="Voltar (Esc)">${ico("arrow-left")}</button><h2 class="u-t1">${escHtml(p.titulo)}</h2></header>
      ${p.abas ? `<div class="u-seg aj-abas" role="tablist">${p.abas.map(([id, nome]) => `<button type="button" role="tab" data-aj-aba="${id}">${escHtml(nome)}</button>`).join("")}</div>` : ""}`;
    for (const b of p.blocos) {
      const el = document.createElement(b.avancado ? "details" : "div");
      el.className = "aj-bloco" + (b.avancado ? " aj-avancado" : "");
      if (b.aba) el.dataset.aba = b.aba;
      if (b.id) el.dataset.bloco = b.id;
      el.innerHTML = (b.avancado ? `<summary class="u-sec">Avançado ${ico("chevron-down", "ico-sm")}</summary>` : b.titulo ? `<h3 class="u-sec">${escHtml(b.titulo)}</h3>` : "")
        + (b.nota ? `<p class="u-mini">${escHtml(b.nota)}</p>` : "")
        + (b.link ? `<div class="u-grupo">${uLinha({ ...b.link, area: p.area, atrs: `type="button" data-aj-link` })}</div>` : `<div class="u-grupo aj-corpo"></div>`);
      const corpo = el.querySelector(".aj-corpo");
      for (const sel of b.nos ?? []) document.querySelectorAll(sel).forEach(no => corpo.appendChild(no));
      if (b.campos) corpo.insertAdjacentHTML("beforeend", `<div class="aj-campos" data-campos="${b.campos.join(",")}"></div>`);
      if (b.link) el.querySelector("[data-aj-link]").addEventListener("click", b.link.abrir);
      pag.appendChild(el);
    }
    raiz.appendChild(pag);
  }
}

/** Redesenha as linhas do esquema e a lista; chamada a cada leitura da configuração. */
function desenharAjustes(cfg) {
  cfgAtual = cfg ?? {};
  montarAjustes();
  document.querySelectorAll("#aj-pagina .aj-campos").forEach(alvo => {
    alvo.innerHTML = alvo.dataset.campos.split(",").map(k => { const c = ajCampo(k); return c ? linhaDeAjuste(c, cfgAtual[k]) : ""; }).join("");
  });
  esconderSemUso();
  desenharHub();
  if (layoutEl.dataset.view === "ajustes") mostrarPagina(ajAtual.pagina, null, { sozinha: true });
}

function desenharHub() {
  const lista = ajEl("aj-lista");
  if (!lista) return;
  lista.innerHTML = PAGINAS_AJUSTES.map(p => `
    <button type="button" class="aj-item${p.id === "perigo" ? " perigo" : ""}" data-secao-id="${p.id}"${p.id === ajAtual.pagina ? ' aria-current="page"' : ""}>
      <span class="u-area" ${p.area ? `style="--area:var(--area-${p.area})"` : ""}>${ico(p.icone)}</span>
      <span class="u-cresce"><b>${escHtml(p.titulo)}</b><small>${escHtml(String(p.resumo(cfgAtual) ?? ""))}</small></span>
    </button>`).join("") + `
    <button type="button" class="aj-item" data-conheca>
      <span class="u-area" style="--area:var(--area-ely)">${ico("sparkles")}</span>
      <span class="u-cresce"><b>Conheça o ELYSIUM</b><small>${escHtml(resumoDoConheca())}</small></span>
    </button>`;
}

/** Mostra uma página (e a aba dela). `sozinha` = redesenho, sem entrar na página na janela estreita. */
function mostrarPagina(id, aba = null, { sozinha = false } = {}) {
  montarAjustes();
  const p = PAGINAS_AJUSTES.find(x => x.id === id) ?? PAGINAS_AJUSTES[0];
  const mudou = ajAtual.pagina !== p.id || (aba && ajAtual.aba[p.id] !== aba);
  ajAtual.pagina = p.id;
  if (p.abas) ajAtual.aba[p.id] = aba ?? ajAtual.aba[p.id] ?? p.abas[0][0];
  const vale = ajAtual.aba[p.id];
  localStorage.setItem("elysium-ajustes", JSON.stringify(ajAtual));
  document.querySelectorAll("#aj-pagina > .aj-pag").forEach(s => {
    s.hidden = s.dataset.pag !== p.id;
    if (s.hidden) return;
    s.querySelectorAll(".aj-bloco").forEach(b => { b.hidden = !!b.dataset.aba && b.dataset.aba !== vale; });
    s.querySelectorAll("[data-aj-aba]").forEach(b => b.setAttribute("aria-selected", String(b.dataset.ajAba === vale)));
  });
  document.querySelectorAll("#aj-lista .aj-item").forEach(b => { if (b.dataset.secaoId === p.id) b.setAttribute("aria-current", "page"); else b.removeAttribute("aria-current"); });
  if (!sozinha) ajEl("aj").classList.add("dentro");
  if (mudou) ajEl("rtab-panels").scrollTop = 0;
  if (sozinha && ajAtual.carregada === p.id + vale) return;
  ajAtual.carregada = p.id + vale;
  p.aoAbrir?.();
  for (const b of p.blocos) if (!b.aba || b.aba === vale) b.aoAbrir?.();
}

/** Abre um assunto pelo id: um dos 8 grupos, um bloco dentro deles ou um id de antes. */
function abrirSecao(id) {
  if (gavetaAtual) fecharGaveta();
  const antigo = AJUSTES_ANTIGOS[id];
  const dona = PAGINAS_AJUSTES.find(p => p.id === id) ?? PAGINAS_AJUSTES.find(p => p.blocos.some(b => b.id === id));
  // Um bloco vence o nome antigo; "celular" é bloco, "voz" é aba.
  if (antigo && !PAGINAS_AJUSTES.some(p => p.id === id)) { mostrarPagina(antigo[0], antigo[1]); return; }
  if (!dona) return;
  const bloco = dona.blocos.find(b => b.id === id);
  mostrarPagina(dona.id, bloco?.aba ?? null);
  if (bloco) document.querySelector(`#aj-pagina [data-bloco="${id}"]`)?.scrollIntoView({ block: "start" });
}

// ── Busca ─────────────────────────────────────────

const ajNormal = (t) => String(t).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim();

/** Nome vale mais que sinônimo, que vale mais que a explicação. Até 8. */
function buscarAjustes(q) {
  const t = ajNormal(q);
  if (t.length < 2) return [];
  const itens = EXTRAS_DA_BUSCA.map(([pagina, aba, nome, palavras]) => ({ pagina, aba, nome, palavras, dica: "" }));
  for (const p of PAGINAS_AJUSTES) for (const b of p.blocos) for (const k of b.campos ?? []) {
    const c = ajCampo(k);
    if (c) itens.push({ pagina: p.id, aba: b.aba ?? null, campo: k, nome: c.rotulo, palavras: PALAVRAS_AJUSTES[k] ?? "", dica: c.dica ?? "" });
  }
  const nota = (i) => { const n = ajNormal(i.nome); return n.startsWith(t) ? 4 : n.includes(t) ? 3 : ajNormal(i.palavras).includes(t) ? 2 : t.length > 3 && ajNormal(i.dica).includes(t) ? 1 : 0; };
  return itens.map(i => ({ ...i, n: nota(i) })).filter(i => i.n).sort((a, b) => b.n - a.n).slice(0, 8);
}

function pintarBusca() {
  const q = ajEl("aj-busca").value, achados = buscarAjustes(q), buscando = q.trim().length > 1;
  ajEl("aj-lista").hidden = buscando;
  const alvo = ajEl("aj-achados");
  alvo.hidden = !buscando;
  if (!buscando) return;
  alvo.innerHTML = achados.map((a, i) => {
    const p = PAGINAS_AJUSTES.find(x => x.id === a.pagina), aba = p.abas?.find(x => x[0] === a.aba)?.[1];
    return `<button type="button" class="aj-item${i ? "" : " primeiro"}" data-achado="${i}"><span class="u-cresce"><b>${escHtml(a.nome)}</b><small>${escHtml([p.titulo, aba].filter(Boolean).join(" › "))}</small></span></button>`;
  }).join("") || `<p class="u-leg aj-nada">Nada com esse nome.</p>`;
  alvo._achados = achados;
}

function irParaAjusteAchado(a) {
  if (a.nome === "Conheça o ELYSIUM") { abrirConheca(); return; }
  mostrarPagina(a.pagina, a.aba);
  const linha = a.campo ? document.querySelector(`#aj-pagina [data-campo="${a.campo}"]`)
    : [...document.querySelectorAll(`#aj-pagina [data-pag="${a.pagina}"] :is(.u-sec, .cfg-row > label, .u-linha b, .theme-familia)`)].find(e => ajNormal(e.textContent).startsWith(ajNormal(a.nome)))?.closest(".cfg-row, .aj-bloco, .theme-bloco");
  if (!linha) return;
  linha.hidden = false;
  const det = linha.closest("details");
  if (det) det.open = true;
  linha.scrollIntoView({ block: "center" });
  linha.classList.remove("aj-achou"); void linha.offsetWidth; linha.classList.add("aj-achou");
  linha.querySelector("select, input, textarea, button:not(.aj-mais)")?.focus({ preventScroll: true });
}

ajEl("aj-busca")?.addEventListener("input", pintarBusca);
ajEl("aj-busca")?.addEventListener("keydown", (e) => {
  if (e.key === "Enter") { const a = ajEl("aj-achados")._achados?.[0]; if (a && !ajEl("aj-achados").hidden) irParaAjusteAchado(a); }
  if (e.key === "Escape" && e.target.value) { e.stopPropagation(); e.target.value = ""; pintarBusca(); }
});
ajEl("aj")?.addEventListener("click", (e) => {
  const item = e.target.closest("[data-secao-id]"), achado = e.target.closest("[data-achado]"), aba = e.target.closest("[data-aj-aba]"), mais = e.target.closest(".aj-mais");
  if (e.target.closest("[data-conheca]")) abrirConheca();
  else if (item) mostrarPagina(item.dataset.secaoId);
  else if (achado) irParaAjusteAchado(ajEl("aj-achados")._achados[Number(achado.dataset.achado)]);
  else if (aba) mostrarPagina(ajAtual.pagina, aba.dataset.ajAba);
  else if (e.target.closest(".aj-voltar")) ajEl("aj").classList.remove("dentro");
  else if (mais) {
    e.preventDefault();
    const resto = mais.previousElementSibling, abrir = resto.hidden;
    resto.hidden = !abrir; mais.textContent = abrir ? "menos" : "mais"; mais.setAttribute("aria-expanded", String(abrir));
  }
});
// ↑ e ↓ andam pela lista; Esc volta para ela na janela estreita.
ajEl("aj-lista")?.addEventListener("keydown", (e) => {
  if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
  const itens = [...e.currentTarget.children], i = itens.indexOf(document.activeElement);
  if (i < 0) return;
  e.preventDefault();
  itens[(i + (e.key === "ArrowDown" ? 1 : -1) + itens.length) % itens.length].focus();
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && layoutEl.dataset.view === "ajustes" && !gavetaAtual && !e.target.closest?.("input, textarea, select")) ajEl("aj").classList.remove("dentro");
});

ajEl("perigo-token")?.addEventListener("click", async () => {
  if (await uConfirmar("Trocar o token do celular?", "Todos os celulares pareados param de conectar até ler o QR novo.", { sim: "Trocar o token", perigo: true })) ajEl("pairing-regen-btn").click();
});
