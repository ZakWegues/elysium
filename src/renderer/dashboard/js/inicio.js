// dashboard/js/inicio.js — tela Início: catálogo de cards, dados, desenho, arrasto, redimensionar, timer, notas, ações.
//
// Era um trecho do <script> único do dashboard.html (bloco 76). Scripts clássicos, não
// módulos: o escopo global é um só, e a ORDEM dos <script> no HTML é a ordem em que o
// código estava. Função declarada aqui pode ser chamada de qualquer arquivo em tempo de
// execução; chamada SÍNCRONA no nível do arquivo só pode apontar para arquivo anterior.

// ─────────────────────────────────────────────────
// TELA INÍCIO
// ─────────────────────────────────────────────────
//
// A Início virou um catálogo de cards: cada card se declara num registro, sabe o que
// precisa buscar e como se desenhar. Ligar, desligar e arrastar mexem só na ordem — nenhum
// card conhece os outros, e adicionar um novo é acrescentar uma entrada aqui.
//
// Tudo é lido pela ponte RPC, os mesmos métodos que o celular chama. Nenhum canal IPC novo
// foi criado para esta tela, e é isso que garante que as duas mostrem a mesma coisa sem
// serem mantidas em par.

function saudacao() {
  const h = new Date().getHours();
  if (h < 5)  return "Boa madrugada";
  if (h < 12) return "Bom dia";
  if (h < 18) return "Boa tarde";
  return "Boa noite";
}

/** `dueAt` em epoch ms → "hoje 14:30", "amanhã 09:00" ou "12/09 09:00". */
function quandoTexto(epochMs) {
  const d = new Date(epochMs);
  const hoje = new Date();
  const dia = (x) => `${x.getFullYear()}-${x.getMonth()}-${x.getDate()}`;
  const amanha = new Date(hoje.getTime() + 86400000);
  const hora = d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
  if (dia(d) === dia(hoje))   return `hoje ${hora}`;
  if (dia(d) === dia(amanha)) return `amanhã ${hora}`;
  return `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")} ${hora}`;
}

/**
 * Anima um número inteiro do valor atual até o novo. Trocar "38%" por "61%" de um quadro
 * para o outro some com a informação de que subiu — a contagem mostra a direção sem
 * precisar de seta nem de cor.
 */
function animarNumero(el, alvo, sufixo = "%") {
  const de = parseFloat(el.dataset.num ?? "0");
  if (de === alvo || !movimentoLigado()) {
    el.dataset.num = String(alvo);
    el.textContent = Math.round(alvo) + sufixo;
    return;
  }
  el.dataset.num = String(alvo);
  const t0 = performance.now();
  cancelAnimationFrame(Number(el.dataset.raf ?? 0));
  const passo = (t) => {
    const p = Math.min(1, (t - t0) / 400);
    const e = 1 - Math.pow(1 - p, 3);   // desacelera no fim: é a parte que se lê
    el.textContent = Math.round(de + (alvo - de) * e) + sufixo;
    if (p < 1) el.dataset.raf = String(requestAnimationFrame(passo));
  };
  el.dataset.raf = String(requestAnimationFrame(passo));
}

/** Barra de métrica. `scaleX` em vez de `width`: escala é composta na GPU e não reflui. */
function barra(pct) {
  return `<div class="home-bar"><i style="transform:scaleX(${Math.max(0, Math.min(100, pct)) / 100})"></i></div>`;
}

function linhaMetrica(rotulo, valor, pct, id) {
  return `<div class="home-metric">
    <div class="home-metric-row"><span class="home-metric-label">${escHtml(rotulo)}</span>` +
    `<span class="home-metric-val"${id ? ` id="${id}"` : ""}>${escHtml(valor)}</span></div>
    ${barra(pct)}
  </div>`;
}

function vazio(texto) { return `<div class="home-empty">${escHtml(texto)}</div>`; }

/** ms → "3:07". */
function msParaTempo(ms) {
  if (!ms || ms < 0) return "0:00";
  const seg = Math.floor(ms / 1000);
  return `${Math.floor(seg / 60)}:${String(seg % 60).padStart(2, "0")}`;
}

/**
 * A consulta ao Spotify acontece a cada atualização da Início, o que é longe demais para
 * uma barra de progresso. Entre elas, o tempo anda localmente de segundo em segundo — o
 * mesmo truque que o mini-player removido usava.
 */
let musTick = 0;
function ligarTickMusica() {
  clearInterval(musTick);
  musTick = setInterval(() => {
    const n = dadosInicio.spotify;
    if (!n?.isPlaying || !n.durationMs) return;
    if (layoutEl.getAttribute("data-view") !== "inicio") return;
    n.progressMs = Math.min(n.durationMs, (n.progressMs ?? 0) + 1000);
    const fill = document.getElementById("mus-seek-fill");
    const dec = document.getElementById("mus-decorrido");
    const linha = document.querySelector(".home-card.musica .foi");
    if (linha) linha.style.strokeDashoffset = linhaFalta(n.progressMs / n.durationMs);
    if (fill) fill.style.transform = `scaleX(${(n.progressMs / n.durationMs).toFixed(4)})`;
    if (dec) dec.textContent = msParaTempo(n.progressMs);
  }, 1000);
}

// ─────────────────────────────────────────────────
// O CATÁLOGO
// ─────────────────────────────────────────────────
//
// `precisa` lista as chaves de dado que o card consome. Só o que os cards VISÍVEIS pedem é
// buscado — desligar o card de programas para de chamar `apps.list` de verdade, em vez de
// buscar e jogar fora.
//
// `span` quebra a grade de propósito. Uma fileira de cards do mesmo tamanho é um dos
// sinais mais reconhecíveis de interface gerada por IA; larguras diferentes vêm do que
// cada card tem para mostrar.

/** O que só a gaveta do clima mostra (05/11): sol de hoje e os próximos dias. Antes a gaveta
 *  repetia o card e sobrava meia tela vazia. */
function climaDaGaveta(c) {
  if (!c) return "";
  const sol = c.nascer && c.porDoSol
    ? `<div class="clima-sol"><span>${ico("sun", "ico-sm")} nasce <b>${c.nascer}</b></span><span>${ico("moon", "ico-sm")} põe <b>${c.porDoSol}</b></span></div>` : "";
  const nomes = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];
  const dias = (c.dias ?? []).length
    ? `<h4 class="clima-titulo">Próximos dias</h4><div class="clima-dias">` + c.dias.map((d, i) => {
        const nome = i === 0 ? "amanhã" : nomes[new Date(d.data + "T12:00").getDay()];
        const prob = typeof d.chuvaProb === "number" && d.chuvaProb >= 20 ? `<em>${Math.round(d.chuvaProb)}%</em>` : "<em></em>";
        return `<div class="clima-dia"><span>${nome}</span>${ico(d.icone, "ico-sm")}${prob}<b>${Math.round(d.max)}°</b><i>${Math.round(d.min)}°</i></div>`;
      }).join("") + `</div>` : "";
  return sol + dias;
}

const CARDS = {
  sugestoes: {
    titulo: "Para agora", icone: "zap", span: 2, precisa: ["sugestoes"], vazio: (d) => !d.sugestoes?.length,
    render: (d) => {
      const lista = d.sugestoes ?? [];
      if (!lista.length) return vazio("Nada de urgente por aqui.");
      return `<div class="bolhas mov-lista">` + lista.map((s, i) =>
        `<button class="bolha" data-sug="${i}" title="${escHtml(s.detalhe ?? "")}">` +
        `${ico(s.icone ?? "zap", "ico-sm")}<span>${escHtml(s.texto)}</span></button>`).join("") + `</div>`;
    },
  },

  computador: {
    titulo: "Computador", icone: "monitor", span: 1, precisa: ["telemetria"],
    render: (d) => {
      const t = d.telemetria;
      if (!t) return vazio("Ainda sem notícias do PC.");
      const disco = (t.disks ?? [])[0];
      let html = linhaMetrica("Processador", `${Math.round(t.cpu_pct ?? 0)}%`, t.cpu_pct ?? 0, "home-cpu")
               + linhaMetrica("Memória", t.ram_total_gb ? `${Math.round(t.ram_pct ?? 0)}% · ${t.ram_used_gb} de ${t.ram_total_gb} GB` : `${Math.round(t.ram_pct ?? 0)}%`, t.ram_pct ?? 0, "home-ram");
      if (disco) html += linhaMetrica(`Disco ${escHtml(disco.name ?? "principal")}`, `${String(disco.freeGB).replace(".", ",")} GB livres`, disco.usedPct ?? 0);
      // A faísca da aba PC, quando já há histórico — os dois compartilham o pulso.
      if (pcHistorico.cpu.length > 2) html += `<div class="home-metric">${faisca(pcHistorico.cpu)}</div>`;
      const extras = [];
      if (t.uptime_sec) extras.push(`ligado há ${tempoLigado(t.uptime_sec)}`);
      if (typeof t.cpu_temp === "number") extras.push(`${t.cpu_temp}°C`);
      if (typeof t.battery_pct === "number") extras.push(`bateria ${t.battery_pct}%${t.battery_charging ? ", carregando" : ""}`);
      if (extras.length) html += `<div class="home-rodape">${escHtml(extras.join(" · "))}</div>`;
      return html;
    },
  },

  musica: {
    titulo: "Tocando", icone: "music", span: 1, precisa: ["spotify"],
    classe: (d) => (d.spotify?.isPlaying ? "musica tocando" : "musica"), 
    janela: (d) => {
      const n = d.spotify, cor = /^#[0-9a-f]{6}$/i.test(n?.cor ?? "") ? n.cor : "#8d7f78";
      return { estilo: `--mus-cor:${cor};--luz:color-mix(in oklab, ${cor} 55%, #fff)`, medida: n?.durationMs ? n.progressMs / n.durationMs : undefined,
        fundo: n?.albumArt ? `<img class="mus-fundo" src="${escHtml(n.albumArt)}" alt="">` : `<span class="mus-vinil"></span>` };
    },
    render: (d) => {
      const n = d.spotify;
      if (!n) {
        // Sem Spotify, as teclas de mídia do sistema ainda controlam o que estiver tocando
        // em qualquer player — o card continua servindo para alguma coisa.
        return `<div class="home-empty">Nada tocando no Spotify.</div>
        <div class="mus-ctrl">
          <button data-media="previous" title="Anterior">${ico("skip-back", "ico-sm")}</button>
          <button data-media="play" class="principal" title="Play/Pause">${ico("play")}</button>
          <button data-media="skip" title="Próxima">${ico("skip-forward", "ico-sm")}</button>
        </div>
        <div class="home-acoes"><button data-spotify="login">${ico("music", "ico-sm")}<span>Conectar o Spotify</span></button></div>`;
      }

      const capa = n.albumArt
        ? `<img class="mus-capa" src="${escHtml(n.albumArt)}" alt="">`
        : `<div class="mus-capa vazia">${ico("music", "ico-lg")}</div>`;
      const vol = typeof n.volumePercent === "number" ? n.volumePercent : null;
      const icoVol = vol === null ? "volume" : vol === 0 ? "volume-x" : vol < 50 ? "volume-1" : "volume";
      const repetindo = n.repeat && n.repeat !== "off";

      // 01/12: o card na cor da capa, com a luz andando devagar enquanto toca (css: .mus-viva).
      const cor = /^#[0-9a-f]{6}$/i.test(n.cor ?? "") ? n.cor : "";
      return `<div class="mus-viva${n.isPlaying ? " tocando" : ""}"${cor ? ` style="--mus-cor:${cor}"` : ""}><span class="mus-luz" aria-hidden="true"></span><div class="mus-topo">
        <span class="mus-disco">${capa}</span>
        <div class="mus-txt">
          <div class="mus-faixa" title="${escHtml(n.track ?? "")}">${escHtml(n.track ?? "—")}</div>
          <div class="mus-artista" title="${escHtml(n.artist ?? "")}">${escHtml(n.artist ?? "")}</div>
          ${n.album ? `<div class="mus-album">${escHtml(n.album)}</div>` : ""}
          ${n.device ? `<div class="mus-device">${ico("monitor", "ico-sm")}<span>${escHtml(n.device)}</span></div>` : ""}
        </div>
      </div>

      <!-- Clicar na trilha pula para a posicao: o IPC ja aceitava seek, o card e que
           descartava progressMs e durationMs. -->
      <div class="mus-seek" id="mus-seek" title="Clique para pular">
        <div class="mus-seek-trilha"><i id="mus-seek-fill" style="transform:scaleX(${(n.durationMs ? n.progressMs / n.durationMs : 0).toFixed(4)})"></i></div>
      </div>
      <div class="mus-tempos">
        <span id="mus-decorrido">${msParaTempo(n.progressMs)}</span>
        <span>${msParaTempo(n.durationMs)}</span>
      </div>

      <div class="mus-ctrl">
        <button data-mus="shuffle" class="secundario ${n.shuffle ? "aceso" : ""}" title="Aleatório">${ico("shuffle", "ico-sm")}</button>
        <button data-mus="previous" title="Anterior">${ico("skip-back", "ico-sm")}</button>
        <button data-mus="playpause" class="principal" title="Play/Pause">${ico(n.isPlaying ? "pause" : "play")}</button>
        <button data-mus="next" title="Próxima">${ico("skip-forward", "ico-sm")}</button>
        <button data-mus="repeat" class="secundario ${repetindo ? "aceso" : ""}" title="Repetir">${ico(n.repeat === "track" ? "repeat-1" : "repeat", "ico-sm")}</button>
      </div>

      ${vol === null ? "" : `<div class="mus-vol">
        ${ico(icoVol, "ico-sm")}
        <input type="range" id="mus-vol" min="0" max="100" value="${vol}" title="Volume">
        <span id="mus-vol-val">${vol}</span>
      </div>`}</div>`;
    },
  },

  // 22/12: as sugestões saíram do "Tocando", que ficou compacto.
  ouvir: { titulo: "Para ouvir", icone: "music", span: 2, precisa: [], render: () => mgHtml(3) },

  clima: {
    titulo: "Lá fora", icone: "cloud", span: 1, precisa: ["clima"],
    classe: "ceu", janela: (d) => palcoCeu(d.clima), direita: (d) => d.clima?.cidade ?? "",
    render: (d, naTela) => {
      const c = d.clima;
      // Sem leitura, o PC manda só o motivo: antes disto a tela mostrava "NaN°".
      if (typeof c?.temperatura !== "number") return vazio(c?.erro === "sem-rede" || c?.erro === "servico-fora" ? "Não consegui o tempo agora. Tento de novo em um minuto." : "Escolha o lugar em Ajustes → Clima para ver o tempo.");
      const chips = [
        `<span>máx <b>${Math.round(c.max)}°</b> · mín <b>${Math.round(c.min)}°</b></span>`,
        typeof c.umidade === "number" ? `<span>${ico("droplet", "ico-sm")} <b>${Math.round(c.umidade)}%</b></span>` : "",
        typeof c.ventoKmh === "number" ? `<span>vento <b>${Math.round(c.ventoKmh)} km/h</b></span>` : "",
        c.chuvaHoje ? `<span>${ico("droplet", "ico-sm")} chuva hoje</span>` : "",
        c.amanha ? `<span>amanhã ${ico(c.amanha.icone, "ico-sm")} <b>${Math.round(c.amanha.max)}°</b> / ${Math.round(c.amanha.min)}°</span>` : "",
      ].filter(Boolean).join("");
      const horas = (c.horas ?? []).length
        ? `<div class="clima-horas">` + c.horas.map(h =>
            `<div class="clima-hora${h.chuva ? " chuva" : ""}"><span>${String(h.hora).padStart(2, "0")}h</span>${ico(h.icone, "ico-sm")}<b>${Math.round(h.temp)}°</b></div>`).join("") + `</div>`
        : "";
      return `<div class="clima-grande"${naTela ? ` data-pal="abrir:clima" role="button" tabindex="0" aria-label="Ver a previsão"` : ""}>
        <span class="clima-arte" aria-hidden="true">${palcoCeu(c).arte}</span>
        <span class="clima-temp">${Math.round(c.temperatura)}°</span>
        <div class="clima-detalhes">
          <span class="clima-desc">${escHtml(c.descricao)}</span>
          <span class="clima-sub">${naTela ? `máx ${Math.round(c.max)}° · mín ${Math.round(c.min)}°` : `${escHtml(c.cidade)}${typeof c.sensacao === "number" ? ` · sensação de ${Math.round(c.sensacao)}°` : ""}${c.em && Date.now() - c.em > 30 * 60000 ? ` · lido às ${new Date(c.em).toTimeString().slice(0, 5)}` : ""}`}</span>
        </div>
      </div>
      ${naTela ? `<div class="clima-prox">${palcoHoras(c)}</div>` : `<div class="clima-chips">${chips}</div>${horas}`}`;
    },
  },

  discos: {
    titulo: "Discos", icone: "hard-drive", span: 1, precisa: ["telemetria"],
    render: (d) => {
      const discos = d.telemetria?.disks ?? [];
      if (!discos.length) return vazio("Sem leitura de discos.");
      // Só o livre: "de 475.8" não cabia e cortava o GB. Vírgula, como o resto da tela.
      return discos.map(x => linhaMetrica(`Disco ${x.name}`, `${String(x.freeGB).replace(".", ",")} GB livres`, x.usedPct ?? 0)).join("");
    },
  },

  conversas: {
    titulo: "Conversas recentes", icone: "message-circle", span: 2, precisa: ["conversas"], vazio: (d) => !d.conversas?.length,
    render: (d) => {
      const l = (d.conversas ?? []).slice(0, 5);
      if (!l.length) return vazio("Nenhuma conversa ainda. Converse com a Ely no Chat.") + `<button class="home-ver-tudo" data-ir="chat">Abrir o chat →</button>`;
      return `<div class="home-list mov-lista">` + l.map(s =>
        `<div class="home-item clicavel" role="button" tabindex="0" data-conversa="${escHtml(s.id)}">${ico(s.favorite ? "star" : "message-circle", "ico-sm")}
          <div class="home-item-txt"><span>${escHtml(s.title || "Conversa")}</span><em>${s.messages?.length ?? 0} mensagens · ${escHtml(quandoTexto(s.updatedAt ?? s.createdAt))}</em></div></div>`).join("") + `</div>`;
    },
  },

  caixa: {
    titulo: "Recados do celular", icone: "smartphone", span: 1, precisa: ["caixa"], vazio: (d) => !d.caixa?.length,
    render: (d) => {
      const l = (d.caixa ?? []).slice(0, 4);
      if (!l.length) return vazio("Nada na caixa. Compartilhe algo do celular para cair aqui.") + `<button class="home-ver-tudo" data-ir="caixa">Abrir a caixa →</button>`;
      return `<div class="home-list mov-lista">` + l.map(m =>
        `<div class="home-item clicavel" role="button" tabindex="0" data-ir="caixa">${ico(m.attachment ? "paperclip" : "inbox", "ico-sm")}
          <div class="home-item-txt"><span class="${m.from === "mobile" ? "de-celular" : ""}">${escHtml(m.text || m.attachment?.name || "(anexo)")}</span><em>${m.from === "mobile" ? "do celular" : "do PC"} · ${escHtml(quandoTexto(m.createdAt))}${m.readAt ? "" : " · novo"}</em></div></div>`).join("") + `</div>`;
    },
  },

  memoria: {
    titulo: "O que eu sei de você", icone: "bookmark", span: 1, precisa: ["memoria"], vazio: (d) => !d.memoria?.length,
    render: (d) => {
      const l = (d.memoria ?? []).slice(0, 6);
      if (!l.length) return vazio("Nada guardado. Diga \"lembre que…\" no chat.");
      return `<div class="home-chips">` + l.map(x => `<span title="${escHtml(x.text)}">${escHtml(x.text)}</span>`).join("") + `</div>` +
        `<button class="home-ver-tudo" data-painel="memoria">Ver e editar tudo →</button>`;
    },
  },

  notas: {
    titulo: "Notas rápidas", icone: "edit", span: 1, precisa: ["notas"],
    render: (d) => `<textarea class="notas-caixa" id="notas-caixa" placeholder="Rabisque aqui. Grava sozinho e fica neste PC." spellcheck="false">${escHtml(d.notas ?? "")}</textarea>
      <div class="notas-rodape"><span id="notas-estado">${d.notas ? "Guardado" : "Vazio"}</span><span><button data-notas="copiar">Copiar</button><button data-notas="celular">Mandar pro celular</button></span></div>`,
  },

  timer: {
    titulo: "Timer", icone: "clock", span: 1, precisa: ["timers"],
    render: (d) => {
      const t = timerEstado;
      // Timers com nome (bloco 136): os que a voz ou o celular ligaram, com a hora do fim.
      const nomeados = (d?.timers ?? dadosInicio?.timers ?? []).filter(x => x.fimEm > Date.now());
      const hora = (ms) => new Date(ms).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
      const lista = nomeados.length ? `<div class="home-list timers-nomeados">${nomeados.map(x => `
        <div class="home-item">${ico("clock", "ico-sm")}<div class="home-item-txt"><span>${escHtml(x.nome || "Timer")}</span><em>acaba às ${hora(x.fimEm)}</em></div>
          <button data-timer-cancelar="${escHtml(x.id)}" title="Cancelar">${ico("x", "ico-sm")}</button></div>`).join("")}</div>` : "";
      const resta = t.fim ? Math.max(0, t.fim - Date.now()) : t.restaMs;
      // Fase 23: mostrador redondo (anel que esvazia + tempo grande no meio), como um timer físico.
      const frac = t.totalMs ? resta / t.totalMs : 1;
      return `<div class="timer-dial${t.fim ? " rodando" : ""}">
        <svg viewBox="0 0 120 120" aria-hidden="true"><circle class="timer-trilho" cx="60" cy="60" r="52"/>
          <circle class="timer-progresso" id="timer-anel" cx="60" cy="60" r="52" pathLength="100" style="stroke-dashoffset:${(100 - frac * 100).toFixed(2)}"/></svg>
        <div class="timer-visor" id="timer-visor">${msParaTempo(resta)}</div>
      </div>
      <div class="timer-presets">${[5, 15, 25, 50].map(m => `<button data-timer-min="${m}" class="${t.totalMs === m * 60000 ? "aceso" : ""}">${m} min</button>`).join("")}</div>
      <div class="home-quick" style="justify-content:center">
        <button data-timer="${t.fim ? "pausar" : "iniciar"}">${ico(t.fim ? "pause" : "play", "ico-sm")}<span>${t.fim ? "Pausar" : "Iniciar"}</span></button>
        <button data-timer="zerar">${ico("rotate", "ico-sm")}<span>Zerar</span></button>
      </div>${lista}`;
    },
  },

  // Listas que o celular também vê (bloco 135): "põe leite na lista" pela voz cai aqui.
  listas: {
    titulo: "Listas", icone: "list", span: 1, precisa: ["listas"], vazio: (d) => !d.listas?.length,
    render: (d) => {
      const listas = d.listas ?? [];
      const form = (nome) => `<form class="lista-nova" data-lista-nome="${escHtml(nome)}"><input name="texto" placeholder="Pôr em ${escHtml(nome)}…" autocomplete="off" spellcheck="false"><button type="submit" aria-label="Pôr em ${escHtml(nome)}">${ico("plus", "ico-sm")}</button></form>`;
      if (!listas.length) return vazio("Nenhuma lista ainda. Diga “põe leite na lista do mercado” ou escreva abaixo.") + form("Compras");
      return listas.slice(0, 2).map(l => {
        const itens = [...l.itens].sort((a, b) => Number(a.feito) - Number(b.feito)).slice(0, 8);
        return `<div class="lista-bloco"><div class="lista-titulo">${escHtml(l.nome)} <em>${l.itens.filter(i => !i.feito).length} pendente(s)</em></div>
          <div class="home-list">${itens.map(i => `
            <div class="home-item lista-item${i.feito ? " feito" : ""}">
              <button class="lista-check" data-lista-id="${escHtml(l.id)}" data-item-id="${escHtml(i.id)}" data-feito="${i.feito ? "0" : "1"}" title="${i.feito ? "Desmarcar" : "Marcar"}">${ico(i.feito ? "check" : "minus", "ico-sm")}</button>
              <div class="home-item-txt"><span>${escHtml(i.texto)}</span></div>
              <button data-lista-remover="${escHtml(i.id)}" data-lista-id="${escHtml(l.id)}" title="Tirar da lista">${ico("x", "ico-sm")}</button>
            </div>`).join("")}</div>${form(l.nome)}</div>`;
      }).join("");
    },
  },

  rotinas: {
    titulo: "Próximas rotinas", icone: "calendar", span: 1, precisa: ["rotinas"], vazio: (d) => !d.rotinas?.some((r) => r.ativa && r.proxima),
    render: (d) => {
      const l = (d.rotinas ?? []).filter(r => r.ativa && r.proxima).sort((a, b) => a.proxima - b.proxima).slice(0, 4);
      if (!l.length) return vazio("Nenhuma rotina ativa.") + `<button class="home-ver-tudo" data-ir="rotinas">Criar uma rotina →</button>`;
      return `<div class="home-list mov-lista">` + l.map(r =>
        `<div class="home-item clicavel" role="button" tabindex="0" data-ir="rotinas">${ico("calendar", "ico-sm")}<div class="home-item-txt"><span>${escHtml(r.nome)}</span><em>${escHtml(quandoTexto(r.proxima))} · ${escHtml(diasTexto(r.dias))}</em></div></div>`).join("") + `</div>`;
    },
  },

  // O resumo do dia (bloco 126): o mesmo texto do "bom dia", sem modelo — clima, agenda,
  // lembretes, rotinas, recados e o que o card Saúde acusa, numa leitura só.
  hoje: {
    titulo: "Resumo do dia", icone: "volume", span: 2, precisa: ["hoje"], vazio: (d) => !d.hoje,
    render: (d) => d.hoje ? `<p class="home-hoje">${escHtml(d.hoje)}</p>` : vazio("Não consegui montar o resumo agora."),
  },

  // Google Agenda de hoje (fase 13, bloco 120).
  agenda: {
    titulo: "Agenda de hoje", icone: "calendar", span: 1, precisa: ["agenda"], vazio: (d) => !d.agenda?.eventos.length,
    render: (d) => {
      const a = d.agenda;
      if (!a) return vazio("A agenda do Google não está ligada.") + `<button class="home-ver-tudo" data-ir-ajustes="agenda">Ligar em Ajustes →</button>`;
      if (!a.eventos.length) return vazio("Nada na agenda hoje.");
      const hora = (ms) => new Date(ms).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
      return `<div class="home-list">` + a.eventos.slice(0, 6).map(e => `
        <div class="home-item${e.fim < Date.now() ? " passado" : ""}">${ico("calendar", "ico-sm")}<div class="home-item-txt"><span>${escHtml(e.titulo)}</span><em>${e.diaInteiro ? "o dia todo" : `${hora(e.inicio)}–${hora(e.fim)}`}${e.local ? ` · ${escHtml(e.local)}` : ""}</em></div></div>`).join("") + `</div>`;
    },
  },

  // Memória que aprende (fase 13): o que o cérebro percebeu numa conversa, para o dono decidir.
  aprendi: {
    titulo: "Aprendi isto", icone: "bookmark", span: 1, precisa: ["aprendi"], vazio: (d) => !d.aprendi?.length,
    render: (d) => {
      const l = d.aprendi ?? [];
      if (!l.length) return vazio("Nada novo. Quando você contar algo sobre você numa conversa, aparece aqui para guardar.");
      return `<div class="home-list">` + l.map(s => `
        <div class="home-item aprendi-item">${ico("bookmark", "ico-sm")}
          <div class="home-item-txt"><span>${escHtml(s.text)}</span></div>
          <button data-sug-ok="${escHtml(s.id)}" title="Guardar na memória">${ico("check", "ico-sm")}</button>
          <button data-sug-nao="${escHtml(s.id)}" title="Descartar (não sugere de novo)">${ico("x", "ico-sm")}</button>
        </div>`).join("") + `</div>`;
    },
  },

  // Modo foco (fase 12): N minutos em que Discord, Steam e afins viram aviso (ou fecham).
  foco: {
    titulo: "Modo foco", icone: "eye", span: 1, precisa: ["foco"],
    render: (d) => {
      const f = d.foco;
      if (!f) return vazio("Não consegui ler o modo foco.");
      const lista = (f.ativo ? f.apps : f.listaPadrao) ?? [];
      const listaTxt = `<em class="foco-lista" title="${escHtml(lista.join(", "))}">${escHtml(lista.slice(0, 5).join(", "))}${lista.length > 5 ? "…" : ""}</em>`;
      if (f.ativo && f.ate) {
        const min = Math.max(0, Math.ceil((f.ate - Date.now()) / 60000));
        return `<div class="foco-ativo"><span class="foco-min">${min}</span><span>min restantes</span></div>
          <div class="foco-info">${f.fechar ? "Fechando" : "Avisando sobre"} ${listaTxt}</div>
          <div class="foco-info">${f.distracoes === 0 ? "Nenhuma distração até agora." : f.distracoes === 1 ? "1 distração." : `${f.distracoes} distrações.`}</div>
          <div class="home-acoes"><button data-foco="parar">${ico("x", "ico-sm")}<span>Parar</span></button></div>`;
      }
      return `<div class="timer-presets">${[25, 50, 90].map(m => `<button data-foco-min="${m}">${m} min</button>`).join("")}</div>
        <label class="foco-fechar"><input type="checkbox" id="foco-fechar"${f.fechar ? " checked" : ""}> Fechar em vez de só avisar</label>
        <div class="foco-info">Lista: ${listaTxt} <button class="foco-editar" data-foco="editar">editar</button></div>
        <form class="foco-form" data-foco-form hidden><input name="apps" value="${escHtml(lista.join(", "))}" spellcheck="false"><button type="submit">OK</button></form>`;
    },
  },

  // Fase 12: o que está quebrado antes de o dono descobrir falando com o assistente.
  saude: {
    titulo: "Saúde do ELYSIUM", icone: "activity", span: 1, precisa: ["saude"], vazio: (d) => !d.saude?.some((i) => i.nivel !== "ok"),
    render: (d) => {
      const itens = d.saude;
      if (!itens) return vazio("Não consegui conferir agora.");
      const ruins = itens.filter(i => i.nivel !== "ok");
      const resumo = ruins.length
        ? `<div class="saude-resumo ruim">${ruins.length === 1 ? "1 ponto de atenção" : `${ruins.length} pontos de atenção`}</div>`
        : `<div class="saude-resumo">Tudo certo.</div>`;
      // Com tudo certo, a lista inteira seria ruído: só os que pedem atenção, mais o resumo.
      const mostrar = ruins.length ? ruins : itens;
      return resumo + `<div class="saude-lista">` + mostrar.map(i => `
        <div class="saude-item ${i.nivel}">
          <span class="saude-ponto"></span>
          <div class="saude-txt"><span>${escHtml(i.titulo)}</span><em>${escHtml(i.detalhe)}</em></div>
          ${i.conserto ? `<button data-saude-tipo="${escHtml(i.conserto.tipo)}" data-saude-valor="${escHtml(i.conserto.valor)}">${escHtml(i.conserto.rotulo)}</button>` : ""}
        </div>`).join("") + `</div>`;
    },
  },

  rede: {
    titulo: "Rede e celular", icone: "wifi", span: 1, precisa: ["rede"],
    render: (d) => {
      const r = d.rede;
      if (!r) return vazio("Sem leitura de rede.");
      const locais = (r.endpoints ?? []).filter(e => !e.tunnel);
      const tuneis = (r.endpoints ?? []).filter(e => e.tunnel);
      return `<div class="rede-linhas">
        <div><span>Celular</span><span class="${r.celular ? "rede-ok" : "rede-off"}">${r.celular ? "conectado" : "fora de alcance"}</span></div>
        ${locais.slice(0, 2).map(e => `<div><span>${escHtml(e.iface)}</span><code>${escHtml(e.address)}</code></div>`).join("")}
        ${tuneis.slice(0, 1).map(e => `<div><span>túnel</span><code>${escHtml(e.address)}</code></div>`).join("")}
        <div><span>Porta</span><code>${escHtml(String(r.port ?? 4200))}</code></div>
      </div>`;
    },
  },

  lembretes: {
    titulo: "Próximos lembretes", icone: "clock", span: 1, precisa: ["lembretes"], vazio: (d) => !d.lembretes?.length,
    render: (d) => {
      const l = (d.lembretes ?? []).slice(0, 4);
      const lista = l.length
        ? `<div class="home-list mov-lista">` + l.map(r =>
            `<div class="home-item">${ico("clock", "ico-sm")}<span>${escHtml(r.text)}</span>` +
            `<span class="when">${escHtml(quandoTexto(r.dueAt))}</span></div>`).join("") + `</div>`
        : vazio("Nada agendado.");
      // `reminders.create` já existia no RPC e não era chamado por ninguém — o lembrete só
      // podia ser criado por voz ou pelo celular. Agora dá para digitar.
      return lista + `<form class="lembrete-novo">
        <input type="text" name="texto" placeholder="Lembrar de…" autocomplete="off">
        <input type="time" name="hora" required aria-label="Hora do lembrete">
        <button type="submit" title="Criar lembrete">${ico("check", "ico-sm")}</button>
      </form>`;
    },
  },

  insights: {
    titulo: "O que reparei no sistema", icone: "bulb", span: 2, precisa: ["insights"], vazio: (d) => !d.insights?.length,
    render: (d) => {
      const l = d.insights ?? [];
      if (!l.length) return vazio("Nada fora do comum até agora.");
      return `<div class="home-list mov-lista">` + l.slice(0, 4).map(t =>
        `<div class="home-item">${ico("bulb", "ico-sm")}<span>${escHtml(t)}</span></div>`).join("") + `</div>`;
    },
  },

  processos: {
    titulo: "Consumindo mais", icone: "cpu", span: 1, precisa: ["processos"],
    render: (d) => {
      const p = (d.processos ?? []).slice(0, 4);
      if (!p.length) return vazio("Sem leitura de processos.");
      return `<div class="home-list mov-lista">` + p.map(x =>
        `<div class="home-item">${ico("cpu", "ico-sm")}<span>${escHtml(semSufixo(x.name))}</span>` +
        `<span class="when">${Math.min(100, Math.round(x.cpu ?? 0))}% CPU</span></div>`).join("") + `</div>`;
    },
  },

  programas: {
    titulo: "Abrir um programa", icone: "monitor", span: 1, precisa: ["programas"],
    render: (d) => {
      const p = (d.programas ?? []).slice(0, 10);
      if (!p.length) return vazio("Nenhum programa catalogado.");
      return `<div class="pilulas">` + p.map(nome =>
        `<button class="pilula" data-abrir="${escHtml(nome)}">${escHtml(nome)}</button>`).join("") + `</div>` +
        `<button class="home-ver-tudo" data-painel="programas">Todos os programas →</button>`;
    },
  },

  transferencia: {
    titulo: "Área de transferência", icone: "clipboard", span: 1, precisa: ["clipboard"],
    render: (d) => {
      const txt = d.clipboard;
      return `<div class="clip-caixa">${txt ? escHtml(txt.slice(0, 220)) : "<i>Vazia.</i>"}</div>
      <div class="home-acoes">
        <button data-clip="atualizar">${ico("refresh", "ico-sm")}<span>Reler</span></button>
        <button data-clip="celular"${txt ? "" : " disabled"}>${ico("smartphone", "ico-sm")}<span>Mandar pro celular</span></button>
      </div>`;
    },
  },

  atalhos: {
    titulo: "Atalhos", icone: "zap", span: 2, precisa: [],
    render: () => `<div class="home-quick seis">
      <button data-quick="print">${ico("camera", "ico-sm")}<span>Print</span></button>
      <button data-quick="lock">${ico("lock", "ico-sm")}<span>Bloquear</span></button>
      <button data-quick="sleep">${ico("moon", "ico-sm")}<span>Suspender</span></button>
      <button data-quick="mute">${ico("volume-x", "ico-sm")}<span>Mudo</span></button>
      <button data-ir="nova-conversa">${ico("edit", "ico-sm")}<span>Nova conversa</span></button>
      <button data-ir="paleta">${ico("search", "ico-sm")}<span>Buscar</span></button>
    </div>`,
  },

  /** 24/12: a mesma do celular. O horário marcado é o do Windows (`shutdown /t`). */
  energia: {
    titulo: "Energia", icone: "power", span: 1, precisa: [],
    render: () => {
      const quando = desligaAs();
      return `<div class="energia-bts">
        <button data-quick="lock">${ico("lock")}<span>Bloquear</span></button>
        <button data-quick="sleep">${ico("moon")}<span>Suspender</span></button>
        <button data-quick="shutdown" class="danger">${ico("power")}<span>Desligar</span></button></div>
      ${quando ? `<div class="energia-marcada"><span>Desliga às ${quando}</span><button data-desligar-em="0">Cancelar</button></div>`
        : `<div class="energia-hora"><small>Desligar em</small>${[[15, "15 min"], [30, "30 min"], [60, "1 h"], [120, "2 h"]].map(([m, t]) => `<button data-desligar-em="${m}">${t}</button>`).join("")}</div>`}`;
    },
  },
};

const CHAVE_DESLIGA = "elysium_desliga_em";
/** A hora marcada para desligar, ou nada se já passou. */
function desligaAs() {
  const t = Number(localStorage.getItem(CHAVE_DESLIGA));
  return t > Date.now() ? new Date(t).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }) : "";
}
async function desligarEm(minutos) {
  try {
    const r = (await window.nx.rpc("power.control", minutos ? { operation: "shutdown", delaySeconds: minutos * 60 } : { operation: "cancel" })).result;
    if (r?.cancelado) return;
    if (minutos) localStorage.setItem(CHAVE_DESLIGA, String(Date.now() + minutos * 60_000)); else localStorage.removeItem(CHAVE_DESLIGA);
    if (r?.message) showToast(r.message);
  } catch (e) { showToast(e?.message || "Não deu certo.", true); }
  desenharInicio();
}

// ── Os 5 tamanhos do celular (gradeInicio.ts) nas colunas do PC ──
const ALT_PC = [0, 169, 352];   // uma linha, duas linhas; duas fecham com o palco
/** Os que mostram coisa fixa não cabem em qualquer um; listas e textos rolam por dentro. */
const TAMS_DO_CARD = { rapida: ["a", "g"], musica: ["a", "m", "g"], academia: ["a", "p", "m", "l", "g"], ouvir: ["a", "g"], timer: ["a", "m", "g"], notas: ["a", "m", "g"], atalhos: ["a", "m", "l", "g"] };
const tamsDe = (id) => TAMS_DO_CARD[id] ?? ["a", "p", "m", "l", "g"];
const formaDoPc = (id, t) => (t === "a" || !NxPalco.FORMA[t] ? { span: CARDS[id].span, alt: 0 } : { span: NxPalco.FORMA[t].col, alt: ALT_PC[NxPalco.FORMA[t].lin] });
const tamDe = (id) => (tamsDe(id).includes(estadoCards.tam?.[id]) ? estadoCards.tam[id] : "a");
/** O tamanho livre de antes vira o mais parecido. */
function tamDoAntigo(id, t) {
  if (!CARDS[id] || !t?.alt) return "a";
  return NxPalco.tamPorPerto(tamsDe(id).filter((x) => x !== "a"), (t.span ?? CARDS[id].span) * 280, t.alt, (x) => { const f = formaDoPc(id, x); return { w: f.span * 280, h: f.alt }; });
}
function mudarTam(id, t) {
  estadoCards.tam = { ...estadoCards.tam };
  if (t === "a") delete estadoCards.tam[id]; else estadoCards.tam[id] = t;
  salvarCards();
}

/** Ordem de fábrica. Cards fora desta lista existem mas nascem desligados. */
const CARDS_VIVOS = ["dia", "clima", "musica", "academia", "rapida", "computador"];
const CARDS_PADRAO = [...CARDS_VIVOS, "atalhos", "conversas"];
/** 22/12: o que virou parte do palco, do "Seu dia" ou do "Computador". Continuam em Personalizar. */
const CARDS_JUNTADOS = ["sugestoes", "hoje", "agenda", "lembretes", "rotinas", "saude", "discos", "processos"];

/**
 * `fixos` são desenhados antes de todos os outros e não saem do lugar quando você arrasta
 * o resto. Serve para o que você quer sempre no mesmo canto — clima, no caso.
 */
let estadoCards = { ordem: CARDS_PADRAO.slice(), ocultos: [], fixos: [], tamanhos: {}, versao: 3 };
/** O arranjo de fábrica: os vivos em volta do palco; o resto espera em Personalizar. */
const estadoDeFabrica = () => ({
  ordem: [...CARDS_PADRAO, ...Object.keys(CARDS).filter(id => !CARDS_PADRAO.includes(id))],
  ocultos: Object.keys(CARDS).filter(id => !CARDS_PADRAO.includes(id)), fixos: [], tamanhos: {}, versao: 3,
});
let dadosInicio = {};

function cardsVisiveis() {
  const vis = estadoCards.ordem.filter(id => CARDS[id] && !estadoCards.ocultos.includes(id));
  // Fixos primeiro, na ordem em que foram fixados; o resto mantém a ordem arrastada.
  const fixos = (estadoCards.fixos ?? []).filter(id => vis.includes(id));
  return [...fixos, ...vis.filter(id => !fixos.includes(id))];
}

function ehFixo(id) { return (estadoCards.fixos ?? []).includes(id); }

// ─────────────────────────────────────────────────
// BUSCA DE DADOS
// ─────────────────────────────────────────────────

/**
 * Busca só o que os cards visíveis pedem, em paralelo. Cada fonte falha por conta própria:
 * o Spotify fora do ar ou o clima sem rede não podem derrubar a tela inteira — é por isso
 * que cada uma vai num `catch` separado em vez de um `Promise.all` cru.
 */
async function carregarDadosInicio() {
  // O palco usa o clima e as sugestões mesmo com os cards deles desligados.
  const precisa = new Set([...cardsVisiveis().flatMap(id => CARDS[id].precisa), "clima", "sugestoes"]);
  const d = {};
  const jobs = [];

  const rpc = async (chave, metodo, params, extrai) => {
    try {
      const r = await window.nx.rpc(metodo, params);
      d[chave] = extrai(r.result);
    } catch { d[chave] = undefined; }
  };

  if (precisa.has("telemetria")) jobs.push(rpc("telemetria", "system.telemetry", undefined, r => r));
  if (precisa.has("lembretes")) jobs.push(rpc("lembretes", "reminders.list", undefined, r =>
    (r?.reminders ?? []).filter(x => !x.firedAt && x.dueAt > Date.now()).sort((a, b) => a.dueAt - b.dueAt)));
  if (precisa.has("processos")) jobs.push(rpc("processos", "system.processes", undefined, r =>
    (r?.processes ?? []).slice().sort((a, b) => (b.cpu ?? 0) - (a.cpu ?? 0))));
  // `apps.list` devolve { key, command }, não strings — o card só quer o nome.
  if (precisa.has("programas")) jobs.push(rpc("programas", "apps.list", undefined,
    r => agruparCatalogo(r?.apps ?? []).map(p => p.nome)));
  if (precisa.has("memoria")) jobs.push(rpc("memoria", "memory.list", undefined, r => r?.facts ?? []));
  if (precisa.has("rotinas")) jobs.push(rpc("rotinas", "rotinas.list", undefined, r => r?.rotinas ?? []));
  if (precisa.has("saude")) jobs.push(rpc("saude", "system.saude", undefined, r => r?.itens ?? null));
  if (precisa.has("foco")) jobs.push(rpc("foco", "foco.status", undefined, r => r ?? null));
  if (precisa.has("listas")) jobs.push(rpc("listas", "listas.list", undefined, r => r?.listas ?? []));
  if (precisa.has("timers")) jobs.push(rpc("timers", "timers.list", undefined, r => r?.timers ?? []));
  if (precisa.has("hoje")) jobs.push(rpc("hoje", "resumo.dia", undefined, r => r?.texto ?? null));
  if (precisa.has("aprendi")) jobs.push(rpc("aprendi", "memory.sugestoes", undefined, r => r?.sugestoes ?? []));
  if (precisa.has("agenda")) jobs.push((async () => {
    try {
      const st = (await window.nx.rpc("agenda.status")).result;
      d.agenda = st?.conectado ? (await window.nx.rpc("agenda.dia", { quando: "hoje" })).result : null;
    } catch { d.agenda = null; }
  })());
  if (precisa.has("conversas")) jobs.push((async () => {
    try { d.conversas = (await window.nx.chatSessionsList()).slice().sort((a, b) => (b.updatedAt ?? 0) - (a.updatedAt ?? 0)); } catch { d.conversas = []; }
  })());
  if (precisa.has("caixa")) jobs.push((async () => {
    try { d.caixa = (await window.nx.getMailboxThread()).slice().sort((a, b) => b.createdAt - a.createdAt); } catch { d.caixa = []; }
  })());
  if (precisa.has("notas")) jobs.push((async () => {
    try { d.notas = String((await window.nx.getConfig())?.homeNotas ?? ""); } catch { d.notas = ""; }
  })());
  if (precisa.has("rede")) jobs.push((async () => {
    try {
      const [info, ends] = await Promise.all([window.nx.getPairingInfo(), window.nx.rpc("pairing.endpoints").catch(() => null)]);
      d.rede = { ...info, celular: (ends?.result?.conectados ?? 0) > 0 };
    } catch { d.rede = null; }
  })());
  if (precisa.has("clipboard")) jobs.push(rpc("clipboard", "clipboard.get", undefined, r => r?.text ?? ""));
  if (precisa.has("sugestoes")) jobs.push(rpc("sugestoes", "suggestions.list", undefined, r => r?.suggestions ?? []));
  if (precisa.has("clima")) jobs.push(rpc("clima", "weather.now", undefined, r => r ?? null));

  if (precisa.has("insights")) {
    jobs.push((async () => {
      try { d.insights = await window.nx.getInsights(); } catch { d.insights = []; }
    })());
  }
  if (precisa.has("spotify")) {
    jobs.push((async () => {
      try {
        const n = await window.nx.spotifyNowPlaying();
        // O RPC devolve { nowPlaying }, o IPC devolve o objeto direto — aceita os dois.
        const np = n?.nowPlaying ?? n;
        d.spotify = np && np.track ? np : null;
      } catch { d.spotify = null; }
    })());
  }

  await Promise.all(jobs);
  return d;
}

// ─────────────────────────────────────────────────
// DESENHO
// ─────────────────────────────────────────────────

const gradeInicio = () => document.getElementById("home-grid");

/**
 * Verdadeiro enquanto um dedo está na quina de um card.
 *
 * 🔴 A Início se redesenha sozinha por vários caminhos com temporizador — o tique do
 * Spotify (400 ms), o re-sorteio das bolhas (120 ms) e a volta do foco da janela. Se um
 * deles disparasse no meio de um redimensionamento, o `innerHTML` da grade seria trocado,
 * o puxador sairia do DOM levando junto a captura do ponteiro, e o `pointerup` nunca
 * chegaria: o gesto morreria no meio e o card voltaria ao tamanho antigo sozinho.
 */
let redimensionandoAgora = false;

function desenharInicio() {
  const grade = gradeInicio();
  if (!grade) return;
  // Redesenhar agora arrancaria do DOM o elemento que está recebendo o gesto. Quem
  // chamou volta a desenhar no próximo ciclo; nenhum dos chamadores é a única chance de
  // atualizar a tela.
  if (redimensionandoAgora || cardArrastado) return;
  // Digitando nas notas: o redesenho periódico (tique do Spotify, volta do foco) trocaria a
  // textarea por outra e a frase pararia no meio. Quem chamou redesenha no próximo ciclo.
  if (document.activeElement?.id === "notas-caixa") return;
  const todos = cardsVisiveis(), quietos = palcoQuietos(todos);
  const visiveis = todos.filter(id => !quietos.includes(id));

  // 22/12: card que não mudou fica como está (não pisca, não perde o que está sendo digitado).
  const antes = new Map([...grade.querySelectorAll(".home-card")].map(el => [el.dataset.card, el]));
  grade.querySelector(".home-empty.solta")?.remove();
  let anterior = document.getElementById("home-palco");
  for (const id of visiveis) {
    const c = CARDS[id];
    const fixo = ehFixo(id);
    // Sem escolha, o card tem a largura do catálogo e a altura do conteúdo.
    const tam = tamDe(id), t = formaDoPc(id, tam), span = t.span;
    const corpo = c.render(dadosInicio, true), direita = c.direita?.(dadosInicio);
    const jan = c.janela?.(dadosInicio) ?? null;
    const estilos = [t.alt ? `--alt:${t.alt}px` : "", jan?.estilo ?? "", c.estilo?.() ?? ""].filter(Boolean).join(";");
    const estilo = estilos ? ` style="${estilos}"` : "";
    const classe = typeof c.classe === "function" ? c.classe(dadosInicio) : c.classe ?? "";
    const html = `<section class="home-card${fixo ? " fixo" : ""}${jan ? " janelada" : ""}${classe ? ` ${classe}` : ""}" data-card="${id}" data-span="${span}" data-tam="${tam}" draggable="${!fixo}"${estilo}>${jan ? janelaHtml(jan) : ""}
      <header class="home-card-head">
        <span class="home-card-title">${ico(c.icone, "ico-sm")}<span>${escHtml(c.titulo)}</span></span>
        ${direita ? `<span class="home-card-dir">${escHtml(direita)}</span>` : ""}
        <button class="home-card-pin" data-fixar="${id}" title="${fixo ? "Soltar" : "Fixar no topo"}" aria-pressed="${fixo}">${ico("pin", "ico-sm")}</button>
        ${fixo ? "" : `<span class="home-card-grip" title="Arraste para reordenar">${ico("grip", "ico-sm")}</span>`}
      </header>
      <div class="home-card-corpo">${corpo}</div>
      <span class="home-card-resize" data-resize="${id}" title="Arraste para mudar o tamanho. Duplo clique ajusta ao conteúdo."></span>
    </section>`;
    let el = antes.get(id);
    if (!el || el.desenho !== html) {
      const molde = document.createElement("template");
      molde.innerHTML = html;
      const novo = molde.content.firstElementChild;
      novo.desenho = html;
      if (el) { novo.style.animation = "none"; el.replaceWith(novo); }
      el = novo;
    }
    antes.delete(id);
    if (anterior.nextElementSibling !== el) anterior.after(el);
    anterior = el;
  }
  antes.forEach(el => el.remove());

  if (!todos.length) grade.insertAdjacentHTML("beforeend", `<div class="home-empty solta">Todos os cards estão desligados. Use “Personalizar”.</div>`);
  palcoLinhaQuieta(quietos);
}

/** "quinta-feira, 18 de setembro" — a data por extenso vai na linha de baixo da saudação. */
function dataPorExtenso() {
  const s = new Date().toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" });
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function atualizarRelogio() {
  const el = document.getElementById("home-relogio");
  if (el) el.textContent = new Date().toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
}
setInterval(() => { if (layoutEl.getAttribute("data-view") === "inicio") atualizarRelogio(); }, 20_000);

function atualizarChipClima() {
  const chip = document.getElementById("home-clima-chip");
  if (!chip) return;
  const c = dadosInicio.clima;
  if (typeof c?.temperatura !== "number") { chip.hidden = true; return; }
  // Com o card "Lá fora" na tela, o chip seria a mesma coisa duas vezes.
  chip.hidden = cardsVisiveis().includes("clima");
  chip.innerHTML = `${ico(c.icone ?? "cloud", "ico-sm")}<b>${Math.round(c.temperatura)}°</b><span>${escHtml(c.descricao)}</span>`;
}

// ── Timer ──
//
// Conta no renderer, mas o AVISO é um lembrete de verdade: assim o PC fala e notifica na
// hora certa mesmo com o dashboard escondido na bandeja. Pausar cancela o lembrete e
// guarda o que resta; iniciar de novo cria outro.
let timerEstado = { totalMs: 25 * 60000, restaMs: 25 * 60000, fim: null, lembreteId: null };
let timerTick = 0;

function desenharTimerNoLugar() {
  const card = document.querySelector('[data-card="timer"] .home-card-corpo');
  if (card) card.innerHTML = CARDS.timer.render();
}

async function timerIniciar() {
  const t = timerEstado;
  if (t.fim) return;
  const resta = t.restaMs > 0 ? t.restaMs : t.totalMs;
  t.fim = Date.now() + resta;
  t.restaMs = resta;
  try {
    const r = await window.nx.rpc("reminders.create", { text: `Timer de ${Math.round(t.totalMs / 60000)} minutos terminou`, dueAt: t.fim + 500 });
    t.lembreteId = r.result?.reminder?.id ?? null;
  } catch { t.lembreteId = null; }
  clearInterval(timerTick);
  timerTick = setInterval(() => {
    const v = document.getElementById("timer-visor");
    const anel = document.getElementById("timer-anel");
    const resta = Math.max(0, t.fim - Date.now());
    if (v) v.textContent = msParaTempo(resta);
    if (anel) anel.style.strokeDashoffset = (100 - (resta / t.totalMs) * 100).toFixed(2);
    if (resta <= 0) {
      clearInterval(timerTick);
      t.fim = null; t.restaMs = t.totalMs; t.lembreteId = null;
      showToast("Tempo esgotado.");
      desenharTimerNoLugar();
    }
  }, 1000);
  desenharTimerNoLugar();
}

async function timerPausar() {
  const t = timerEstado;
  if (!t.fim) return;
  t.restaMs = Math.max(0, t.fim - Date.now());
  t.fim = null;
  clearInterval(timerTick);
  if (t.lembreteId) { try { await window.nx.rpc("reminders.cancel", { id: t.lembreteId }); } catch { /* já disparou */ } t.lembreteId = null; }
  desenharTimerNoLugar();
}

async function timerZerar(minutos) {
  await timerPausar();
  if (minutos) timerEstado.totalMs = minutos * 60000;
  timerEstado.restaMs = timerEstado.totalMs;
  desenharTimerNoLugar();
}

// ── Notas: grava 800 ms depois da última tecla ──
let notasTimer = 0;

async function atualizarInicio() {
  const saud = document.getElementById("home-greet");
  // O nome vem da config (fase 13): dado pessoal fica nos dados do app, não no código.
  // Fase 16: o tratamento ("chefe") vem antes do nome — é como a Ely chama o dono. Sem os
  // dois, só a saudação.
  if (saud) {
    let quem = "";
    try { const c = await window.nx.getConfig(); quem = String(c?.tratamento ?? "").trim() || String(c?.nomeDoUsuario ?? "").trim(); } catch { /* sem nome */ }
    saud.textContent = quem ? `${saudacao()}, ${quem}.` : `${saudacao()}.`;
  }
  const sub = document.getElementById("home-sub");
  if (sub && !palco.frase) sub.textContent = dataPorExtenso();
  atualizarRelogio();
  // Desenha antes de buscar: as chamadas RPC levam algumas centenas de ms, e sem isto a
  // tela ficava totalmente em branco nesse intervalo — inclusive na abertura do app.
  if (!gradeInicio()?.querySelector(".home-card")) desenharInicio();
  const [dados] = await Promise.all([carregarDadosInicio(), palcoCarregar()]);
  dadosInicio = dados;
  palcoMostrar();
  desenharInicio();
  atualizarChipClima();
  ligarTickMusica();
  atualizarOrbe();
}

// ─────────────────────────────────────────────────
// ARRASTAR PARA REORDENAR
// ─────────────────────────────────────────────────
//
// `draggable` nativo do HTML5 — o dashboard não carrega uma única biblioteca externa e
// isso não muda por causa disto. O que o navegador não dá é o movimento dos vizinhos: sem
// ajuda, os cards ao redor pulam para a posição nova de um quadro para o outro.
//
// FLIP resolve: mede onde cada card estava (First), reordena o DOM (Last), aplica o
// deslocamento inverso como transform (Invert) e deixa a transição levar de volta a zero
// (Play). O card se move de onde estava até onde foi, em vez de aparecer lá.

let cardArrastado = null;

function medirCards() {
  const m = new Map();
  gradeInicio()?.querySelectorAll(".home-card").forEach(el => m.set(el.dataset.card, el.getBoundingClientRect()));
  return m;
}

function animarDeslocamento(antes) {
  gradeInicio()?.querySelectorAll(".home-card").forEach(el => {
    const a = antes.get(el.dataset.card);
    if (!a) return;
    const b = el.getBoundingClientRect();
    const dx = a.left - b.left, dy = a.top - b.top;
    if (!dx && !dy || !movimentoLigado()) return;
    el.style.transition = "none";
    el.style.transform = `translate(${dx}px, ${dy}px)`;
    requestAnimationFrame(() => {
      el.style.transition = "transform var(--mov-base) var(--mov-suave)";
      el.style.transform = "";
    });
  });
}

function ligarArrasto() {
  const grade = gradeInicio();
  if (!grade || grade.dataset.arrasto) return;
  grade.dataset.arrasto = "1";

  // Aqui dentro de propósito: `ligarArrasto` é chamado dos cinco lugares que redesenham a
  // Início e já tem a trava de "só uma vez". Ligar o canto num sexto ponto seria mais um
  // lugar para alguém esquecer de atualizar.
  ligarRedimensionamento();

  // 10/11: arrastar o volume (ou selecionar num campo) dentro de um card arrastava o card junto:
  // o `draggable` do card vale para tudo dentro dele. Começou num controle, o card não arrasta.
  grade.addEventListener("pointerdown", (e) => {
    const card = e.target.closest(".home-card");
    if (!card || card.classList.contains("fixo")) return;
    card.draggable = !e.target.closest("input, textarea, select, button, a, [contenteditable]");
  }, true);
  grade.addEventListener("dragstart", (e) => {
    const card = e.target.closest(".home-card");
    if (!card || card.classList.contains("fixo")) return;
    cardArrastado = card.dataset.card;
    card.classList.add("arrastando");
    e.dataTransfer.effectAllowed = "move";
    // Firefox exige que algo seja escrito no dataTransfer para o arrasto começar.
    e.dataTransfer.setData("text/plain", cardArrastado);
  });

  grade.addEventListener("dragend", (e) => {
    e.target.closest(".home-card")?.classList.remove("arrastando");
    cardArrastado = null;
    salvarCards();
  });

  grade.addEventListener("dragover", (e) => {
    e.preventDefault();
    const alvo = e.target.closest(".home-card");
    if (!alvo || !cardArrastado || alvo.dataset.card === cardArrastado) return;
    // Soltar em cima de um fixo não faz nada: ele é fixo justamente para não sair de lá.
    if (alvo.classList.contains("fixo")) return;

    const de = estadoCards.ordem.indexOf(cardArrastado);
    const para = estadoCards.ordem.indexOf(alvo.dataset.card);
    if (de < 0 || para < 0) return;

    const antes = medirCards();
    estadoCards.ordem.splice(para, 0, ...estadoCards.ordem.splice(de, 1));
    const el = grade.querySelector(`[data-card="${cardArrastado}"]`);
    if (de < para) alvo.after(el); else alvo.before(el);
    animarDeslocamento(antes);
  });
}

async function salvarCards() {
  // O objeto inteiro, porque `setOverride` faz merge raso: gravar só `ordem` apagaria
  // `ocultos` e `fixos`.
  await window.nx.setConfig({ homeCards: estadoCards }).catch(() => showToast("Não consegui salvar.", true));
}

// ─────────────────────────────────────────────────
// REDIMENSIONAR CARD PELO CANTO
// ─────────────────────────────────────────────────

/**
 * Arrastar a quina muda largura e altura do card, como numa janela do Windows.
 *
 * Encaixa num dos cinco tamanhos do celular (24/12): um card com medida livre não teria como
 * se alinhar com o vizinho, e a grade abriria buracos irregulares a cada ajuste.
 *
 * Usa Pointer Events com `setPointerCapture` em vez de escutar o `mousemove` do
 * documento: com a captura, o gesto continua chegando ao puxador mesmo quando o ponteiro
 * sai do card — que é o caso normal ao aumentar — e não é preciso montar e desmontar
 * ouvintes globais que vazam se o `pointerup` se perder.
 */
function ligarRedimensionamento() {
  const grade = gradeInicio();
  if (!grade) return;

  grade.addEventListener("pointerdown", e => {
    const puxador = e.target.closest("[data-resize]");
    if (!puxador) return;
    e.preventDefault();
    e.stopPropagation();

    const id = puxador.dataset.resize;
    const card = puxador.closest(".home-card");
    if (!card) return;

    const x0 = e.clientX, y0 = e.clientY;
    const alturaInicial = card.getBoundingClientRect().height;
    const spanInicial = Number(card.dataset.span) || 1;

    // Largura de uma coluna, medida da grade viva: `auto-fill` decide quantas colunas
    // cabem, então este número muda com o tamanho da janela e não pode ser constante.
    //
    // ⚠️ Só entram as partes que são REALMENTE um comprimento. Num grid já renderizado o
    // Chromium devolve o valor usado ("284.5px 284.5px …"), que é o que se quer; mas em
    // elemento não renderizado ele devolve o valor declarado
    // ("repeat(auto-fill, minmax(280px, 1fr))"), e aí contar as partes daria 3 colunas
    // inventadas e `parseFloat("repeat(auto-fill,")` daria NaN. Filtrar resolve os dois:
    // sobra a lista de larguras quando existe, e nada quando não existe — caso em que o
    // fallback assume.
    const estilo = getComputedStyle(grade);
    const colunas = estilo.gridTemplateColumns.split(" ")
      .map(parseFloat)
      .filter(Number.isFinite);
    const larguraColuna = colunas[0] || 280;
    const gap = parseFloat(estilo.gap) || 14;
    // Sem lista utilizável, o teto vem da largura real da grade em vez de um chute.
    const maxSpan = Math.max(1, colunas.length || Math.floor(grade.getBoundingClientRect().width / (larguraColuna + gap)));

    puxador.setPointerCapture(e.pointerId);
    document.body.classList.add("redimensionando");
    // Trava o redesenho enquanto o dedo está na quina — ver `desenharInicio`.
    redimensionandoAgora = true;

    let tamFinal = tamDe(id);

    function aoMover(ev) {
      const dx = ev.clientX - x0;
      const dy = ev.clientY - y0;

      // Encaixa no mais parecido dos cinco tamanhos, os mesmos do celular.
      const largo = (n) => n * larguraColuna + (n - 1) * gap;
      const cabem = tamsDe(id).filter((x) => x !== "a" && NxPalco.FORMA[x].col <= maxSpan);
      if (!cabem.length) return;
      tamFinal = NxPalco.tamPorPerto(cabem, largo(spanInicial) + dx, alturaInicial + dy, (x) => { const f = formaDoPc(id, x); return { w: largo(f.span), h: f.alt }; });
      const f = formaDoPc(id, tamFinal);
      card.dataset.span = String(f.span);
      card.dataset.tam = tamFinal;
      card.style.setProperty("--alt", `${f.alt}px`);
    }

    function aoSoltar(ev) {
      try { puxador.releasePointerCapture?.(ev?.pointerId ?? e.pointerId); } catch { /* já solto */ }
      puxador.removeEventListener("pointermove", aoMover);
      puxador.removeEventListener("pointerup", aoSoltar);
      puxador.removeEventListener("pointercancel", aoSoltar);
      window.removeEventListener("pointerup", aoSoltar);
      window.removeEventListener("blur", aoSoltar);
      document.body.classList.remove("redimensionando");
      redimensionandoAgora = false;

      mudarTam(id, tamFinal);
      desenharInicio();
    }

    puxador.addEventListener("pointermove", aoMover);
    puxador.addEventListener("pointerup", aoSoltar);
    puxador.addEventListener("pointercancel", aoSoltar);
    // Rede de segurança: se o puxador sumir do DOM no meio do gesto, ou a janela perder o
    // foco, o `pointerup` dele nunca chega — e sem isto o `body.redimensionando` ficaria
    // para sempre, deixando o dashboard inteiro com cursor de redimensionar e texto
    // inselecionável, sem nada na tela explicando o porquê.
    window.addEventListener("pointerup", aoSoltar);
    window.addEventListener("blur", aoSoltar);
  });

  // Duplo clique no canto devolve o tamanho automático. Sem esta saída, um card esticado
  // sem querer só voltaria pelo "restaurar padrão", que zera a tela inteira.
  grade.addEventListener("dblclick", e => {
    const puxador = e.target.closest("[data-resize]");
    if (!puxador) return;
    const id = puxador.dataset.resize;
    mudarTam(id, "a");
    desenharInicio();
  });
}

async function carregarCards() {
  try {
    const cfg = await window.nx.getConfig();
    const gravado = cfg?.homeCards;
    // 22/12: o arranjo de antes passa uma vez para a Início nova, com o que ele tinha ligado.
    const salvo = gravado?.ordem?.length ? NxPalco.layoutV3({ ...gravado, ocultos: gravado.ocultos ?? [] }, CARDS_VIVOS, CARDS_JUNTADOS) : null;
    if (salvo) {
      // Um card removido numa versão futura não pode sobrar na ordem gravada, e um card
      // novo tem que aparecer para quem já tinha configuração salva — senão ele nasce
      // invisível e ninguém descobre que existe.
      const conhecidos = salvo.ordem.filter(id => CARDS[id]);
      const faltando = Object.keys(CARDS).filter(id => !conhecidos.includes(id));
      // Card novo que é de fábrica entra logo depois do vizinho dele na ordem de fábrica, não
      // no fim da tela (o "Hoje", bloco 126, nasceria lá embaixo, depois de Discos).
      const ordem = [...conhecidos];
      for (const id of faltando) {
        const i = CARDS_PADRAO.indexOf(id);
        const antes = i > 0 ? CARDS_PADRAO.slice(0, i).reverse().find(v => ordem.includes(v)) : undefined;
        if (i < 0) ordem.push(id);
        else if (antes) ordem.splice(ordem.indexOf(antes) + 1, 0, id);
        else ordem.unshift(id);
      }
      estadoCards = {
        ordem,
        ocultos: (salvo.ocultos ?? []).filter(id => CARDS[id])
          .concat(faltando.filter(id => !CARDS_PADRAO.includes(id))),
        // Configuração gravada antes desta versão não tem `fixos` — nasce sem nenhum,
        // em vez de reimpor o padrão de fábrica por cima de uma escolha já feita.
        fixos: (salvo.fixos ?? []).filter(id => CARDS[id]),
        // Mesma regra para `tamanhos`, que chegou depois: card sem entrada usa o tamanho
        // declarado no catálogo e cresce com o conteúdo, como sempre foi.
        tamanhos: Object.fromEntries(
          Object.entries(salvo.tamanhos ?? {}).filter(([id]) => CARDS[id])
        ),
        tam: salvo.tam ?? Object.fromEntries(Object.entries(salvo.tamanhos ?? {}).map(([id, t]) => [id, tamDoAntigo(id, t)]).filter(([, t]) => t !== "a")),
        versao: 3,
      };
      if (gravado.versao !== 3) void salvarCards();
    } else estadoCards = estadoDeFabrica();
  } catch { /* fica com o padrão */ }
}

// ─────────────────────────────────────────────────
// PERSONALIZAR: ligar e desligar card
// ─────────────────────────────────────────────────

function abrirPersonalizar() {
  const cx = document.getElementById("home-personalizar");
  if (!cx) return;
  const aberto = cx.classList.toggle("aberto");
  desenharInicio();   // arrumando, os cards sem novidade também aparecem
  if (!aberto) return;
  // Uma linha por card, com tudo à mão: ligar, fixar e mover. O arrasto continua
  // valendo, mas botão funciona sem mira — e sem mira é o caso de quem tem pressa.
  cx.innerHTML = `<div class="pers-lista">` + cardsVisiveis().concat(
    Object.keys(CARDS).filter(id => estadoCards.ocultos.includes(id))
  ).map((id) => {
    const c = CARDS[id];
    const ligado = !estadoCards.ocultos.includes(id);
    const fixo = ehFixo(id);
    const i = cardsVisiveis().indexOf(id);
    return `<div class="pers-linha${ligado ? "" : " off"}">
      <label class="pers-nome">
        <input type="checkbox" data-card-toggle="${id}" ${ligado ? "checked" : ""}>
        ${ico(c.icone, "ico-sm")}<span>${escHtml(c.titulo)}</span>
      </label>
      <button data-tam-de="${id}" class="pers-tam" ${ligado ? "" : "disabled"} title="Trocar o tamanho">${NxPalco.NOME_DO_TAM[tamDe(id)]}</button>
      <button data-fixar="${id}" class="${fixo ? "aceso" : ""}" title="${fixo ? "Soltar" : "Fixar no topo"}">${ico("pin", "ico-sm")}</button>
      <button data-mover="${id}" data-dir="-1" ${!ligado || i <= 0 ? "disabled" : ""} title="Subir">${ico("chevron-up", "ico-sm")}</button>
      <button data-mover="${id}" data-dir="1" ${!ligado || i < 0 || i >= cardsVisiveis().length - 1 ? "disabled" : ""} title="Descer">${ico("chevron-down", "ico-sm")}</button>
    </div>`;
  }).join("") + `</div>
  <button class="pers-padrao" data-padrao="1">${ico("refresh", "ico-sm")}<span>Voltar ao padrão</span></button>`;
}

// ─────────────────────────────────────────────────
// AÇÕES DA TELA
// ─────────────────────────────────────────────────
//
// Um ouvinte só, delegado na tela inteira: os cards são redesenhados a cada atualização, e
// ouvinte preso em elemento redesenhado morre junto com ele.

document.getElementById("view-inicio")?.addEventListener("click", async (e) => {
  const alvo = (sel) => e.target.closest(sel);

  const btnPers = alvo("#home-btn-personalizar");
  if (btnPers) { abrirPersonalizar(); return; }

  const fixar = alvo("button[data-fixar]");
  if (fixar) {
    const id = fixar.dataset.fixar;
    const fixos = estadoCards.fixos ?? [];
    estadoCards.fixos = fixos.includes(id) ? fixos.filter(x => x !== id) : [...fixos, id];
    // 10/11: fixar e mover só reordenam o que já está na tela — redesenha com os dados que já
    // estão aqui e grava por trás. Antes esperava gravar e buscar TODOS os dados da Início de
    // novo (clima, Spotify, PC…), e o fixar parecia não funcionar.
    desenharInicio();
    ligarArrasto();
    salvarCards();
    if (document.getElementById("home-personalizar")?.classList.contains("aberto")) {
      abrirPersonalizar(); abrirPersonalizar();   // redesenha a lista sem fechá-la
    }
    return;
  }

  const medida = alvo("button[data-tam-de]");
  if (medida) {
    const id = medida.dataset.tamDe, t = NxPalco.proximoTam(tamsDe(id), tamDe(id));
    mudarTam(id, t);
    medida.textContent = NxPalco.NOME_DO_TAM[t];
    desenharInicio();
    return;
  }

  const desligar = alvo("button[data-desligar-em]");
  if (desligar) { await desligarEm(Number(desligar.dataset.desligarEm)); return; }

  const mover = alvo("button[data-mover]");
  if (mover) {
    const id = mover.dataset.mover;
    const dir = Number(mover.dataset.dir);
    const vis = cardsVisiveis();
    const de = vis.indexOf(id), para = de + dir;
    if (de < 0 || para < 0 || para >= vis.length) return;
    // Reordena a lista visível e reescreve a ordem completa preservando a posição dos
    // ocultos — mesma regra do arrasto.
    const nova = vis.slice();
    nova.splice(para, 0, ...nova.splice(de, 1));
    let k = 0;
    estadoCards.ordem = estadoCards.ordem.map(x => (vis.includes(x) ? nova[k++] : x));
    desenharInicio();
    ligarArrasto();
    salvarCards();
    abrirPersonalizar(); abrirPersonalizar();
    return;
  }

  const padrao = alvo("button[data-padrao]");
  if (padrao) {
    // Desfaz os tamanhos também: um card esticado depois de "restaurar" pareceria defeito.
    estadoCards = estadoDeFabrica();
    await salvarCards();
    await atualizarInicio();
    ligarArrasto();
    abrirPersonalizar(); abrirPersonalizar();
    showToast("Cards de volta ao padrão.");
    return;
  }

  const quick = alvo("button[data-quick]");
  if (quick) {
    if (quick.dataset.quick === "mute") {
      try { await window.nx.rpc("volume.set", { level: "mute" }); showToast("Mudo."); } catch { showToast("Não deu certo.", true); }
      return;
    }
    await acaoRapida(quick);
    return;
  }

  const ir = alvo("[data-ir]");
  if (ir) {
    const onde = ir.dataset.ir;
    if (onde === "chat") { switchView("chat"); switchChatMode("ai"); }
    else if (onde === "rotinas") switchView("rotinas");
    else if (onde === "caixa") { switchView("chat"); switchChatMode("self"); }
    else if (onde === "nova-conversa") { switchView("chat"); switchChatMode("ai"); startNewConversation(); }
    else if (onde === "paleta") abrirPaleta();
    return;
  }

  const ajg = alvo("[data-ir-ajustes]");
  if (ajg) { switchView("ajustes"); setTimeout(() => abrirSecao(ajg.dataset.irAjustes), 80); return; }

  // Listas (bloco 135) e timers com nome (bloco 136).
  const lc = alvo(".lista-check"), lr = alvo("[data-lista-remover]"), tc = alvo("[data-timer-cancelar]");
  if (lc || lr || tc) {
    try {
      if (lc) await window.nx.rpc("listas.toggle", { listaId: lc.dataset.listaId, itemId: lc.dataset.itemId, feito: lc.dataset.feito === "1" });
      else if (lr) await window.nx.rpc("listas.remove", { listaId: lr.dataset.listaId, itemId: lr.dataset.listaRemover });
      else { await window.nx.rpc("timers.cancel", { id: tc.dataset.timerCancelar }); showToast("Timer cancelado."); }
    } catch (err) { showToast(err?.message || "Não deu certo.", true); }
    await atualizarInicio();
    return;
  }

  // Sugestões de memória (fase 13).
  const so = alvo("[data-sug-ok]"), sn = alvo("[data-sug-nao]");
  if (so || sn) {
    try {
      if (so) { await window.nx.rpc("memory.aceitar", { id: so.dataset.sugOk }); showToast("Guardado na memória."); }
      else { await window.nx.rpc("memory.recusar", { id: sn.dataset.sugNao }); showToast("Descartado."); }
    } catch (err) { showToast(err?.message || "Não deu certo.", true); }
    await atualizarInicio();
    return;
  }

  // Modo foco (fase 12).
  const fm = alvo("[data-foco-min]");
  if (fm) {
    try {
      const r = await window.nx.rpc("foco.start", { minutos: Number(fm.dataset.focoMin), fechar: document.getElementById("foco-fechar")?.checked === true });
      showToast(`Foco por ${r.result?.minutos} min.`);
    } catch (err) { showToast(err?.message || "Não deu certo.", true); }
    await atualizarInicio();
    return;
  }
  const fb = alvo("[data-foco]");
  if (fb) {
    if (fb.dataset.foco === "editar") { const f = document.querySelector("[data-foco-form]"); if (f) { f.hidden = false; f.elements.apps.focus(); } return; }
    if (fb.dataset.foco === "parar") { try { await window.nx.rpc("foco.stop"); } catch { /* segue */ } await atualizarInicio(); }
    return;
  }

  // Os consertos do card Saúde (fase 12).
  const sd = alvo("[data-saude-tipo]");
  if (sd) {
    const { saudeTipo: tipo, saudeValor: valor } = sd.dataset;
    if (tipo === "painel") { abrirPainelPc(valor); return; }
    sd.disabled = true;
    try {
      const r = tipo === "rpc" ? await window.nx.rpc(valor) : await window.nx.rpc("system.saude.consertar", { item: valor });
      if (r?.result?.cancelado) return;
      showToast(r?.result?.message ?? r?.result?.mensagem ?? "Feito.");
    } catch (err) { showToast(err?.message || "Não deu certo.", true); }
    finally { sd.disabled = false; await atualizarInicio(); }
    return;
  }

  const painel = alvo("[data-painel]");
  if (painel) { abrirPainelPc(painel.dataset.painel); return; }

  const conv = alvo("[data-conversa]");
  if (conv) { switchView("chat"); switchChatMode("ai"); openConversation(conv.dataset.conversa); return; }

  const tm = alvo("[data-timer-min]");
  if (tm) { await timerZerar(Number(tm.dataset.timerMin)); return; }
  const tb = alvo("[data-timer]");
  if (tb) {
    if (tb.dataset.timer === "iniciar") await timerIniciar();
    else if (tb.dataset.timer === "pausar") await timerPausar();
    else await timerZerar();
    return;
  }

  const notas = alvo("[data-notas]");
  if (notas) {
    const texto = document.getElementById("notas-caixa")?.value ?? "";
    if (!texto.trim()) return;
    try {
      if (notas.dataset.notas === "copiar") { await window.nx.rpc("clipboard.set", { text: texto }); showToast("Copiado."); }
      else { await window.nx.mailboxSend(texto); showToast("Mandado para o celular."); }
    } catch { showToast("Não deu certo.", true); }
    return;
  }

  const chip = alvo("#home-clima-chip");
  // Fase 23: o chip abre o tempo inteiro numa gaveta (agora, próximas horas, amanhã) e dá para
  // trocar a cidade dali — antes ele só rolava até o card, que nem sempre está na tela.
  if (chip) {
    abrirGaveta({
      titulo: "Lá fora", icone: "cloud", classe: "gaveta-clima",
      html: `<div class="home-card-corpo">${CARDS.clima.render(dadosInicio)}</div>
        <div class="clima-salvos na-gaveta"><span class="clima-salvos" data-gaveta-lugares></span><button class="u-chip" data-gaveta-clima-cidade>${ico("plus", "ico-sm")} Outro lugar</button></div>
        ${climaDaGaveta(dadosInicio.clima)}`,
      aoAbrir: (corpo, signal) => {
        const lugares = corpo.querySelector("[data-gaveta-lugares]");
        void lugaresClima().then((r) => { lugares.innerHTML = htmlLugaresClima(r, false); }).catch(() => {});
        corpo.addEventListener("click", async (ev) => {
          if (ev.target.closest("[data-gaveta-clima-cidade]")) { fecharGaveta(); switchView("ajustes"); setTimeout(() => abrirSecao("clima"), 80); return; }
          const l = ev.target.closest("[data-lugar]");
          if (!l || l.getAttribute("aria-pressed") === "true") return;
          // Marca na hora; o número novo leva uns segundos (previsão + estações).
          lugares.querySelectorAll("[data-lugar]").forEach((b) => b.setAttribute("aria-pressed", String(b === l)));
          corpo.querySelector(".home-card-corpo").style.opacity = "0.4";
          if (await usarLugarClima(JSON.parse(l.dataset.lugar))) dadosInicio.clima = (await window.nx.rpc("weather.now")).result ?? null;
          void atualizarInicio();
          if (!signal.aborted) document.getElementById("home-clima-chip")?.click();
        }, { signal });
      },
    });
    return;
  }

  const login = alvo("button[data-spotify]");
  if (login) {
    try { await window.nx.spotifyLogin(); showToast("Terminando no navegador…"); }
    catch { showToast("Não consegui abrir o login do Spotify."); }
    return;
  }

  const mus = alvo("button[data-mus]");
  if (mus) {
    const op = mus.dataset.mus;
    const n = dadosInicio.spotify;
    try {
      if (op === "playpause") await window.nx.spotifyCommand(n?.isPlaying ? "pause" : "play");
      else if (op === "shuffle") await window.nx.spotifyCommand("shuffle", !n?.shuffle);
      // off → context → track → off. Um botão só para os três estados, como no Spotify.
      else if (op === "repeat") {
        const ordem = ["off", "context", "track"];
        await window.nx.spotifyCommand("repeat", ordem[(ordem.indexOf(n?.repeat ?? "off") + 1) % 3]);
      }
      else await window.nx.spotifyCommand(op);
      setTimeout(atualizarInicio, 400);   // a API do Spotify leva um instante para refletir
    } catch { showToast("Não consegui falar com o Spotify."); }
    return;
  }

  // Pular para uma posição da faixa.
  const seek = alvo("#mus-seek");
  if (seek) {
    const n = dadosInicio.spotify;
    if (!n?.durationMs) return;
    const r = seek.getBoundingClientRect();
    const destino = Math.round(Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)) * n.durationMs);
    // Move a barra na hora: esperar a resposta do Spotify faz o clique parecer ignorado.
    n.progressMs = destino;
    const fill = document.getElementById("mus-seek-fill");
    if (fill) { fill.style.transition = "none"; fill.style.transform = `scaleX(${destino / n.durationMs})`; }
    try { await window.nx.spotifyCommand("seek", destino); } catch { showToast("Não consegui pular."); }
    return;
  }

  const abrir = alvo("button[data-abrir]");
  if (abrir) {
    try { await window.nx.rpc("apps.open", { name: abrir.dataset.abrir }); showToast(`Abrindo ${abrir.dataset.abrir}…`); }
    catch { showToast("Não consegui abrir."); }
    return;
  }

  const clip = alvo("button[data-clip]");
  if (clip) {
    if (clip.dataset.clip === "atualizar") { await atualizarInicio(); }
    else if (dadosInicio.clipboard) {
      try { await window.nx.mailboxSend(dadosInicio.clipboard); showToast("Mandado para o celular."); }
      catch { showToast("Não consegui mandar."); }
    }
    return;
  }

  const bolha = alvo("button[data-sug]");
  if (bolha) {
    const s = (dadosInicio.sugestoes ?? [])[Number(bolha.dataset.sug)];
    if (!s) return;
    // A bolha executa direto pelo RPC. Montar uma frase em português e mandar para o
    // modelo seria mais lento e não-determinístico, para um comando que já é sabido.
    if (s.acao?.metodo) {
      bolha.disabled = true;
      try {
        // A caixa de recados vive no IPC, não na superfície do RPC — o serviço de
        // sugestões marca esse caso com um método sentinela em vez de inventar um
        // método RPC só para ele.
        if (s.acao.metodo === "__mailbox") await window.nx.mailboxSend(String(s.acao.params?.texto ?? ""));
        else await window.nx.rpc(s.acao.metodo, s.acao.params);
        showToast(s.acao.aviso ?? "Feito."); await atualizarInicio();
      }
      catch { showToast("Não consegui executar."); }
      finally { bolha.disabled = false; }
    } else if (s.acao?.aba) {
      switchView(s.acao.aba);
      // 31/10: "Continuar do celular" / "Retomar" abrem a conversa certa.
      if (s.acao.conversa) void openConversation(s.acao.conversa, s.acao.continuar === true);
      // Mesmo atraso do painel de rede: a troca de aba fecha a gaveta antes de abrir outra.
      if (s.acao.painel) setTimeout(() => abrirPainelPc(s.acao.painel), 80);
    }
    return;
  }
});

// Um comando por pixel arrastado estouraria a cota da API — o valor aparece no `input`
// e só é enviado no `change`, que dispara ao soltar.
document.getElementById("view-inicio")?.addEventListener("input", (e) => {
  const notas = e.target.closest("#notas-caixa");
  if (notas) {
    const estado = document.getElementById("notas-estado");
    if (estado) estado.textContent = "Escrevendo…";
    clearTimeout(notasTimer);
    notasTimer = setTimeout(async () => {
      dadosInicio.notas = notas.value;
      try { await window.nx.setConfig({ homeNotas: notas.value }); if (estado) estado.textContent = "Guardado"; }
      catch { if (estado) estado.textContent = "Não consegui guardar"; }
    }, 800);
    return;
  }
  const v = e.target.closest("#mus-vol");
  if (!v) return;
  const saida = document.getElementById("mus-vol-val");
  if (saida) saida.textContent = v.value;
});

document.getElementById("view-inicio")?.addEventListener("change", async (e) => {
  const vol = e.target.closest("#mus-vol");
  if (vol) {
    try { await window.nx.spotifyCommand("volume", Number(vol.value)); }
    catch { showToast("Não consegui mudar o volume."); }
    if (dadosInicio.spotify) dadosInicio.spotify.volumePercent = Number(vol.value);
    return;
  }
  const t = e.target.closest("input[data-card-toggle]");
  if (!t) return;
  const id = t.dataset.cardToggle;
  estadoCards.ocultos = t.checked
    ? estadoCards.ocultos.filter(x => x !== id)
    : [...estadoCards.ocultos, id];
  // Aparece/some na hora; o card que acabou de ligar recebe os dados dele logo em seguida.
  desenharInicio();
  ligarArrasto();
  salvarCards();
  if (t.checked) atualizarInicio().then(ligarArrasto);
});

document.getElementById("view-inicio")?.addEventListener("submit", async (e) => {
  const form = e.target.closest(".lembrete-novo");
  if (!form) return;
  e.preventDefault();
  const texto = form.texto.value.trim();
  const hora = form.hora.value;
  if (!texto || !hora) { showToast("Falta o texto ou a hora."); return; }

  // A hora digitada é sempre a próxima ocorrência: 08:00 às 14h vira amanhã, não hoje de
  // manhã — senão o lembrete nasceria já vencido e dispararia na hora.
  const [h, m] = hora.split(":").map(Number);
  const quando = new Date();
  quando.setHours(h, m, 0, 0);
  if (quando.getTime() <= Date.now()) quando.setDate(quando.getDate() + 1);

  try {
    await window.nx.rpc("reminders.create", { text: texto, dueAt: quando.getTime() });
    showToast(`Lembrete criado para ${quandoTexto(quando.getTime())}.`);
    form.reset();
    await atualizarInicio();
  } catch { showToast("Não consegui criar o lembrete."); }
});

// A telemetria já chega de 5 em 5 segundos por IPC; aproveitar o mesmo evento evita um
// segundo laço de polling só para esta tela.
// Só o card de telemetria precisa desse pulso; redesenhar a tela inteira a cada 5 s
// mataria a digitação no formulário de lembrete e o arrasto em andamento.
window.nx.onTelemetry?.((t) => {
  pulsarVitais(t);   // a aba PC guarda o histórico mesmo fora dela — a faísca nasce cheia
  if (layoutEl.getAttribute("data-view") !== "inicio" || cardArrastado) return;
  if (estadoCards.ocultos.includes("computador")) return;
  const cpu = document.getElementById("home-cpu");
  const ram = document.getElementById("home-ram");
  if (cpu) animarNumero(cpu, Math.round(t.cpu_pct ?? 0));
  if (ram) animarNumero(ram, Math.round(t.ram_pct ?? 0));
  const barras = document.querySelectorAll('[data-card="computador"] .home-bar > i');
  if (barras[0]) barras[0].style.transform = `scaleX(${(t.cpu_pct ?? 0) / 100})`;
  if (barras[1]) barras[1].style.transform = `scaleX(${(t.ram_pct ?? 0) / 100})`;
  if (dadosInicio.telemetria) dadosInicio.telemetria = t;
});

// ── Novidades (fase 12) ───────────────────────────────────────────────────────
// Na primeira abertura depois de uma atualização, o que mudou aparece no topo da Início,
// uma vez. "Entendi" marca como visto; a próxima versão volta a mostrar.
/**
 * As notas da release são o markdown do GitHub; aqui só o que elas usam: **negrito** e itens
 * com "- ". Escapa antes, então nada do texto vira HTML de verdade (bloco 126 — a 1.7.0
 * apareceu com os asteriscos crus).
 */
function notasLegiveis(md) {
  return escHtml(md)
    .replace(/\*\*([^*\n]+)\*\*/g, "<strong>$1</strong>")
    // 25/10: "## Novidades" / "## Para testar" das notas apareciam com o ## cru.
    .replace(/^#{1,4} +(.+)$/gm, "<strong>$1</strong>")
    .replace(/^- /gm, "• ")
    .replace(/\n{3,}/g, "\n\n");
}

async function mostrarNovidades() {
  const alvo = document.getElementById("home-novidades");
  if (!alvo || !window.nx.novidades) return;
  let n = null;
  try { n = await window.nx.novidades(); } catch { return; }
  if (!n?.notas) return;
  alvo.innerHTML = `
    <div class="novidades-topo">${ico("sparkles")}<strong>Novidades da ${escHtml(n.versao)}</strong>
      <button type="button" id="novidades-ok">Entendi</button></div>
    <div class="novidades-texto">${notasLegiveis(n.notas)}</div>`;
  alvo.hidden = false;
  document.getElementById("novidades-ok")?.addEventListener("click", async () => {
    alvo.hidden = true;
    try { await window.nx.novidadesVistas(); } catch { /* mostra de novo na próxima abertura */ }
  });
}
mostrarNovidades();

// Lista de distrações do Modo foco (fase 12): o card troca a lista sem começar o foco.
document.getElementById("home-grid")?.addEventListener("submit", async (ev) => {
  const f = ev.target.closest("[data-foco-form]");
  if (!f) return;
  ev.preventDefault();
  const apps = f.elements.apps.value.split(",").map(s => s.trim()).filter(Boolean);
  try { await window.nx.rpc("foco.lista", { apps }); showToast("Lista salva."); } catch { showToast("Não consegui salvar.", true); }
  await atualizarInicio();
});
window.nx.onFoco?.(() => { atualizarInicio(); });
window.nx.onTimerAcabou?.(() => { atualizarInicio(); });

// Pôr item na lista pelo card (bloco 135). Aceita "leite, ovo e café" de uma vez.
document.getElementById("home-grid")?.addEventListener("submit", async (ev) => {
  const f = ev.target.closest(".lista-nova");
  if (!f) return;
  ev.preventDefault();
  const texto = f.elements.texto.value.trim();
  if (!texto) return;
  try {
    const r = await window.nx.rpc("listas.add", { lista: f.dataset.listaNome, texto });
    if (!r.result?.adicionados?.length) showToast("Já estava na lista.");
  } catch (err) { showToast(err?.message || "Não deu certo.", true); }
  await atualizarInicio();
  document.querySelector(`.lista-nova[data-lista-nome="${CSS.escape(f.dataset.listaNome)}"] input`)?.focus();
});
