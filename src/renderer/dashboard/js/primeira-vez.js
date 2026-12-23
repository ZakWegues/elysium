// dashboard/js/primeira-vez.js — a primeira abertura (23/12): nome, chave, cidade e celular.
//
// Substitui a janela antiga de configuração. Aparece quando falta a chave da Groq; qualquer passo
// pode ser pulado, e tudo daqui também mora em Ajustes. A chave é testada antes de ser guardada.

const PASSOS_PV = [
  { id: "nome", desenho: "estrela", titulo: "Como a Ely te chama?" },
  { id: "chave", desenho: "engrenagem", titulo: "Uma chave de graça" },
  { id: "cidade", desenho: "sol", titulo: "Onde você está?" },
  { id: "celular", desenho: "pc", titulo: "Leve no celular" },
];
let pvPasso = 0;

function corpoDoPv(id) {
  if (id === "nome") return `<label class="u-campo">Nome ou apelido<input id="pvez-nome" maxlength="40" autocomplete="off" value="${escHtml(cfgAtual?.nomeDoUsuario ?? "")}"></label>`;
  if (id === "chave") return `
    <p class="u-leg">A Ely pensa e escuta pela Groq. A conta é gratuita e a chave fica só neste PC.</p>
    <button type="button" class="u-btn largo" data-pvez-link="https://console.groq.com/keys">Criar a chave na Groq</button>
    <label class="u-campo">Cole a chave aqui<input id="pvez-chave" type="password" autocomplete="off" spellcheck="false" placeholder="gsk_…"></label>`;
  if (id === "cidade") return `
    <label class="u-campo">Cidade ou bairro<input id="pvez-cidade" autocomplete="off" value="${escHtml(cfgAtual?.climaCidade ?? "")}"></label>
    <div id="pvez-achados" class="clima-lista"></div>
    <p class="u-leg">Só para o clima. O endereço exato não sai daqui.</p>`;
  return `<div id="pvez-qr" class="pvez-qr"></div><p class="u-leg">Instale o ELYSIUM no Android e aponte a câmera do app para o código.</p>`;
}

function abrirPrimeiraVez(passo = 0) {
  document.getElementById("pvez")?.remove();
  pvPasso = passo;
  const veu = document.createElement("div");
  veu.id = "pvez";
  veu.className = "u u-veu";
  document.body.appendChild(veu);
  desenharPv();
}

function desenharPv() {
  const veu = document.getElementById("pvez");
  if (!veu) return;
  const p = PASSOS_PV[pvPasso], fim = pvPasso === PASSOS_PV.length - 1;
  veu.innerHTML = `<form class="u-folha pvez" role="dialog" aria-modal="true" aria-labelledby="pvez-titulo">
    <div class="pvez-pontos" role="img" aria-label="Passo ${pvPasso + 1} de ${PASSOS_PV.length}">${PASSOS_PV.map((_, i) => `<i class="${i <= pvPasso ? "feito" : ""}"></i>`).join("")}</div>
    ${uDesenho(p.desenho, 84)}
    <h2 id="pvez-titulo" class="u-t1">${escHtml(p.titulo)}</h2>
    <div class="pvez-corpo">${corpoDoPv(p.id)}</div>
    <p id="pvez-aviso" class="pvez-aviso" role="status"></p>
    <button type="submit" class="u-btn acao g largo">${fim ? "Começar" : "Continuar"}</button>
    ${fim ? "" : `<button type="button" class="u-btn fantasma largo" data-pvez-pular>Agora não</button>`}
  </form>`;
  veu.querySelector("input")?.focus();
  if (p.id === "celular") window.nx.getPairingInfo().then((i) => {
    const alvo = document.getElementById("pvez-qr");
    if (alvo) alvo.innerHTML = i?.qrDataUrl ? `<img src="${i.qrDataUrl}" alt="Código para parear o celular" width="200" height="200">` : `<p class="u-leg">Sem rede agora. O código fica em Ajustes, Conexão e aparelhos.</p>`;
  }).catch(() => {});
}

function avancarPv() {
  if (pvPasso === PASSOS_PV.length - 1) { document.getElementById("pvez")?.remove(); abrirConheca(true); return; }
  pvPasso++;
  desenharPv();
}

/** Guarda o passo. Devolve o motivo quando não dá para seguir. */
async function guardarPasso(id) {
  if (id === "nome") {
    const nome = document.getElementById("pvez-nome").value.trim();
    if (nome) await window.nx.setConfig({ nomeDoUsuario: nome });
    return "";
  }
  if (id === "chave") {
    const chave = document.getElementById("pvez-chave").value.trim();
    if (!chave) return "Cole a chave ou toque em Agora não.";
    const r = await window.nx.testarChave(chave);
    if (!r.ok) return r.motivo;
    await window.nx.setApiKey(chave);
    return "";
  }
  return "";
}

document.addEventListener("submit", async (e) => {
  const f = e.target.closest("#pvez form");
  if (!f) return;
  e.preventDefault();
  const b = f.querySelector("[type=submit]"), aviso = f.querySelector("#pvez-aviso"), rotulo = b.textContent, id = PASSOS_PV[pvPasso].id;
  b.disabled = true;
  if (id === "chave") b.textContent = "Testando…";
  let motivo;
  try { motivo = await guardarPasso(id); } catch { motivo = "Não consegui guardar. Tente de novo."; }
  if (!f.isConnected) return;
  b.disabled = false; b.textContent = rotulo;
  if (motivo) { aviso.textContent = motivo; return; }
  avancarPv();
});

let pvBusca = 0;
document.addEventListener("input", (e) => {
  if (e.target.id !== "pvez-cidade") return;
  const termo = e.target.value.trim();
  clearTimeout(pvBusca);
  if (termo.length < 3) { document.getElementById("pvez-achados").innerHTML = ""; return; }
  pvBusca = setTimeout(async () => {
    const html = await buscarCidades(termo);
    const alvo = document.getElementById("pvez-achados");
    if (alvo) alvo.innerHTML = html;
  }, 350);
});

document.addEventListener("click", async (e) => {
  if (!e.target.closest("#pvez")) return;
  const link = e.target.closest("[data-pvez-link]");
  if (link) { window.nx.abrirLink(link.dataset.pvezLink); return; }
  if (e.target.closest("[data-pvez-pular]")) { avancarPv(); return; }
  const op = e.target.closest("#pvez-achados .clima-op");
  if (op && await usarLugarClima(lugarDaOpcao(op))) avancarPv();
});

window.nx.onPrimeiraVez?.(() => abrirPrimeiraVez(1));
window.nx.onAbrirAjustes?.((id) => { switchView("ajustes"); if (id) abrirSecao(id); });
