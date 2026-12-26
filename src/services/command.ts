import { marcarPeloPedido } from "./marcarNaTela";
import { cuidarDoDestino } from "./tocar";
import type { AlvoNoCelular } from "./destino";
import { opinar, opiniaoSobreIniciativa } from "./iniciativa";
import { perguntaDoFundo, pedeSegundoPlano, porEmSegundoPlano, situacaoDoFundo } from "./segundoPlano";
import { pedeHermes } from "./hermes/tarefas";
import { comandoDeVigia, criarVigia, pedeVigia } from "./vigias";
import { desfazerArrumacao, ehDesfazerArrumacao } from "./memoriaArrumada";
import { substituirFatos } from "./memoryStore";
import { aplicarPedidoDeAssunto, pedidoDeAssunto } from "./assuntosDoBriefing";
import { buscarNovidades } from "./novidades";
import { aprenderDaFala, musicasParecidas, pedeParecidas } from "./musicaConversa";
import { conversaDe, pedeNotificacoes, pedeResponder, responderConversa, resumirNotificacoes, temNotificacoes } from "./notificacoesDoCelular";
import { semAcento } from "./texto";
import { actionSummary, composeChatReply, conversaRecente, decideBrain, noteFastRouted, pedidoAnterior, porqueNaoConversou, recordAssistantReply, registrarTurnoUsuario, BrainAction } from "./brain";
import { blocoDaPesquisa, deQuandoFalta, pedeAtualidade, perguntaParaPesquisa, recenteDoMundo } from "./atualidade";
import { searchWeb } from "./webSearch";
import { consultaDaConversa, materialParaConversa } from "./pesquisa";
import { contaComoAtividade, registrarAtividade } from "./atividade";
import { fastRoute } from "./fastRoute";
import { agir, soQuerSaber } from "./agente";
import { ferramenta } from "./ferramentas";
import { routeAction } from "../actions/router";
import { trackUsage } from "./history";
import { getApiKey, getConfig } from "../main/config";
import { respostaSemSaber, viaRapida } from "./cerebroHibrido";
import type { Canal } from "./estiloResposta";
import { planoDaResposta, type PlanoDaResposta } from "./contextoComando";
import { abrirNoCelularAtual, aberturaDoPedido, caminhoDoPedido, comContexto, Fonte, fontesDoPedido, marcarCaminho, marcarFeito, marcarReserva, modeloDoPedido, motivoDaReserva, musicasDaResposta, MusicasDaResposta, registrarFontes, registrarModelo, registrarMusicas, usouReserva } from "./contextoComando";
import { estadoHermes, podeTarefaNoHermes } from "./hermes/cerebro";
import { agirViaHermes, registrarForaDoHermes, responderEsclarecimentoHermes } from "./hermes/cerebro";
import { criarFiltroDeFontes, separarFontes } from "./hermes/pesquisa";
import { ehEntradaDoLive } from "./live";
import { haConfirmacaoPendente, pedirConfirmacao, responderConfirmacao } from "./confirmacao";
import { falhou } from "./promessa";
import { responderRevisao, semMarcas } from "./cartoes";
import { decidirVocativo, dosarTratamento } from "./vocativo";
import { desfazerUltima, ehPedidoDeDesfazer, ultimoDesfazer } from "./desfazer";
import { fatosUsados } from "./memoryStore";
import { pedidoDeModoCensura, responderSemCensura, semCensuraLigado, trocarModoCensura } from "./semCensura";
import { paginaPedida } from "./manualDoApp";
import { marcarPedido } from "./atualizacao";
import { fazerPedidoDireto } from "./planoDireto";

export type ResultadoComando = {
  actions: BrainAction[];
  /** O que falar/mostrar. Vazio só quando nenhuma ação produziu texto. */
  reply: string;
  /** Verdadeiro quando o pedido resolveu no `fastRoute`, sem passar pelo modelo. */
  atalho: boolean;
  /** Bloco 131: as páginas que a busca na web leu para responder (vazio sem busca). */
  fontes: Fonte[];
  /** Fase 18: a nuvem falhou e quem respondeu foi o cérebro local (o app mostra "modo local"). */
  local?: boolean;
  /** 05/11: respondida pelo modelo local no modo sem censura (selo na bolha). */
  semCensura?: boolean;
  /** 31/10: este pedido fez algo reversível — o rótulo vai para o botão "Desfazer" da bolha. */
  desfazer?: string;
  /** 31/10: fatos da memória que a resposta usou — o rodapé "Lembrei: …". */
  memoria?: { id: string; text: string }[];
  /** 23/11: o celular que pediu abre isto (app, site, música). */
  abrir?: AlvoNoCelular;
  /** 23/11: músicas sugeridas, com botões de tocar embaixo da resposta. */
  musicas?: MusicasDaResposta;
  /** 15/12: o plano que o pedido criou ou mudou (o cartão com "Abrir" no chat do celular). */
  plano?: PlanoDaResposta;
  /** 10/12: por onde passou, quem escreveu e quanto demorou (log `[comando]` e bancada). */
  caminho?: string;
  modelo?: string;
  motivoReserva?: string;
  msPrimeira?: number;
  msTotal?: number;
};

/**
 * O pipeline inteiro de um pedido, sem IPC nem janela — o mesmo para voz, chat do
 * dashboard e celular.
 *
 * Existia em duas cópias: esta (celular) e uma inline no `main.ts` (voz e dashboard). A
 * cópia do `main.ts` chamava `decideBrain` direto e NUNCA passou pelo `fastRoute`: "pausa"
 * dito ao microfone pagava uma chamada de modelo que o celular não pagava. Um caminho só,
 * e o `main.ts` fica com o que é dele — janela, bandeja, voz.
 *
 * `onActions` roda assim que as ações estão decididas e antes de executar: é o que o
 * dashboard usa para mostrar o rótulo "Abrindo o Chrome…" enquanto o executor trabalha.
 */
export type GanchosComando = {
  /** Ações decididas, antes de executar — para o rótulo "Abrindo o Chrome…". */
  onActions?: (actions: BrainAction[]) => void;
  /** Pedaço de resposta de conversa, conforme o modelo escreve. Só o `chat` emite. */
  onToken?: (token: string) => void;
  /**
   * Bloco 130: de onde veio o pedido. "voz" (padrão — microfone, áudio do celular) mantém
   * a resposta curta para falar; "texto" (chat digitado) responde como chat.
   */
  canal?: Canal;
  /** 23/11: o pedido veio do celular, e o app de lá sabe abrir apps. */
  doCelular?: { abre: boolean };
  /** 25/11: tarefa em segundo plano — não passa pelo Hermes (a sessão dele é a da conversa). */
  deFundo?: boolean;
};

export function executarComando(text: string, ganchos: GanchosComando = {}): Promise<ResultadoComando> {
  // Bloco 131: o pedido inteiro roda dentro de um contexto com o canal e as fontes.
  // 15/12: pedido agora adia a instalação automática da versão nova (fecharia o app no meio).
  marcarPedido();
  return comContexto(ganchos.canal ?? "voz", async () => {
    // 19/10: o "chefe" na medida — sorteado por resposta, só na primeira frase (vocativo.ts).
    const permitido = decidirVocativo();
    const antes = ultimoDesfazer()?.id;
    const t0 = Date.now();
    let tPrimeira = 0;
    const repassar = ganchos.onToken;
    const comTempo: GanchosComando = { ...ganchos, onToken: (t) => { if (!tPrimeira && t) tPrimeira = Date.now(); repassar?.(t); } };
    const r = await executarNoContexto(text, comTempo);
    const msTotal = Date.now() - t0, msPrimeira = (tPrimeira || Date.now()) - t0;
    const caminho = caminhoDoPedido() ?? (r.atalho ? "atalho" : "roteador"), modelo = modeloDoPedido(), motivoReserva = motivoDaReserva();
    console.log(`[comando] ${caminho}${motivoReserva ? ` (Hermes: ${motivoReserva})` : ""}${modelo ? ` · ${modelo}` : ""} · 1ª palavra ${msPrimeira} ms · total ${msTotal} ms`);
    const reply = dosarTratamento(r.reply, getConfig().tratamento ?? "", permitido);
    const novo = ultimoDesfazer();
    const memoria = fatosUsados(text, reply);
    const abrir = aberturaDoPedido(), musicas = musicasDaResposta(), plano = planoDaResposta();
    // Em segundo plano: o gosto que ele disse nesta fala (a lista de parecidas já aprende sozinha).
    if (!musicas) void aprenderDaFala(text).catch(() => {});
    return { ...r, reply, fontes: fontesDoPedido(), ...(abrir ? { abrir } : {}), ...(musicas ? { musicas } : {}), ...(plano ? { plano } : {}), ...(usouReserva() ? { local: true } : {}), ...(novo && novo.id !== antes ? { desfazer: novo.rotulo } : {}), ...(memoria.length ? { memoria } : {}), caminho, ...(modelo ? { modelo } : {}), ...(motivoReserva ? { motivoReserva } : {}), msPrimeira, msTotal };
  }, text, ganchos.doCelular ? "celular" : "pc", ganchos.doCelular?.abre === true);
}

async function executarNoContexto(
  text: string,
  ganchos: GanchosComando,
): Promise<Omit<ResultadoComando, "fontes">> {
  // Comandos fechados ("pausa", "volume 40") não precisam de modelo nenhum. Além de
  // instantâneo, isso preserva a cota de tokens por minuto da Groq para os pedidos
  // que realmente exigem interpretação.
  // Bloco 192: a Ely acabou de perguntar "Confirma? Diga sim." — este pedido é a resposta?
  // "sim" executa, "não" desiste; outra coisa descarta a pergunta e segue normal.
  const confirmado = await responderConfirmacao(text);
  if (confirmado !== null) {
    registrarTurnoUsuario(text);
    recordAssistantReply(confirmado);
    return { actions: [], reply: confirmado, atalho: true };
  }

  // 13/12 noite: "me leva para a página de monitorar o PC" falado no celular → o celular abre a
  // página dele (`elysium://ir/…`), sem modelo. Do PC não vale: lá não tem essas páginas.
  const pagina = paginaPedida(text);
  if (pagina && abrirNoCelularAtual({ rotulo: pagina.rotulo, url: `elysium://ir/${pagina.tela}` })) {
    const reply = `Abrindo ${pagina.rotulo}.`;
    registrarTurnoUsuario(text);
    recordAssistantReply(reply);
    ganchos.onToken?.(reply);
    return { actions: [], reply, atalho: true };
  }

  // 05/11: "modo sem censura" / "modo com censura" liga e desliga sem modelo nenhum.
  const censura = pedidoDeModoCensura(text);
  if (censura !== null) {
    const reply = trocarModoCensura(censura);
    ganchos.onToken?.(reply);
    return { actions: [], reply, atalho: true };
  }

  // 31/10: "desfaz" (ou o botão "Desfazer" da bolha) — a última ação reversível, sem modelo.
  if (ehPedidoDeDesfazer(text)) {
    registrarTurnoUsuario(text);
    const havia = ultimoDesfazer();
    const reply = await desfazerUltima();
    if (havia) registrarAtividade(`Desfez: ${havia.rotulo}`);
    recordAssistantReply(reply);
    ganchos.onToken?.(reply);
    return { actions: [], reply, atalho: true };
  }

  // 15/12: frases curtas de plano ("comprei o pendrive", "o cabo foi 35", "muda o Xbox pra seções")
  // resolvem por regra, na hora e sem cota. No teste do Xbox, "troca para seções" caiu num modelo
  // sem cota e virou um .txt na Área de Trabalho.
  const direto = fazerPedidoDireto(text);
  if (direto) {
    registrarTurnoUsuario(text);
    recordAssistantReply(direto);
    ganchos.onToken?.(direto);
    return { actions: [], reply: direto, atalho: true };
  }

  // Fase 20: no meio da revisão ("Ely, revisão"), o pedido é a resposta do cartão — a não ser
  // que seja um comando de verdade ("pausa", "abre o Chrome"): aí a revisão acaba e ele segue.
  const daRevisao = responderRevisao(text, (t) => { const a = fastRoute(t); return !!a && !a.every(x => x.action === "calculate"); });
  if (daRevisao !== null) {
    registrarTurnoUsuario(text);
    recordAssistantReply(daRevisao);
    return { actions: [], reply: daRevisao, atalho: true };
  }

  // Fase 21: o Hermes perguntou algo no turno anterior ("qual pasta?") — este pedido é a resposta.
  const doHermes = await responderEsclarecimentoHermes(text);
  if (doHermes !== null) {
    registrarTurnoUsuario(text);
    recordAssistantReply(doHermes);
    ganchos.onToken?.(doHermes);
    return { actions: [{ action: "chat" }], reply: doHermes, atalho: false };
  }

  // Fase 21: "modo live" que chega aqui veio do celular (a voz e o chat do PC tratam antes, no
  // main) — quem liga o laço é o app do celular; a resposta só confirma.
  if (ehEntradaDoLive(text)) {
    const reply = "Modo live ligado. Pode falar; diga tchau para sair.";
    ganchos.onToken?.(reply);
    return { actions: [{ action: "chat" }], reply, atalho: true };
  }

  // 14/11: "circula o YouTube no PC" (pedido do celular): o Lume marca na tela dele.
  if (/\b(no|do|na tela do) (pc|computador|notebook)\b/i.test(semAcento(text))) {
    const marca = await marcarPeloPedido(text).catch(() => null);
    if (marca) {
      registrarTurnoUsuario(text);
      recordAssistantReply(marca.fala);
      ganchos.onToken?.(marca.fala);
      return { actions: [{ action: "chat" }], reply: marca.fala, atalho: true };
    }
  }

  // 25/11: o que ele achou da última vez em que ela puxou conversa.
  const opiniao = opiniaoSobreIniciativa(text);
  const falaOpiniao = opiniao ? opinar(opiniao) : null;
  if (falaOpiniao) {
    registrarTurnoUsuario(text);
    recordAssistantReply(falaOpiniao);
    ganchos.onToken?.(falaOpiniao);
    return { actions: [], reply: falaOpiniao, atalho: true };
  }

  // 25/11: segundo plano e vigias.
  if (!ganchos.deFundo) {
    const fundo = pedeSegundoPlano(text);
    const vigia = fundo ? null : pedeVigia(text);
    // 21/12: criar documento, planilha, site, organizar arquivos… vai para o Hermes, em segundo plano.
    const trabalho = !vigia && pedeHermes(fundo ?? text) && podeTarefaNoHermes();
    const reply = perguntaDoFundo(text) ? situacaoDoFundo() : trabalho ? porEmSegundoPlano(fundo ?? text, { tipo: "hermes" }) : fundo ? porEmSegundoPlano(fundo) : vigia ? criarVigia(vigia, text) : ehDesfazerArrumacao(text) ? desfazerArrumacao(substituirFatos) : comandoDeVigia(text);
    if (reply) {
      registrarTurnoUsuario(text);
      recordAssistantReply(reply);
      ganchos.onToken?.(reply);
      return { actions: [{ action: "chat" }], reply, atalho: true };
    }
  }

  // 25/11: os assuntos do briefing são dele.
  const assunto = pedidoDeAssunto(text);
  if (assunto) {
    const reply = aplicarPedidoDeAssunto(assunto);
    if (assunto.acao === "por") void buscarNovidades().catch(() => {});
    registrarTurnoUsuario(text);
    recordAssistantReply(reply);
    ganchos.onToken?.(reply);
    return { actions: [], reply, atalho: true };
  }

  // 25/11: "o que eu perdi?", "o que o João mandou?" — as notificações do celular, resumidas neste PC.
  // O conteúdo não entra no histórico nem vai ao Hermes: são mensagens de outras pessoas.
  const querNotif = pedeNotificacoes(text);
  if (querNotif) {
    const reply = await resumirNotificacoes(querNotif.quem);
    registrarTurnoUsuario(text);
    recordAssistantReply("(resumi as notificações do celular dele)");
    ganchos.onToken?.(reply);
    return { actions: [{ action: "chat" }], reply, atalho: true };
  }
  const querResponder = temNotificacoes() ? pedeResponder(text) : null;
  const conversa = querResponder ? conversaDe(querResponder.quem) : null;
  if (querResponder && conversa) {
    const reply = pedirConfirmacao(`Responder ${conversa.quem} no ${conversa.app}: “${querResponder.texto}”.`, () => responderConversa(conversa, querResponder.texto));
    registrarTurnoUsuario(text);
    recordAssistantReply(`(perguntei se podia responder ${conversa.quem})`);
    ganchos.onToken?.(reply);
    return { actions: [{ action: "chat" }], reply, atalho: true };
  }

  const shortcut = fastRoute(text);
  // 23/11: abrir e tocar no aparelho certo — o de onde veio o pedido, ou o que ele disser.
  if (!shortcut) {
    const d = await cuidarDoDestino(text).catch((e) => { console.warn("[destino]", e instanceof Error ? e.message : e); return null; });
    if (d && "fala" in d) {
      registrarTurnoUsuario(text);
      recordAssistantReply(d.fala);
      registrarForaDoHermes(text, d.fala);
      ganchos.onToken?.(d.fala);
      return { actions: [{ action: "chat" }], reply: d.fala, atalho: true };
    }
    if (d) text = d.seguir;
    // 23/11: "músicas parecidas com X" — a lista sai conferida na Deezer, com botões de tocar.
    if (!d && pedeParecidas(text)) {
      const m = await musicasParecidas(text).catch((e) => { console.warn("[musica]", e instanceof Error ? e.message : e); return null; });
      if (m) {
        registrarMusicas({ itens: m.itens, aprendi: m.aprendi });
        registrarTurnoUsuario(text);
        recordAssistantReply(m.fala);
        registrarForaDoHermes(text, m.fala);
        ganchos.onToken?.(m.fala);
        return { actions: [{ action: "chat" }], reply: m.fala, atalho: true };
      }
    }
  }
  if (shortcut) noteFastRouted(text, shortcut);

  let actions: BrainAction[] | null = shortcut;
  /** O que o agente já pesquisou para esta conversa (22/12). */
  let achadoDoAgente: string | undefined;
  let replyPronta: string | null = null;

  // Fase 21: com o cérebro "hermes", tudo que não é atalho vai para o Hermes (perfil `ely`), que
  // pensa, usa as ferramentas dele e as do ELYSIUM (MCP) e escreve a resposta com a persona da
  // Ely. Qualquer falha — fora do ar, demorou a começar, erro do modelo — cai no cérebro de
  // sempre logo abaixo, com o selo "reserva".
  let turnoRegistrado = false;
  // 05/11: modo sem censura — conversa e pesquisa respondidas pelo modelo local; as ações que
  // o roteador decidir seguem pelo fluxo de baixo (sem Hermes nem agente: já estão decididas).
  if (!shortcut && semCensuraLigado()) {
    registrarTurnoUsuario(text);
    turnoRegistrado = true;
    const sc = await responderSemCensura(text, ganchos.canal ?? "voz", ganchos.onToken);
    if (sc.reply !== null) {
      marcarCaminho("sem-censura");
      recordAssistantReply(sc.reply);
      trackUsage(text, { action: "chat" });
      return { actions: sc.acoes, reply: sc.reply, atalho: false, semCensura: true };
    }
    actions = sc.acoes;
  }
  // 12/11: a via rápida — conhecimento atemporal (sem internet, PC ou vida dele) vai direto à
  // composição de conversa em streaming: ~0,8 s em vez de 6–7 s pelo Hermes. Falhou → Hermes.
  if (!actions && getConfig().viaRapida !== false && getApiKey() && viaRapida(text)) {
    registrarTurnoUsuario(text);
    turnoRegistrado = true;
    // 27/11: a resposta rápida chega inteira (~1 s) antes de aparecer: se ela disser que não sabe
    // ou que não tem a informação atualizada, o pedido vai ao Hermes (que pesquisa) sem mostrar isso.
    const rapida = await composeChatReply(text, undefined, ganchos.canal ?? "voz").catch((e) => { console.warn("[via rápida] falhou; vai pelo Hermes:", e instanceof Error ? e.message : e); return null; });
    if (rapida && respostaSemSaber(rapida)) console.log("[via rápida] respondeu que não sabe; vai pelo Hermes");
    else if (rapida) {
      marcarCaminho("via-rapida");
      ganchos.onToken?.(rapida);
      registrarForaDoHermes(text, rapida);
      recordAssistantReply(rapida);
      trackUsage(text, { action: "chat" });
      return { actions: [{ action: "chat" }], reply: rapida, atalho: false };
    }
  }
  // Assunto recente do mundo: a pesquisa vem ANTES do cérebro, que podia responder de memória. Não achou
  // nada: segue o caminho de sempre (o Hermes tem a pesquisa dele).
  let achadoRecente: string | null = null;
  if (!actions && soQuerSaber(text)) {
    if (!turnoRegistrado) registrarTurnoUsuario(text);
    turnoRegistrado = true;
    if (recenteDoMundo(text, pedidoAnterior())) achadoRecente = await pesquisarAgora(perguntaParaPesquisa(text, pedidoAnterior()), await consultaDaConversa(text, conversaRecente(6)));
    if (achadoRecente) { marcarCaminho("pesquisa"); actions = [{ action: "chat" }]; }
  }
  if (!actions && getConfig().cerebro === "hermes" && !ganchos.deFundo) {
    if (!turnoRegistrado) registrarTurnoUsuario(text);
    turnoRegistrado = true;
    // Fase 23: o bloco "FONTES:" do Hermes não aparece no streaming; vira os chips de fonte.
    const filtro = criarFiltroDeFontes(ganchos.onToken);
    const h = await agirViaHermes(text, { canal: ganchos.canal, onToken: filtro.empurrar });
    if (h) {
      marcarCaminho("hermes");
      registrarModelo(`hermes/${estadoHermes().modelo ?? "?"}`);
      const { texto: semFontes, fontes } = separarFontes(h.reply);
      if (fontes.length) registrarFontes(fontes);
      const reply = semMarcas(semFontes);
      recordAssistantReply(reply);
      trackUsage(text, { action: "chat" });
      return { actions: [{ action: "chat" }], reply, atalho: false };
    }
    marcarReserva();
  }

  // O cérebro com ferramentas (bloco 78): olha o PC, age em etapas e escreve a resposta.
  // "CHAT" vira a composição de sempre (com streaming); falha do provedor cai no roteador
  // clássico logo abaixo — ele continua inteiro como rede de segurança.
  if (!actions && getConfig().cerebroFerramentas !== false) {
    if (!turnoRegistrado) registrarTurnoUsuario(text);
    marcarCaminho("agente");
    const r = await agir(text, {
      canal: ganchos.canal,
      onChamada: (nome, args) => { const eq = ferramentaComoAcao(nome, args); if (eq) ganchos.onActions?.([eq]); },
    });
    if (r?.modo === "ferramentas") {
      actions = r.acoes.length ? r.acoes : [{ action: "chat" }];
      // A marca do quiz no agente só sai da tela: o agente lê páginas e telas, e o quiz de
      // verdade passa pela conversa (fase 20, revisão).
      replyPronta = r.reply ? semMarcas(r.reply) : r.reply;
      // A resposta chega inteira; o dashboard e o celular esperam pedaços — um pedaço só.
      if (replyPronta) ganchos.onToken?.(replyPronta);
    } else if (r?.modo === "chat") {
      actions = [{ action: "chat" }];
      achadoDoAgente = r.pesquisa;
    } else {
      marcarCaminho("roteador");
      actions = await decideBrain(text, true);
    }
  }
  if (!actions) { if (!caminhoDoPedido() || caminhoDoPedido() === "agente") marcarCaminho("roteador"); actions = await decideBrain(text, turnoRegistrado); }
  // 14/12: o roteador antigo (a rede de segurança) não inventa efeito no PC que ele não pediu.
  if (caminhoDoPedido() === "roteador") actions = semEfeitoNaoPedido(actions, text);
  ganchos.onActions?.(actions);

  // 20/12: pergunta sobre algo recente que ia virar conversa de memória — pesquisa antes (as fontes
  // saem nos chips, pelo `registrarFontes` do `searchWeb`).
  let pesquisaAgora: string | undefined;
  if (achadoDoAgente) achadoRecente = LIMITE_DA_BUSCA.test(achadoDoAgente) ? null : achadoDoAgente;
  else if (!achadoRecente && replyPronta === null && actions.length === 1 && actions[0].action === "chat" && pedeAtualidade(text, pedidoAnterior())) {
    achadoRecente = await pesquisarAgora(perguntaParaPesquisa(text, pedidoAnterior()), await consultaDaConversa(text, conversaRecente(6)));
    if (!achadoRecente) pesquisaAgora = blocoDaPesquisa(null);
  }
  if (achadoRecente || achadoDoAgente) pesquisaAgora = blocoDaPesquisa(achadoRecente);

  const replies: string[] = [];
  if (replyPronta !== null) {
    replies.push(replyPronta);
    for (const action of actions) trackUsage(text, action);
  } else {
    for (const action of actions) {
      const fala = await resolveAction(action, text, ganchos.onToken, ganchos.canal, pesquisaAgora);
      replies.push(fala);
      trackUsage(text, action);
      const deuCerto = !falhou(fala) && !haConfirmacaoPendente();
      if (deuCerto && action.action !== "chat" && action.action !== "unknown") marcarFeito();
      // 31/10: a linha do tempo do Hoje (o agente e o Hermes registram em ferramentas.ts).
      // Com uma ação só, o pedido vai junto: é ele que uma rotina aprendida repete (padroes.ts).
      if (deuCerto && contaComoAtividade(action)) registrarAtividade(actionSummary(action), Date.now(), actions.length === 1 ? text : undefined);
    }
  }

  // Pesquisou e não disse de quando é: a data entra no fim.
  const quando = achadoRecente && pedeAtualidade(text, pedidoAnterior()) && !falhou(replies.join(" ")) ? deQuandoFalta(replies.join(" "), achadoRecente) : "";
  if (quando) { ganchos.onToken?.(quando); replies.push(quando.trim()); }

  const reply = replies.filter(Boolean).join(" ");
  // O histórico do cérebro guarda a RESPOSTA, não o resumo da ação: "e ele?" depois de
  // "quem foi Alan Turing" só funciona se o modelo souber o que ele mesmo disse. O atalho
  // já registrou o próprio turno em `noteFastRouted`.
  if (reply && !shortcut) recordAssistantReply(reply);
  // 27/11: a reserva respondeu (o Hermes caiu ou demorou): o próximo turno do Hermes fica sabendo.
  if (reply && !shortcut && getConfig().cerebro === "hermes" && (usouReserva() || caminhoDoPedido() === "pesquisa")) registrarForaDoHermes(text, reply);

  return { actions, reply, atalho: shortcut !== null };
}

const LIMITE_DA_BUSCA = /atingiu o limite de consultas/i;

/** 20/12: a pesquisa para a conversa sobre algo recente; null se ela falhou ou só disse que bateu o limite. */
async function pesquisarAgora(pergunta: string, consulta: string | null): Promise<string | null> {
  try {
    const m = consulta ? await materialParaConversa(`${pergunta}\n${consulta}`, consulta).catch(() => null) : null;
    if (m) { registrarFontes(m.fontes); return m.texto; }
    const r = await searchWeb(pergunta);
    return r && !LIMITE_DA_BUSCA.test(r) ? r : null;
  } catch (e) {
    console.warn("[atualidade] a pesquisa falhou:", e instanceof Error ? e.message : e);
    return null;
  }
}

/**
 * 14/12: "bota tudo na aba Hoje" caiu no roteador antigo, que gravou um .txt na Área de Trabalho e
 * abriu o Google no PC — nada disso foi pedido. Arquivo só com "arquivo/txt/documento/salva";
 * site só com "abre/entra/acessa/site/link". O resto vira conversa. Pura.
 */
export function semEfeitoNaoPedido(actions: BrainAction[], texto: string): BrainAction[] {
  const t = texto.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const pediuArquivo = /\b(arquivo|txt|documento|bloco de notas|notepad|salva (um|num|em)|escreve (um|num) (arquivo|texto))\b/.test(t);
  const pediuSite = /\b(abr\w*|entr[ae]|acess\w*|vai (no|na|pro|pra)|site|link|pagina|https?:|www\.)\b/.test(t);
  const filtradas = actions.filter((a) => !((a.action === "create_file" || a.action === "write_text") && !pediuArquivo) && !(a.action === "open_url" && !pediuSite));
  return filtradas.length ? filtradas : [{ action: "chat" }];
}

/** A ação equivalente a uma ferramenta, para o rótulo "Abrindo o Chrome…" enquanto ela roda. */
function ferramentaComoAcao(nome: string, args: Record<string, unknown>): BrainAction | null {
  return ferramenta(nome)?.acao?.(args) ?? null;
}

/** Só a resposta. É o contrato do `POST /api/command` (quem chama é sempre o celular). */
export async function processCommand(text: string, canal: Canal = "voz"): Promise<string> {
  return (await executarComando(text, { canal, doCelular: { abre: false } })).reply;
}

/** A resposta com os pedaços no caminho — o que o WebSocket do celular usa. */
export async function processCommandStream(text: string, onToken: (token: string) => void, canal: Canal = "voz", abre = false): Promise<ResultadoComando> {
  return executarComando(text, { onToken, canal, doCelular: { abre } });
}

/**
 * Executa uma ação e devolve o que falar.
 *
 * **Use isto, nunca `routeAction` direto**, em qualquer caminho que responda ao
 * usuário — voz, chat do dashboard, ou celular. Conversa é resolvida em duas etapas: o
 * roteador só identifica que o pedido é papo, e a resposta é escrita depois pelo modelo
 * bom, com um prompt curto. Quem chama `routeAction` sozinho recebe string vazia para
 * conversa, e o assistente fica mudo — foi exatamente o que aconteceu com o dashboard
 * quando as duas etapas foram criadas e só este arquivo foi atualizado.
 */
export async function resolveAction(
  action: BrainAction,
  userText: string,
  onToken?: (token: string) => void,
  canal: Canal = "voz",
  /** 20/12: o bloco da pesquisa de agora, para conversa sobre algo recente. */
  pesquisaAgora?: string,
): Promise<string> {
  // Segurança (23.2): o roteador clássico também não desliga nem reinicia o PC sem um "sim" —
  // o prompt dele inclui o histórico, que pode trazer o resumo de uma página.
  if (action.action === "power_control" && (action.operation === "shutdown" || action.operation === "restart")) {
    const atraso = Math.max(15, Math.round(action.delay_seconds ?? 30));
    return pedirConfirmacao(`Vou ${action.operation === "shutdown" ? "desligar" : "reiniciar"} o PC em ${atraso} segundos.`, () => routeAction({ ...action, delay_seconds: atraso }));
  }
  if (action.action !== "chat") return routeAction(action);

  const composed = await composeChatReply(userText, onToken, canal, undefined, pesquisaAgora);
  if (composed) return composed;

  // A composição falhou (rede, cota). Se o roteador tiver mandado algum texto, ele
  // serve melhor que um erro seco.
  return action.reply?.trim() || porqueNaoConversou();
}
