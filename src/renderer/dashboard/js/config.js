// dashboard/js/config.js — histórico rápido, atalho, API key, config, orbe, pareamento, controles da janela.
//
// Era um trecho do <script> único do dashboard.html (bloco 76). Scripts clássicos, não
// módulos: o escopo global é um só, e a ORDEM dos <script> no HTML é a ordem em que o
// código estava. Função declarada aqui pode ser chamada de qualquer arquivo em tempo de
// execução; chamada SÍNCRONA no nível do arquivo só pode apontar para arquivo anterior.

// ─────────────────────────────────────────────────
// QUICK / HISTORY
// ─────────────────────────────────────────────────
const quickWrap = document.getElementById("quick-wrap");

async function loadHistory() {
  try {
    const history = await window.nx.getHistory();
    quickWrap.innerHTML = "";
    (history || []).slice(0, 5).forEach(h => {
      const pill = document.createElement("span");
      pill.className = "quick-pill";
      pill.textContent = (h.icon ?? "") + " " + (h.label ?? h.text ?? "");
      pill.title = h.text ?? "";
      pill.addEventListener("click", () => {
        const text = h.text ?? pill.textContent.trim();
        addBubble("user", text);
        window.nx.chatSend(text);
      });
      quickWrap.appendChild(pill);
    });
  } catch { /* ignore */ }
}

// ─────────────────────────────────────────────────
// SHORTCUT CAPTURE
// ─────────────────────────────────────────────────
const shortcutInput = document.getElementById("shortcut-input");
const atalhoSelecaoInput = document.getElementById("atalho-selecao-input");
const atalhoFlutuanteInput = document.getElementById("atalho-flutuante-input");

/** Captura de combinação de teclas num campo e grava na chave do config (fase 23.2: dois campos). */
function ligarCapturaDeAtalho(input, hint, chave) {
  if (!input) return;
  input.addEventListener("focus", () => {
    input.value = "";
    hint.textContent = "Pressione a combinação de teclas…";
  });
  input.addEventListener("blur", () => {
    hint.textContent = "Clique e pressione a combinação";
  });
  input.addEventListener("keydown", async (e) => {
    e.preventDefault();
    if (e.key === "Escape") { input.blur(); return; }
    const parts = [];
    if (e.ctrlKey)  parts.push("Control");
    if (e.shiftKey) parts.push("Shift");
    if (e.altKey)   parts.push("Alt");
    const k = e.key;
    if (!["Control","Shift","Alt","Meta"].includes(k)) {
      // 12/11: o Espaço chega como " "; o Electron quer "Space".
      parts.push(k === " " ? "Space" : k.length === 1 ? k.toUpperCase() : k);
    }
    if (parts.length < 2) return;
    const combo = parts.join("+");
    input.value = combo;
    input.blur();
    try { await window.nx.setConfig({ [chave]: combo }); hint.textContent = "Salvo: " + combo; }
    catch { hint.textContent = "Não consegui salvar. Tente de novo."; }
  });
}
ligarCapturaDeAtalho(shortcutInput, document.getElementById("shortcut-hint"), "shortcut");
ligarCapturaDeAtalho(atalhoSelecaoInput, document.getElementById("atalho-selecao-hint"), "atalhoSelecao");
ligarCapturaDeAtalho(atalhoFlutuanteInput, document.getElementById("atalho-flutuante-hint"), "atalhoFlutuante");

// ─────────────────────────────────────────────────
// API KEY
// ─────────────────────────────────────────────────
const apikeyInput = document.getElementById("apikey-input");
const apikeySave  = document.getElementById("apikey-save");

async function loadApiKey() {
  try {
    const { existe, final } = await window.nx.chaveGroq();
    if (!existe) return;
    apikeyInput.value = "";
    apikeyInput.placeholder = final ? `Chave salva, termina em ${final}` : "Chave salva";
  } catch { /* ignore */ }
}

apikeySave.addEventListener("click", async () => {
  const k = apikeyInput.value.trim();
  if (!k) return;
  try {
    await window.nx.setApiKey(k);
    await loadApiKey();
    addBubble("system", "API key salva.");
  } catch { addBubble("error", "Falha ao salvar API key."); }
});

// ── Chave do Gemini (24/10): nunca volta para a tela; só "salva" e o modelo em uso. ──
const geminiInput = document.getElementById("gemini-input");
const geminiStatusEl = document.getElementById("gemini-status");
async function mostrarGemini() {
  try {
    const st = await window.nx.geminiStatus();
    if (!st?.temChave) return;
    geminiInput.value = "";
    geminiInput.placeholder = "Chave salva (cole outra para trocar; vazio + Salvar remove)";
    geminiStatusEl.textContent = st.modelo ? `Em uso pelo Hermes e pelas telas: ${st.modelo}` : "Chave salva — o Hermes está trocando de modelo…";
  } catch { /* ignore */ }
}
document.getElementById("gemini-save").addEventListener("click", async () => {
  const k = geminiInput.value.trim();
  if (!k && !(await confirmarNaTela("Remover a chave do Gemini?", "O Hermes volta ao modelo de antes.", "Remover"))) return;
  try {
    await window.nx.setGeminiKey(k);
    addBubble("system", k ? "Chave do Gemini salva. O Hermes está subindo de novo no Gemini." : "Chave do Gemini removida.");
    geminiInput.value = "";
    setTimeout(mostrarGemini, 15000);
  } catch { addBubble("error", "Falha ao salvar a chave do Gemini."); }
});
void mostrarGemini();

// ── 10/12: as chaves opcionais (OpenRouter; Tavily para a pesquisa, 21/12) e o uso do dia por provedor. ──
async function mostrarReservas() {
  try {
    const st = await window.nx.cerebroStatus();
    for (const qual of ["openrouter", "tavily"]) {
      const input = document.getElementById(`${qual}-input`);
      if (st?.chaves?.[qual]) { input.value = ""; input.placeholder = "Chave salva (cole outra para trocar; vazio + Salvar remove)"; }
    }
    const el = document.getElementById("provedores-hoje");
    // 21/12: quem respondeu por último, o que resta hoje e quem está de fora, com a hora da volta.
    const CASAS = { groq: "Groq", gemini: "Gemini", openrouter: "OpenRouter", ollama: "neste PC", busca: "pesquisa" };
    const nome = (m) => {
      const [casa, ...resto] = String(m).split("/");
      const modelo = resto.join("/").replace(/^.*\//, "").replace(/:free$/, "");
      return { modelo: !modelo || modelo === "*" ? "todos" : modelo === "flash" ? "o mais forte" : modelo, casa: CASAS[casa] ?? casa };
    };
    const linha = (m, direita, extra = "") => { const n = nome(m); return `<div class="cer-linha${extra}"><span><b>${escHtml(n.modelo)}</b> ${escHtml(n.casa)}</span><i>${escHtml(direita)}</i></div>`; };
    const hora = (ms) => new Date(ms).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
    const total = Object.entries(st?.usos ?? {}).filter(([p]) => p !== "busca").reduce((n, [, u]) => n + u.ok, 0);
    const quanto = (r) => r.de ? `restam ${r.pedidos} de ${r.de}` : `restam ${r.pedidos}`;
    const doUltimo = (st?.restam ?? []).find((r) => r.modelo === st?.ultimo?.modelo);
    el.innerHTML = [
      st?.ultimo ? linha(st.ultimo.modelo, `${doUltimo ? `${quanto(doUltimo)} · ` : ""}respondeu às ${hora(st.ultimo.em)}`, " cer-atual") : "",
      ...(st?.restam ?? []).filter((r) => r !== doUltimo).map((r) => linha(r.modelo, quanto(r))),
      ...(st?.fora ?? []).map((f) => linha(f.modelo, `${f.motivo}, volta às ${hora(f.volta)}`, " cer-fora")),
    ].join("") + `<small>${total ? `${total} ${total === 1 ? "resposta" : "respostas"} hoje` : "Nenhuma resposta ainda hoje"}</small>`;
  } catch { /* ignore */ }
}
for (const qual of ["openrouter", "tavily"]) {
  document.getElementById(`${qual}-save`).addEventListener("click", async () => {
    const input = document.getElementById(`${qual}-input`);
    const k = input.value.trim();
    const nome = qual === "tavily" ? "Tavily" : "OpenRouter";
    if (!k && !(await confirmarNaTela(`Remover a chave da ${nome}?`, qual === "tavily" ? "A pesquisa volta a usar só os buscadores sem chave." : "Ela sai da cadeia de reserva.", "Remover"))) return;
    try {
      const r = await window.nx.setReservaKey(qual, k);
      addBubble(r?.ok ? "system" : "error", r?.ok ? (k ? `Chave da ${nome} salva. ${r.teste ?? ""}` : `Chave da ${nome} removida.`) : `Não salvei: ${r?.erro ?? "chave inválida"}`);
      input.value = "";
      void mostrarReservas();
    } catch { addBubble("error", `Falha ao salvar a chave da ${nome}.`); }
  });
}
void mostrarReservas();
setInterval(mostrarReservas, 60_000);
document.getElementById("chaves-celular").addEventListener("click", async () => {
  const ate = await window.nx.liberarChavesCelular();
  const st = document.getElementById("chaves-celular-status");
  st.textContent = `Liberado até ${new Date(ate).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}. No celular: Ajustes → Ely sem o PC → Buscar chaves do PC.`;
});

// ─────────────────────────────────────────────────
// CONFIG
// ─────────────────────────────────────────────────
async function loadConfig() {
  try {
    const cfg = await window.nx.getConfig();
    document.documentElement.dataset.movimento = cfg.movimento ?? "auto";
    desenharAjustes(cfg);
    const cidade = document.getElementById("clima-atual");
    if (cidade) { cidade.textContent = cfg.climaCidade || "não definida"; void lugaresClima().catch(() => {}); }
    if (cfg.shortcut) shortcutInput.value = cfg.shortcut;
    if (atalhoSelecaoInput && cfg.atalhoSelecao) atalhoSelecaoInput.value = cfg.atalhoSelecao;
    if (atalhoFlutuanteInput && cfg.atalhoFlutuante) atalhoFlutuanteInput.value = cfg.atalhoFlutuante;
    aplicarFundo(cfg.fundoDash);
    aplicarDesigns();
    aplicarBarra(cfg);
    modoDoTema = cfg.temaModo ?? "auto";
    applyTheme(cfg.theme);
  } catch {
    aplicarBarra({});
    applyTheme(FALLBACK_THEME);
  }
}

// ─────────────────────────────────────────────────
// GAVETA DA DIREITA
// ─────────────────────────────────────────────────
//
// Sobrou só o backdrop, que a navegação por abas mantém escondido. As gavetas deslizantes
// morreram no bloco 18; a esquerda morreu de vez no 35, junto com os widgets de sistema.
const drawerRight    = document.getElementById("drawer-right");
const drawerBackdrop = document.getElementById("drawer-backdrop");

// ─────────────────────────────────────────────────
// ORBE DE CONEXÃO
// ─────────────────────────────────────────────────
//
// O estado do celular ao lado da saudação, e o pareamento atrás dele. Era uma sub-aba
// inteira de Ajustes — que ninguém abre por vontade própria depois do primeiro dia, e que
// mesmo assim ocupava metade da barra de navegação de lá.

// Fase 23: a bolinha com o QR num popover saiu. O pareamento mora em Ajustes → Celular (o
// `#orbe-pop > .pop-corpo` é só o depósito do conteúdo que a gaveta pega) e na paleta.
const orbe = document.getElementById("home-celular");

function abrirCelular() { switchView("ajustes"); setTimeout(() => abrirSecao("celular"), 80); }
orbe?.addEventListener("click", abrirCelular);

/**
 * O ponto verde. "Pareado" não basta: o token pode estar gravado e o celular fora de
 * alcance. O que interessa é se ele apareceu recentemente — e é o próprio servidor que
 * sabe disso, porque é ele quem responde ao app.
 */
async function atualizarOrbe() {
  if (!orbe) return;
  try {
    const r = await window.nx.rpc("pairing.endpoints");
    const on = (r.result?.conectados ?? 0) > 0;
    orbe.hidden = false;
    orbe.classList.toggle("online", on);
    document.getElementById("home-celular-txt").textContent = on ? "Celular conectado" : "Conectar celular";
    orbe.title = on ? "QR, token e acesso de fora" : "Abre o QR para parear o celular";
  } catch { orbe.classList.remove("online"); }
}

// ─────────────────────────────────────────────────
// PAREAMENTO (ELYSIUM-M mobile)
// ─────────────────────────────────────────────────
function renderPairing(info) {
  const qr    = document.getElementById("pairing-qr");
  const empty = document.getElementById("pairing-empty");
  const addr  = document.getElementById("pairing-addr");
  const token = document.getElementById("pairing-token");

  if (info && info.ip && info.qrDataUrl) {
    qr.src = info.qrDataUrl;
    qr.classList.add("show");
    empty.classList.add("hide");
    // O QR carrega todos os endereços; aqui mostramos o principal e, quando existe
    // um túnel (Tailscale/ZeroTier), avisamos que dá pra usar fora de casa.
    const tunnel = (info.endpoints || []).find(e => e.tunnel);
    addr.textContent = tunnel
      ? `${info.ip}:${info.port}  ·  túnel ${tunnel.address}`
      : `${info.ip}:${info.port}`;
  } else {
    qr.classList.remove("show");
    empty.classList.remove("hide");
    addr.textContent = "—";
  }
  // O token é a ÚNICA barreira do servidor da porta 4200 — não há TLS, e quem o tem
  // controla o PC pela rede local. Ele saiu de uma sub-aba de Ajustes para um popover a um
  // clique da tela inicial, então passa a nascer coberto: quem está compartilhando tela ou
  // gravando não o expõe sem querer.
  const bruto = (info && info.token) ? info.token : "";
  token.dataset.valor = bruto;
  token.textContent = bruto ? "•".repeat(24) : "—";
  token.classList.remove("revelado");
}

/** Alterna entre coberto e à mostra. Clicar de novo cobre. */
document.getElementById("pairing-token")?.addEventListener("click", (e) => {
  const el = e.currentTarget;
  const v = el.dataset.valor;
  if (!v) return;
  const mostrando = el.classList.toggle("revelado");
  el.textContent = mostrando ? v : "•".repeat(24);
});

async function loadPairing() {
  try {
    const info = await window.nx.getPairingInfo();
    renderPairing(info);
    renderRemoteAccess(info);
    renderPareados(info?.pareados ?? []);
  } catch { renderPairing(null); renderRemoteAccess(null); renderPareados([]); }
  renderAparelhos();
}

/** 25/11: os celulares pareados, cada um com o seu token. Revogar desliga só aquele, na hora. */
function renderPareados(lista) {
  const alvo = document.getElementById("pareados-lista");
  if (!alvo) return;
  alvo.replaceChildren();
  if (!lista.length) return;
  const titulo = document.createElement("div");
  titulo.className = "aparelhos-titulo";
  titulo.textContent = "Pareados";
  alvo.appendChild(titulo);
  for (const a of lista) {
    const linha = document.createElement("div");
    linha.className = "aparelho";
    const nome = document.createElement("span");
    nome.className = "aparelho-nome";
    nome.textContent = a.nome;
    const botao = document.createElement("button");
    botao.className = "aparelho-revogar";
    botao.textContent = "Revogar";
    let certeza = null;
    botao.addEventListener("click", async () => {
      if (!certeza) {
        botao.textContent = "Tem certeza?";
        certeza = setTimeout(() => { certeza = null; botao.textContent = "Revogar"; }, 4000);
        return;
      }
      clearTimeout(certeza);
      await window.nx.revogarAparelho(a.id);
      loadPairing();
    });
    linha.append(nome, botao);
    alvo.appendChild(linha);
  }
}

/** Quem usou o token (bloco 98): endereço, tipo de cliente, última vez e recusas. */
async function renderAparelhos() {
  const alvo = document.getElementById("aparelhos-lista");
  if (!alvo) return;
  let lista = [];
  try { lista = (await window.nx.aparelhos()) ?? []; } catch { /* preload antigo */ }
  if (!lista.length) { alvo.innerHTML = ""; return; }
  const quando = (ts) => {
    const min = Math.round((Date.now() - ts) / 60000);
    return min < 1 ? "agora" : min < 60 ? `há ${min} min` : min < 1440 ? `há ${Math.round(min / 60)} h` : `há ${Math.round(min / 1440)} d`;
  };
  alvo.innerHTML = `<div class="aparelhos-titulo">Quem usou o token</div>` + lista.slice(0, 8).map(a => `
    <div class="aparelho${a.recusas > 5 && !a.pedidos ? " suspeito" : ""}">
      <span class="aparelho-ip">${escHtml(a.ip === "127.0.0.1" ? "este PC" : a.ip.startsWith("fde1:e:") ? "fora de casa (ponte)" : a.ip)}</span>
      <span class="aparelho-tipo">${escHtml(a.cliente)}</span>
      <span class="aparelho-quando">${a.pedidos ? quando(a.ultimaVez) : "nunca entrou"}${a.recusas ? ` · ${a.recusas} recusa${a.recusas === 1 ? "" : "s"}` : ""}</span>
    </div>`).join("");
}

/**
 * Estado do acesso fora de casa.
 *
 * O servidor já escuta em todas as interfaces, então "funcionar fora" depende de
 * existir uma interface alcançável de fora — o que na prática significa uma VPN mesh
 * instalada. Sem ela o app fica preso à rede local, e o motivo não é óbvio pra quem
 * só vê "PC fora do ar" no celular.
 */
function renderRemoteAccess(info) {
  const dot   = document.getElementById("remote-dot");
  const label = document.getElementById("remote-label");
  const body  = document.getElementById("remote-body");

  // 25/11: a ponte (Cloudflare, cifrada de ponta a ponta) vem antes do túnel.
  const ponte = info?.ponte;
  if (ponte?.configurada) {
    dot.className = ponte.conectada ? "on" : "off";
    label.textContent = !ponte.ligada ? "Ponte desligada" : ponte.conectada ? "Ativo pela ponte" : "Ponte reconectando…";
    body.replaceChildren();
    const texto = document.createElement("div");
    texto.textContent = "O celular alcança este PC de qualquer lugar, cifrado de ponta a ponta. Basta abrir o app uma vez em casa.";
    const botao = document.createElement("button");
    botao.className = "save-btn";
    botao.textContent = ponte.ligada ? "Desligar a ponte" : "Ligar a ponte";
    botao.addEventListener("click", async () => {
      await window.nx.ligarPonte(!ponte.ligada);
      setTimeout(loadPairing, 1500);
    });
    body.append(texto, botao);
    return;
  }

  const tunnels = (info?.endpoints ?? []).filter(e => e.tunnel);

  if (tunnels.length > 0) {
    dot.className = "on";
    label.textContent = "Ativo";
    body.replaceChildren();

    const p = document.createElement("div");
    p.textContent = "O celular já consegue alcançar este PC de qualquer lugar, por:";
    body.appendChild(p);

    for (const t of tunnels) {
      const line = document.createElement("div");
      const code = document.createElement("code");
      code.textContent = `${t.address}  (${t.iface})`;
      line.appendChild(code);
      body.appendChild(line);
    }

    const note = document.createElement("div");
    note.style.marginTop = "6px";
    note.textContent = "Se o app já estava pareado, basta abri-lo uma vez em casa: ele aprende este endereço sozinho.";
    body.appendChild(note);
    return;
  }

  dot.className = "off";
  label.textContent = "Só na rede de casa";
  body.replaceChildren();

  const intro = document.createElement("div");
  intro.textContent = "Nenhuma interface alcançável de fora. Para usar o app na rua, instale o Tailscale nos dois aparelhos — é gratuito para uso pessoal e cria um túnel direto, sem expor nada na internet:";
  body.appendChild(intro);

  const ol = document.createElement("ol");
  [
    "No PC: baixe em tailscale.com/download e entre com sua conta.",
    "No celular: instale o app Tailscale e entre com a MESMA conta.",
    "Volte aqui — o endereço aparece sozinho, e o Portal o absorve na próxima vez que abrir em casa.",
  ].forEach(step => {
    const li = document.createElement("li");
    li.textContent = step;
    ol.appendChild(li);
  });
  body.appendChild(ol);

  const warn = document.createElement("div");
  warn.style.marginTop = "6px";
  warn.textContent = "Não abra a porta 4200 no roteador: o token é a única barreira e o tráfego não tem TLS. O túnel resolve isso sem expor o PC.";
  body.appendChild(warn);
}

document.getElementById("pairing-regen-btn").addEventListener("click", async () => {
  try {
    const info = await window.nx.regenerateToken();
    renderPairing(info);
    addBubble("system", "Token regenerado. Pareamentos antigos do Portal precisam escanear o QR de novo.");
  } catch {
    addBubble("error", "Falha ao regenerar o token.");
  }
});

// ─────────────────────────────────────────────────
// OPEN FULL CONFIG WINDOW
// ─────────────────────────────────────────────────

// ─────────────────────────────────────────────────
// WINDOW CONTROLS
// ─────────────────────────────────────────────────
document.getElementById("btnClose").addEventListener("click", () => window.close());
// Minimizar minimiza; fechar esconde para a bandeja (o handler de `close` no main).
document.getElementById("btnMin").addEventListener("click", () => window.nx.minimizar());
