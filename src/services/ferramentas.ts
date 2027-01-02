import { pedidoAtual } from "./contextoComando";
import { comandoDeVigia, criarVigia } from "./vigias";
import { cancelReminder } from "./scheduler";
import { avisarEstadoAoVivo, estadoDaFerramenta } from "./estadoAoVivo";
import { listaDeRam, porApp } from "./nomeDoApp";
import { acharTarefa, concluirTarefa, criarTarefa, editarTarefa, listarTarefas } from "./tarefas";
import { criarLembreteComTarefa, reagendarTarefa } from "../actions/memoryActions";
import { adiarPara, interpretarTexto, type Adiamento } from "./planoDeLembrete";
import { acharHabito, avancarMeta, listarHabitos, listarMetas, marcarHabito, resumirHabito } from "./habitos";
import { montarPainelHoje } from "./hoje";
import { revisaoDaSemana } from "./revisaoSemana";
import { marcarTreinoFalado, metaFalada, registrarCorridaFalada, registrarPesoFalado, treinoDeHojeFalado } from "./corpoFalado";
import { editarFichaFalado, historicoFalado, iniciarFalado, registrarFalado, voltarFichaFalado } from "./academia";
import { pedidoDeCarga, pedidoDeExercicioFeito, pedidoDeSeries, type SerieFalada } from "./corpo";
import { app, clipboard } from "electron";
import * as path from "node:path";
import { escolherArquivo, procurarArquivos } from "./acharArquivo";
import { sendFileToMobile } from "../actions/sendToMobile";
import { limparFeitos, marcarItem, normalizarNomeLista } from "./listas";
import { calcular, formatarNumero } from "./calculadora";
import { falaDaNota, notaNecessaria } from "./notas";
import { montarPlano, type PedidoPlano } from "./planoEstudo";
import { aplicarDespejo, dataValida } from "./despejo";
import { comecarPomodoro, estadoPomodoro, falaDaFase, falaDoEstado, pararPomodoro, pularFase } from "./pomodoro";
import { cartoesDeHoje, criarCartao } from "./cartoes";

/** Os argumentos do modelo para o plano, conferidos (data e hora só no formato certo). */
function argsDoPlano(a: Record<string, unknown>): PedidoPlano {
  const dia = typeof a["dia"] === "string" && dataValida(a["dia"]) ? a["dia"] : undefined;
  const hora = typeof a["hora"] === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(a["hora"]) ? a["hora"] : undefined;
  const assuntos = Array.isArray(a["assuntos"]) ? (a["assuntos"] as unknown[]).filter((x): x is string => typeof x === "string").map(x => x.trim().slice(0, 60)).filter(Boolean).slice(0, 14) : [];
  return { materia: String(a["materia"] ?? "").trim().slice(0, 60), assuntos, ...(dia ? { dia } : {}), ...(hora ? { hora } : {}) };
}
import { horaEm } from "./horaMundo";
import { rodarComando } from "./comandosIa";
import { resumirLink } from "./leitorDeLink";
import type { DefinicaoDeFerramenta } from "./llm";
import { actionSummary, type BrainAction } from "./brain";
import { contaComoAtividade, registrarAtividade } from "./atividade";
import { routeAction } from "../actions/router";
import { getRunningApps, getTopProcesses, getDashboardTelemetry, maioresEmRam } from "../actions/systemInfo";
import { climaFalado } from "./clima";
import { listPending } from "./scheduler";
import { listFacts, removeFactById } from "./memoryStore";
import { getAllPresets } from "./presetsStore";
import { alternarRotina, apagarRotina, executarRotina, listarRotinas, proximoDisparo, salvarRotina } from "./rotinas";
import { getNowPlaying } from "./spotify";
import { formatarBytes, lerArmazenamento } from "../actions/armazenamento";
import { estadoAtualizacao } from "./atualizacao";
import { comecarFoco, focoFalado, pararFoco } from "./foco";
import { resumoDoDia } from "./resumoDoDia";
import { agendaFalada } from "./agenda";
import { atualizarClassroom, materialDoClassroom } from "./classroom";
import { MATERIAS, TEMAS } from "./edital";
import { fraseDoEstudo, questoesEmTexto } from "./estudo";
import { entrarNoNsa, fraseDoNsa, lerNsa } from "./nsa";
import { escolherEpisodios, linhaDoEpisodio, listarEpisodios } from "./episodios";
import { adiarTarefaPor, avancarMetaPorNome, concluirTarefaCompleta, falaDaConclusao, falaDaMeta, falaDoHabito, marcarHabitoPorNome } from "./operacoes";
import { controlarJanela, listarJanelas } from "../actions/janelas";
import { aplicarLayout, organizarJanelas, salvarLayout } from "../actions/organizarJanelas";
import type { ModoOrganizar } from "./layoutJanelas";
import { atualizacoesDisponiveis, atualizarTudoEmSegundoPlano, buscarApp, detalhesDoPacote, escolherPacote, falaDaBusca, idValido, instalarEmSegundoPlano } from "../actions/instalarApp";
import { janelaDaFrente } from "./isso";
import { deriveProcessNames } from "../actions/closeApp";
import { buscarNasConversas } from "./buscaConversas";
import { listSessions } from "./chatSessionsStore";
import { semAcento } from "./texto";
import { ElysiumError } from "./errors";
import { falhou } from "./promessa";

/**
 * As ferramentas do cérebro (bloco 78).
 *
 * Não é a superfície RPC inteira: é o que faz sentido pedir em português. `input.*`
 * (mouse e teclado) fica FORA de propósito — nada de modelo mexendo no mouse —, e o que
 * é do celular (mailbox.sessions, chat.*, pairing, push) não tem por que o modelo ver.
 *
 * Cada ferramenta de AÇÃO delega ao mesmo executor que a voz sempre usou (`routeAction`
 * com uma `BrainAction`): abrir programa, tocar música, energia, lembrete — nada de
 * caminho novo, nada de permissão nova. As de LEITURA são o que faltava: o modelo passa a
 * poder OLHAR o PC antes de agir ("fecha o que estiver aberto que não seja o VS Code").
 *
 * A descrição é o contrato com o modelo: curta, em português, dizendo QUANDO usar. Um
 * modelo de 8B lê a descrição, não o nome.
 */

export interface Ferramenta extends DefinicaoDeFerramenta {
  /** Executa e devolve o texto que o modelo vai ler como resultado. */
  executar: (args: Record<string, unknown>) => Promise<string>;
  /** A ação equivalente, para o rótulo "Abrindo o Chrome…" do dashboard e o histórico. */
  acao?: (args: Record<string, unknown>) => BrainAction | null;
  /**
   * Fase 19 (bloco 192): ação sem volta pergunta antes. Devolve a frase do que vai acontecer
   * e a execução já amarrada ao alvo achado agora; `null` = não há o que confirmar (alvo não
   * achado — aí o `executar` normal responde "não achei").
   */
  confirmar?: (args: Record<string, unknown>) => Promise<{ descricao: string; executar: () => Promise<string> } | null>;
}

const str = (a: Record<string, unknown>, k: string, padrao = ""): string => (typeof a[k] === "string" ? (a[k] as string).trim() : padrao);
const num = (a: Record<string, unknown>, k: string): number | undefined => (typeof a[k] === "number" && Number.isFinite(a[k] as number) ? (a[k] as number) : undefined);
/** Fase 23.2: desligar/reiniciar pelo modelo sempre deixam pelo menos 15 s para cancelar. */
export const atrasoSeguro = (a: Record<string, unknown>): number => Math.max(15, Math.min(24 * 3600, Math.round(num(a, "atraso_segundos") ?? 30)));
/** Lista de strings de um argumento — aceita também uma string com vírgulas (o 7B às vezes manda assim). */
const arr = (a: Record<string, unknown>, k: string): string[] => {
  const v = a[k];
  if (Array.isArray(v)) return v.filter((x): x is string => typeof x === "string" && x.trim().length > 0).map(x => x.trim());
  return typeof v === "string" ? v.split(/\s*,\s*|\s+e\s+/).map(x => x.trim()).filter(Boolean) : [];
};
const obj = (props: Record<string, unknown>, required: string[] = []) => ({ type: "object", properties: props, required });
const s = (description: string, extra: Record<string, unknown> = {}) => ({ type: "string", description, ...extra });

/** 25/11: abriu mesmo? Espera a janela até 6 s antes de dizer que deu certo. */
async function conferirAbriu(nome: string, fala: string): Promise<string> {
  if (!/^abr/i.test(fala)) return fala;
  for (let i = 0; i < 4; i++) {
    await new Promise(r => setTimeout(r, i ? 1600 : 1000));
    try {
      if (janelaCombina(nome, await getRunningApps())) return fala;
    } catch { return fala; }
  }
  return `${fala} (ainda não vi a janela aparecer; pode estar carregando)`;
}

/** Alguma janela aberta é este programa? Pelo nome do processo ou pelo título. Pura. */
export function janelaCombina(nome: string, apps: { name?: string; title?: string }[]): boolean {
  const palavras = semAcento(nome).replace(/[^a-z0-9 ]/g, " ").split(/\s+/).filter(p => p.length >= 3);
  const alvo = semAcento(nome).replace(/[^a-z0-9]/g, "");
  return apps.some(a => {
    const t = semAcento(`${a.name ?? ""} ${a.title ?? ""}`);
    return t.replace(/[^a-z0-9]/g, "").includes(alvo) || palavras.some(p => t.includes(p));
  });
}

/** A ferramenta terminou calada: não dá para dizer que deu certo. */
const SEM_CONFIRMACAO = "Não recebi a confirmação de que deu certo; vale conferir.";

/** Executa uma BrainAction pelo executor de sempre e devolve a fala dele. */
async function acao(a: BrainAction): Promise<string> {
  const r = await routeAction(a);
  // 31/10: a linha do tempo "O que a Ely fez hoje" (tudo passa por aqui).
  if (contaComoAtividade(a) && r && !falhou(r)) registrarAtividade(actionSummary(a));
  return r || SEM_CONFIRMACAO;
}

export const FERRAMENTAS: Ferramenta[] = [
  // ── leitura ──
  {
    // Bloco 193: "o que é isso aqui?", "em que programa eu estou?".
    name: "janela_em_foco",
    description: "A janela que o usuário está olhando agora (a da frente): título e programa. Use para 'isso aqui', 'essa janela', 'o que estou fazendo'.",
    parameters: obj({}),
    executar: async () => {
      const j = janelaDaFrente(await listarJanelas());
      return j ? `Na frente agora: "${j.titulo}" (${j.processo}).` : "Não achei nenhuma janela na frente.";
    },
  },
  {
    name: "programas_abertos",
    description: "Lista os programas com janela aberta agora no PC. Use antes de fechar, focar ou decidir algo que dependa do que está aberto.",
    parameters: obj({}),
    executar: async () => {
      const apps = await getRunningApps();
      // Nome do processo + título da janela: apps da loja (calculadora, fotos, configurações)
      // aparecem como "ApplicationFrameHost", e só o título diz o que são.
      const vistos = new Map<string, string>();
      for (const a of apps) {
        const nome = a.name.replace(/#\d+$/, "");
        const titulo = (a.title ?? "").trim().replace(/\s+/g, " ").slice(0, 60);
        if (!vistos.has(nome) || (!vistos.get(nome) && titulo)) vistos.set(nome, titulo);
      }
      const lista = [...vistos.entries()].map(([n, t]) => (t && t.toLowerCase() !== n.toLowerCase() ? `${n} (${t})` : n));
      return lista.length ? `Abertos: ${lista.join("; ")}.` : "Nenhum programa com janela aberta.";
    },
  },
  {
    name: "estado_do_pc",
    description: "CPU, memória RAM em uso, espaço livre nos discos, temperatura, bateria e há quanto tempo o PC está ligado. Use para 'como está o PC', 'quanto de RAM', 'quanto espaço livre tem no disco', 'está pesado?'.",
    parameters: obj({}),
    executar: async () => {
      const t = await getDashboardTelemetry(20_000);
      const disco = t.disks.find(d => /^c/i.test(d.name)) ?? t.disks[0];
      const top = t.processes.slice(0, 3).map(p => `${p.name.replace(/#\d+$/, "")} ${Math.min(100, Math.round(p.cpu))}%`).join(", ");
      const h = Math.floor(t.uptime_sec / 3600), m = Math.floor((t.uptime_sec % 3600) / 60);
      return [
        `CPU ${Math.round(t.cpu_pct)}%`,
        `RAM ${Math.round(t.ram_pct)}% (${t.ram_used_gb} de ${t.ram_total_gb} GB)`,
        disco ? `disco ${disco.name} com ${disco.freeGB} GB livres de ${disco.totalGB}` : "",
        typeof t.cpu_temp === "number" ? `${t.cpu_temp}°C` : "",
        typeof t.battery_pct === "number" ? `bateria ${t.battery_pct}%` : "",
        t.uptime_sec ? `ligado há ${h} h ${m} min` : "",
        top ? `maiores consumos: ${top}` : "",
      ].filter(Boolean).join("; ") + ".";
    },
  },
  {
    name: "espaco_em_disco",
    description: "O que está OCUPANDO o disco: Downloads, temporários, Lixeira e os maiores arquivos de Downloads (demora: varre pastas). Use só para 'o que está enchendo o disco', 'onde libero espaço'. Para quanto há livre, use estado_do_pc.",
    parameters: obj({}),
    executar: async () => {
      const a = await lerArmazenamento();
      const d = a.discos.find(x => /^c/i.test(x.name)) ?? a.discos[0];
      const grandes = a.grandes.slice(0, 3).map(g => `${g.nome.split(/[\\/]/).pop()} (${formatarBytes(g.bytes)})`).join(", ");
      return [
        d ? `Disco ${d.name}: ${d.freeGB} GB livres de ${d.totalGB} (${d.usedPct}% usado)` : "",
        `Downloads ${formatarBytes(a.downloads)}, temporários ${formatarBytes(a.temp)}, Lixeira ${formatarBytes(a.lixeira)}`,
        grandes ? `maiores em Downloads: ${grandes}` : "",
        "limpar é pela aba PC → Armazenamento",
      ].filter(Boolean).join("; ") + ".";
    },
  },
  {
    name: "agenda",
    description: "Os compromissos da agenda do Google do usuário: hoje, amanhã ou nos próximos 7 dias. Use para 'o que tenho amanhã', 'tenho reunião hoje?', 'minha agenda da semana'.",
    parameters: obj({ quando: s("hoje, amanha ou semana", { enum: ["hoje", "amanha", "semana"] }) }, ["quando"]),
    executar: async (a) => agendaFalada((["hoje", "amanha", "semana"].includes(str(a, "quando")) ? str(a, "quando") : "hoje") as "hoje" | "amanha" | "semana"),
  },
  {
    name: "resumo_do_dia",
    description: "O resumo do dia, para ele se situar: clima, lembretes e rotinas de hoje, recados novos do celular e o que precisa de atenção no PC. Use para 'bom dia', 'resumo do dia', 'como está meu dia'.",
    parameters: obj({}),
    executar: () => resumoDoDia(),
  },
  {
    name: "versao_do_elysium",
    description: "A versão do ELYSIUM instalada e se há versão nova baixada. Use para 'tem atualização', 'qual a versão'.",
    parameters: obj({}),
    executar: async () => {
      const e = estadoAtualizacao();
      const pc = e.desktop?.pronto ? `a ${e.desktop.versao} já está baixada e instala em Ajustes → Sobre` : e.desktop ? `a ${e.desktop.versao} está baixando` : "é a mais nova publicada";
      return `O ELYSIUM do PC está na versão ${e.atual}; ${pc}.${e.celular ? ` O APK mais novo do celular é o ${e.celular.versao}.` : ""}`;
    },
  },
  {
    name: "processos_pesados",
    description: "Os processos que mais consomem CPU e memória agora, com PID. Use para 'o que está pesando', 'quem está usando a CPU'.",
    parameters: obj({}),
    executar: async () => {
      // 07/12: pelo programa de verdade ("Google Chrome", "Antivírus do Windows"), com as partes
      // de cada um somadas — não "chrome#14" nem "MsMpEng".
      const [cpu, ram] = await Promise.all([getTopProcesses(), maioresEmRam()]);
      if (!cpu.length && !ram.length) return "Sem leitura de processos.";
      const porCpu = porApp(cpu, "cpu").filter(a => a.cpu >= 3).slice(0, 3).map(a => `${a.app} (${Math.min(100, Math.round(a.cpu))}%)`);
      const porRam = listaDeRam(porApp(ram, "ram"), 3);
      return [porRam ? `Na memória, o que mais usa: ${porRam}.` : "", porCpu.length ? `No processador: ${porCpu.join(", ")}.` : "O processador está tranquilo."].filter(Boolean).join(" ");
    },
  },
  {
    name: "clima",
    description: "O tempo agora e a previsão de hoje e amanhã na cidade do usuário. Use para qualquer pergunta sobre clima, chuva, temperatura lá fora, se leva casaco.",
    parameters: obj({}),
    executar: () => climaFalado(),
    acao: () => ({ action: "weather" }),
  },
  {
    name: "lembretes",
    description: "Só os lembretes e alarmes agendados. Use para 'meus lembretes', 'que alarmes estão marcados', e antes de cancelar um. As coisas a fazer são ver_tarefas; a agenda do Google é agenda.",
    parameters: obj({}),
    executar: async () => {
      const l = listPending();
      if (!l.length) return "Nenhum lembrete agendado.";
      return l.map(r => `"${r.text}" em ${new Date(r.dueAt).toLocaleString("pt-BR", { weekday: "short", hour: "2-digit", minute: "2-digit", day: "2-digit", month: "2-digit" })}${r.kind === "weekly" ? " (semanal)" : ""}`).join("; ") + ".";
    },
    acao: () => ({ action: "list_reminders" }),
  },
  {
    name: "memoria",
    description: "Os FATOS que o ELYSIUM guardou sobre o usuário (ditos com 'lembre que…'): nome, gostos, onde mora. Use quando a pergunta depender de algo pessoal, ou para 'o que você sabe de mim'. NÃO é a memória RAM do PC (estado_do_pc) nem o que foi dito em outra conversa (lembrar_conversa).",
    parameters: obj({}),
    executar: async () => {
      const f = listFacts();
      return f.length ? f.map(x => x.text).join("; ") + "." : "Nada guardado ainda.";
    },
    acao: () => ({ action: "list_memory" }),
  },
  {
    // Bloco 190: "do que a gente falou sobre a prova?", "o que eu tinha dito do SSD?".
    name: "lembrar_conversa",
    description: "Procura nas conversas ANTERIORES com o usuário (dias ou semanas atrás) o que foi dito sobre um assunto. Use quando ele perguntar 'do que a gente falou', 'o que eu te disse sobre', 'lembra quando'.",
    parameters: obj({ assunto: s("O assunto, em poucas palavras") }, ["assunto"]),
    executar: async (a) => {
      const assunto = str(a, "assunto");
      const agora = Date.now();
      const eps = escolherEpisodios(listarEpisodios(), assunto, agora, 3, 1).map(e => linhaDoEpisodio(e, agora));
      const sessoes = listSessions().map(x => ({ id: x.id, title: x.title, updatedAt: x.updatedAt, messages: x.messages }));
      const achados = buscarNasConversas(sessoes, assunto, 3).map(c => `- no chat "${c.titulo}" (${c.deQuem === "eu" ? "ele disse" : "você disse"}): ${c.trecho}`);
      const tudo = [...eps, ...achados];
      return tudo.length ? `Conversas anteriores sobre "${assunto}":\n${tudo.join("\n")}` : `Não achei conversa anterior sobre "${assunto}".`;
    },
  },
  {
    name: "rotinas",
    description: "Mostra as rotinas automáticas (o que o ELYSIUM faz sozinho em certas horas) e quando é a próxima. Use para 'quais são minhas rotinas'.",
    parameters: obj({}),
    executar: async () => {
      const r = listarRotinas();
      if (!r.length) return "Nenhuma rotina criada.";
      return r.map(x => { const p = proximoDisparo(x); return `"${x.nome}" às ${x.hora}${x.ativa ? (p ? `, próxima ${new Date(p).toLocaleString("pt-BR", { weekday: "short", hour: "2-digit", minute: "2-digit" })}` : "") : " (pausada)"}`; }).join("; ") + ".";
    },
  },
  {
    name: "presets",
    description: "Os presets (modos de um clique) que existem, sem rodar nenhum. Use para 'que presets eu tenho'.",
    parameters: obj({}),
    executar: async () => {
      const p = Object.entries(getAllPresets());
      return p.length ? p.map(([n, x]) => `${n}: ${x.description}`).join("; ") + "." : "Nenhum preset.";
    },
    acao: () => ({ action: "list_presets" }),
  },
  {
    name: "tocando_agora",
    description: "O que está tocando no Spotify agora (faixa, artista, se está pausado).",
    parameters: obj({}),
    executar: async () => {
      const n = await getNowPlaying().catch(() => null);
      if (!n?.track) return "Nada tocando no Spotify.";
      return `${n.isPlaying ? "Tocando" : "Pausado"}: ${n.track} — ${n.artist}${n.album ? ` (${n.album})` : ""}.`;
    },
  },
  {
    name: "area_de_transferencia",
    description: "O texto copiado agora (Ctrl+C) no PC. Use quando o pedido falar em 'o que copiei', 'o clipboard', 'traduz isso'.",
    parameters: obj({}),
    executar: async () => {
      const t = clipboard.readText().trim();
      return t ? `Copiado: ${t.slice(0, 1500)}` : "A área de transferência está vazia ou não é texto.";
    },
  },

  // ── ações (os mesmos executores da voz) ──
  {
    name: "abrir_programa",
    description: "Abre um programa pelo nome (chrome, spotify, vs code, calculadora, bloco de notas…).",
    parameters: obj({ nome: s("Nome do programa como o usuário falou") }, ["nome"]),
    executar: async a => conferirAbriu(str(a, "nome"), await acao({ action: "open_app", app_name: str(a, "nome") })),
    acao: a => ({ action: "open_app", app_name: str(a, "nome") }),
  },
  {
    name: "fechar_programa",
    description: "Fecha um programa aberto pelo nome. Confira em programas_abertos antes se houver dúvida.",
    parameters: obj({ nome: s("Nome do programa") }, ["nome"]),
    executar: a => acao({ action: "close_app", app_name: str(a, "nome") }),
    acao: a => ({ action: "close_app", app_name: str(a, "nome") }),
  },
  {
    // Bloco 192: o caso que a bancada sempre errava — o 7B inventava a lista de programas. A
    // lista agora vem de quem está aberto DE VERDADE, é lida em voz alta e só fecha com "sim".
    // Fecha a JANELA (como o X), não mata o processo: quem tiver algo sem salvar pergunta.
    name: "fechar_tudo_menos",
    description: "Fecha TODOS os programas abertos, menos os que o usuário quer manter ('fecha tudo menos o VS Code', 'fecha tudo exceto o Spotify'). Pergunta antes, dizendo o que vai fechar.",
    parameters: obj({ manter: { type: "array", items: s("Programa que fica aberto"), description: "Os programas que NÃO devem ser fechados" } }, ["manter"]),
    // Só chega aqui sem confirmação quando não há nada para fechar (o `confirmar` devolveu null).
    executar: async (a) => (programasParaFechar(await listarJanelas(), arr(a, "manter")).length
      ? "Isso precisa de confirmação: peça de novo."
      : "Não tem nada aberto além do que você quer manter."),
    confirmar: async (a) => {
      const fechar = programasParaFechar(await listarJanelas(), arr(a, "manter"));
      if (!fechar.length) return null;
      return {
        descricao: `Vou fechar ${fechar.length === 1 ? fechar[0].rotulo : `${fechar.slice(0, -1).map(f => f.rotulo).join(", ")} e ${fechar[fechar.length - 1].rotulo}`}.`,
        executar: async () => {
          // WM_CLOSE em cada janela (o X): quem tiver algo sem salvar pergunta, nada é morto.
          const r = await Promise.all(fechar.flatMap(f => f.hwnds.map(h => controlarJanela(h, "fechar").then(() => true, () => false))));
          const falhas = r.filter(ok => !ok).length;
          return falhas ? `Pedi para fechar; ${falhas} janela(s) não responderam — podem estar pedindo para salvar.` : "Pronto, pedi para fechar tudo menos o que você quer. Quem tiver algo sem salvar vai perguntar.";
        },
      };
    },
  },
  {
    name: "janela",
    description: "Maximiza, minimiza, traz para a frente ou fecha UMA janela de um programa aberto ('minimiza o Chrome', 'traz o Word pra frente'). Para encerrar o programa inteiro, use fechar_programa; para arrumar lado a lado, organizar_janelas.",
    parameters: obj({ programa: s("Nome do programa"), operacao: s("O que fazer", { enum: ["maximize", "minimize", "focus", "close"] }) }, ["programa", "operacao"]),
    executar: a => acao({ action: "window_management", target_app: str(a, "programa"), operation: str(a, "operacao") as never }),
    acao: a => ({ action: "window_management", target_app: str(a, "programa"), operation: str(a, "operacao") as never }),
  },
  {
    // Fase 21 (bloco 216): posição das janelas e layouts salvos.
    name: "organizar_janelas",
    description: "Organiza as janelas na tela: lado_a_lado, quadrantes, cascata, um programa na esquerda/direita/cima/baixo/centro/maximizar, ou outro_monitor; e salva/aplica um layout com nome ('salva o layout estudo', 'layout estudo').",
    parameters: obj({
      modo: s("O que fazer", { enum: ["lado_a_lado", "quadrantes", "cascata", "esquerda", "direita", "cima", "baixo", "centro", "maximizar", "outro_monitor", "salvar_layout", "aplicar_layout"] }),
      programa: s("Programa (para esquerda/direita/outro_monitor…); vazio = a janela em foco"),
      layout: s("Nome do layout (para salvar_layout/aplicar_layout)"),
    }, ["modo"]),
    executar: async (a) => {
      const modo = str(a, "modo");
      if (modo === "salvar_layout") return salvarLayout(str(a, "layout") || "padrão");
      if (modo === "aplicar_layout") return aplicarLayout(str(a, "layout") || "padrão");
      return organizarJanelas(modo as ModoOrganizar, str(a, "programa") || undefined);
    },
  },
  {
    name: "buscar_app",
    description: "Procura um programa para baixar no winget e na Microsoft Store e diz os achados (nome, Id, versão). Não instala.",
    parameters: obj({ nome: s("O programa, como ele falou") }, ["nome"]),
    executar: async (a) => falaDaBusca(str(a, "nome"), await buscarApp(str(a, "nome"))),
  },
  {
    // Instalar sempre pergunta: a Ely diz nome, editora e versão, e só instala com "sim".
    name: "instalar_app",
    description: "Baixa e instala um programa pelo winget/Microsoft Store. Pergunta antes, dizendo nome, editora e versão. Use o Id exato que o buscar_app achou, ou o nome.",
    parameters: obj({ pacote: s("Id exato do winget (ex.: VideoLAN.VLC) ou o nome do programa") }, ["pacote"]),
    executar: async (a) => {
      const achados = await buscarApp(str(a, "pacote")).catch(() => []);
      return achados.length ? falaDaBusca(str(a, "pacote"), achados) : `Não achei "${str(a, "pacote")}" para instalar.`;
    },
    confirmar: async (a) => {
      const pedido = str(a, "pacote").trim();
      let id = idValido(pedido) && /\./.test(pedido) ? pedido : "";
      if (!id) {
        const escolhido = escolherPacote(pedido, await buscarApp(pedido).catch(() => []));
        if (!escolhido) return null; // ambíguo ou nada: o `executar` lista as opções
        id = escolhido.id;
      }
      const d = await detalhesDoPacote(id);
      if (!d) return null;
      return {
        descricao: `Vou instalar ${d.nome}${d.editora ? `, da ${d.editora}` : ""}${d.versao ? `, versão ${d.versao}` : ""}, pelo ${d.fonte === "msstore" ? "Microsoft Store" : "winget"}, aceitando os termos dele.`,
        executar: async () => instalarEmSegundoPlano(d),
      };
    },
  },
  {
    name: "atualizar_apps",
    description: "Vê quais programas instalados têm versão nova (winget) e, com o sim dele, atualiza todos.",
    parameters: obj({}, []),
    executar: async () => "Nenhum programa com atualização pelo winget.",
    confirmar: async () => {
      const lista = await atualizacoesDisponiveis().catch(() => []);
      if (!lista.length) return null;
      const nomes = lista.slice(0, 6).map(l => l.nome).join(", ");
      return {
        descricao: `Tem ${lista.length} ${lista.length === 1 ? "atualização" : "atualizações"}: ${nomes}${lista.length > 6 ? " e outros" : ""}. Vou atualizar tudo em segundo plano.`,
        executar: async () => atualizarTudoEmSegundoPlano(lista.length),
      };
    },
  },
  {
    name: "abrir_site",
    description: "Abre um site ou uma busca no navegador, na tela dele ('abre o YouTube'). Aceita URL ou termo de busca (Google). Busca dentro do YouTube: https://www.youtube.com/results?search_query=… . Serve também para 'abre o Chrome no site X'.",
    parameters: obj({ url_ou_busca: s("URL completa ou o que buscar") }, ["url_ou_busca"]),
    executar: a => acao({ action: "open_url", url_or_query: str(a, "url_ou_busca") }),
    acao: a => ({ action: "open_url", url_or_query: str(a, "url_ou_busca") }),
  },
  {
    name: "tocar_musica",
    description: "Toca uma música, artista, álbum ou playlist no Spotify, no PC ou no celular. Para um clima ('algo pra concentrar'), passe uma busca de playlist, como 'playlist foco instrumental'.",
    parameters: obj({
      busca: s("Título e artista exatos. 'Ela', 'essa', 'a segunda': troque pelo nome verdadeiro, tirado da conversa"),
      aparelho: s("Onde tocar: 'celular' se ele falou do celular; 'pc' se falou do PC; omita se não disse", { enum: ["pc", "celular"] }),
    }, ["busca"]),
    // 27/11: era só o PC ("abre no meu celular" tocava no PC). Agora passa pelo aparelho certo.
    executar: async (a) => {
      const { tocarMusica } = await import("./tocar");
      const { aparelhoDoPedido, pedidoAtual } = await import("./contextoComando");
      const ap = str(a, "aparelho");
      return tocarMusica(str(a, "busca"), null, ap === "celular" || ap === "pc" ? ap : aparelhoDoPedido(), undefined, pedidoAtual());
    },
    acao: a => ({ action: "play_music", query: str(a, "busca") }),
  },
  {
    // 27/11: "gera uma playlist pra eu me concentrar e coloca no Spotify do celular".
    name: "gerar_playlist",
    description: "Monta uma playlist NOVA no Spotify dele pelo clima ou estilo do pedido (estudar, treinar, relaxar, parecidas com X) e já toca, no PC ou no celular.",
    parameters: obj({
      pedido: s("O que ele quer ouvir, com o clima e o porquê: 'instrumental leve para copiar matemática com foco'"),
      nome: s("Nome curto da playlist (opcional)"),
      aparelho: s("Onde tocar: 'celular' se ele falou do celular; 'pc' se falou do PC; omita se não disse", { enum: ["pc", "celular"] }),
    }, ["pedido"]),
    executar: async (a) => {
      const { gerarPlaylist } = await import("./tocar");
      const { aparelhoDoPedido } = await import("./contextoComando");
      const ap = str(a, "aparelho");
      return gerarPlaylist(str(a, "pedido"), str(a, "nome"), ap === "celular" || ap === "pc" ? ap : aparelhoDoPedido());
    },
    acao: a => ({ action: "play_music", query: str(a, "pedido") }),
  },
  {
    name: "midia",
    description: "Controla o que JÁ está tocando: pausar, continuar, próxima, anterior. Para pôr uma música, use tocar_musica.",
    parameters: obj({ operacao: s("Operação", { enum: ["play", "pause", "skip", "previous"] }) }, ["operacao"]),
    executar: a => acao({ action: "media_control", operation: str(a, "operacao") as never }),
    acao: a => ({ action: "media_control", operation: str(a, "operacao") as never }),
  },
  {
    name: "volume",
    description: "Ajusta o volume do PC: um número de 0 a 100, ou up/down/mute/unmute.",
    parameters: obj({ nivel: s("0-100, ou up, down, mute, unmute") }, ["nivel"]),
    executar: a => acao({ action: "volume_control", level: nivelVolume(a) }),
    acao: a => ({ action: "volume_control", level: nivelVolume(a) }),
  },
  {
    name: "energia",
    description: "Bloqueia a tela, suspende, reinicia ou desliga o PC, ou cancela um desligamento agendado. Desligar e reiniciar dão 30 s para cancelar.",
    parameters: obj({ operacao: s("Operação", { enum: ["lock", "sleep", "restart", "shutdown", "cancel"] }), atraso_segundos: { type: "integer", description: "Só para shutdown/restart: daqui a quantos segundos" } }, ["operacao"]),
    executar: a => acao({ action: "power_control", operation: str(a, "operacao") as never, delay_seconds: atrasoSeguro(a) }),
    acao: a => ({ action: "power_control", operation: str(a, "operacao") as never, delay_seconds: atrasoSeguro(a) }),
    // Fase 23.2 (auditoria): desligar/reiniciar SEMPRE perguntam — fora do modelo. Um texto
    // lido (página, convite da agenda) não desliga o PC sozinho.
    confirmar: async (a) => {
      const op = str(a, "operacao");
      if (op !== "shutdown" && op !== "restart") return null;
      return {
        descricao: `Vou ${op === "shutdown" ? "desligar" : "reiniciar"} o PC em ${atrasoSeguro(a)} segundos.`,
        executar: () => acao({ action: "power_control", operation: op as never, delay_seconds: atrasoSeguro(a) }),
      };
    },
  },
  {
    name: "modo_foco",
    // "Para o modo foco" é PARAR (o verbo), não "para" preposição — o 7B religava o foco.
    description: "Liga ou desliga o modo foco: por N minutos, abrir Discord, Steam, WhatsApp e afins vira aviso. comecar: 'modo foco', 'preciso me concentrar por 1 hora', 'foco por 30 minutos'. Com pausas ou ciclos é pomodoro. parar: 'para o foco', 'para o modo foco', 'desliga o foco', 'encerra o foco', 'chega de foco'. status: 'quanto falta do foco'.",
    parameters: obj({
      acao: s("comecar, parar ou status. Frase que começa com 'para o foco' ou 'desliga o foco' é parar", { enum: ["comecar", "parar", "status"] }),
      minutos: { type: "integer", description: "Duração ao começar; padrão 25" },
    }, ["acao"]),
    executar: async a => {
      const op = str(a, "acao");
      if (op === "parar") { pararFoco(); return "Modo foco desligado."; }
      if (op === "status") return focoFalado();
      const f = await comecarFoco({ minutos: num(a, "minutos") ?? 25 });
      return `Modo foco por ${f.minutos} minutos. Aviso se abrirem ${f.apps.slice(0, 3).join(", ")}${f.apps.length > 3 ? " e outros" : ""}.`;
    },
  },
  // Listas compartilhadas com o celular (bloco 135).
  {
    name: "adicionar_na_lista",
    description: "Põe um ou mais itens numa lista simples (compras, tarefas ou outra que ele nomear). Use para 'põe leite e ovo na lista do mercado', 'anota comprar presente nas tarefas'. Sem nome de lista, é Compras. Para a aba Hoje ou um plano com partes, use criar_plano.",
    parameters: obj({ itens: { type: "array", items: { type: "string" }, description: "Cada item separado" }, lista: s("Nome da lista: compras, tarefas, ou outro") }, ["itens"]),
    executar: a => acao({ action: "list_add", items: arr(a, "itens"), list: normalizarNomeLista(str(a, "lista")) }),
    acao: a => ({ action: "list_add", items: arr(a, "itens"), list: normalizarNomeLista(str(a, "lista")) }),
  },
  {
    name: "ver_lista",
    description: "Lê uma lista (o que falta comprar, as tarefas). Sem nome, as listas mais recentes.",
    parameters: obj({ lista: s("Nome da lista, opcional") }),
    executar: a => acao({ action: "list_show", list: str(a, "lista") || undefined }),
  },
  // ── tarefas (fase 17): os lembretes como lista de afazeres ──
  {
    name: "ver_tarefas",
    description: "Lê a lista de tarefas dele (o que falta fazer e o que já foi feito hoje, com ressalvas). Use para 'minhas tarefas', 'o que tenho pra fazer'.",
    parameters: obj({}),
    executar: async () => {
      const ts = listarTarefas();
      if (!ts.length) return "A lista de tarefas está vazia.";
      const quando = (ms?: number) => ms ? new Date(ms).toLocaleString("pt-BR", { weekday: "short", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }) : "sem data";
      return ts.map(t => t.feita ? `[feita] ${t.texto}${t.ressalva ? ` (ressalva: ${t.ressalva})` : ""}` : `[pendente] ${t.texto} — ${quando(t.prazo)}`).join("; ");
    },
  },
  {
    name: "concluir_tarefa",
    description: "Marca uma tarefa/lembrete como feito, com uma ressalva opcional ('terminei o relatório, mas faltou o gráfico'). Cancela os avisos que ainda não tocaram.",
    parameters: obj({ tarefa: s("Trecho do texto da tarefa"), ressalva: s("O que ficou de fora ou observação, se o usuário disse") }, ["tarefa"]),
    executar: async a => {
      const t = acharTarefa(listarTarefas(), str(a, "tarefa"));
      if (!t) return "Não achei essa tarefa na lista.";
      // Fase 20: a regra única — pela voz, a tarefa que repete agora cria a próxima também.
      const r = concluirTarefaCompleta(t.id, str(a, "ressalva") || undefined);
      return r ? falaDaConclusao(r) : "Não achei essa tarefa na lista.";
    },
  },
  // ── tarefas: mudar, adiar e anotar várias (fase 18) ──
  {
    name: "adiar_tarefa",
    description: "Empurra uma tarefa da lista para daqui a uma hora, hoje às 16h, amanhã ou semana que vem: 'adia a prova para amanhã', 'joga o relatório para semana que vem'. Outra data ou hora é editar_tarefa.",
    parameters: obj({ tarefa: s("Trecho do texto da tarefa"), para: { type: "string", enum: ["1h", "hoje16", "amanha", "semana"], description: "1h = daqui a uma hora; hoje16 = hoje às 16h; amanha; semana = daqui a 7 dias" } }, ["tarefa", "para"]),
    executar: async a => {
      const t = acharTarefa(listarTarefas(), str(a, "tarefa"));
      if (!t) return "Não achei essa tarefa na lista.";
      const para = (["1h", "hoje16", "amanha", "semana"].includes(str(a, "para")) ? str(a, "para") : "amanha") as Adiamento;
      const r = adiarTarefaPor(t.id, para);
      return r.ok ? `${t.texto}: ${r.mensagem}` : r.mensagem;
    },
  },
  {
    name: "editar_tarefa",
    description: "Muda o texto ou marca outra data exata numa tarefa que já está na lista ('muda a prova para dia 20', 'a reunião passou para as 15h'). Para criar uma nova, use criar_lembrete; para só empurrar, adiar_tarefa.",
    parameters: obj({ tarefa: s("Trecho do texto da tarefa"), novo_texto: s("Texto novo, se mudou"), quando: s("Data nova: AAAA-MM-DD sem hora, AAAA-MM-DDTHH:MM com hora") }, ["tarefa"]),
    executar: async a => {
      const t = acharTarefa(listarTarefas(), str(a, "tarefa"));
      if (!t) return "Não achei essa tarefa na lista.";
      const quando = str(a, "quando");
      const novoTexto = str(a, "novo_texto") || undefined;
      if (quando) {
        const r = reagendarTarefa(t.id, quando, /^\d{4}-\d{2}-\d{2}$/.test(quando), novoTexto);
        return r.ok ? `${r.tarefa?.texto ?? t.texto}: ${r.mensagem}` : r.mensagem;
      }
      if (!novoTexto) return "O que muda na tarefa? Diga o texto novo ou a data nova.";
      // Só o texto: a data e os avisos ficam como estavam.
      editarTarefa(t.id, { texto: novoTexto });
      return `Atualizei: ${novoTexto}.`;
    },
  },
  {
    name: "anotar_varias",
    description: "Anota de uma vez VÁRIAS tarefas soltas que ele despeja numa frase, cada uma com a data dita junto: 'anota: comprar pão, ligar pro dentista sexta e prova de física dia 20'. Uma só com data é criar_lembrete.",
    parameters: obj({ itens: { type: "array", items: { type: "string" }, description: "Cada tarefa, com o dia/hora falados junto (ex.: 'ligar pro dentista sexta')" } }, ["itens"]),
    executar: async a => {
      const itens = arr(a, "itens").slice(0, 15);
      if (!itens.length) return "Não entendi os itens.";
      const feitos: string[] = [];
      const falhas: string[] = [];
      for (const item of itens) {
        const i = interpretarTexto(item);
        if (i.quando) {
          const r = criarLembreteComTarefa(i.texto, i.quando, false, i.semHora, { usarPedido: false });
          if (r.ok) feitos.push(`${i.texto} (${r.mensagem.replace(/^Combinado[,:]?\s*/, "").replace(/\s*[—:].*$/, "")})`); else falhas.push(`${i.texto}: ${r.mensagem}`);
        } else {
          try { criarTarefa({ texto: i.texto }); feitos.push(i.texto); } catch { falhas.push(i.texto); }
        }
      }
      return `Anotei ${feitos.length}: ${feitos.join("; ")}.${falhas.length ? ` Não deu: ${falhas.join("; ")}.` : ""}`;
    },
  },
  // ── hábitos, metas e o painel do dia (fase 16) ──
  {
    name: "ver_habitos",
    description: "Lê os hábitos de hoje (feito ou não, sequência 🔥) e as metas com o progresso. Use para 'como estão meus hábitos', 'quanto falta da meta'.",
    parameters: obj({}),
    executar: async () => {
      const hs = listarHabitos().map(h => resumirHabito(h));
      const ms = listarMetas();
      if (!hs.length && !ms.length) return "Nenhum hábito nem meta cadastrados ainda.";
      const linhas = hs.filter(h => h.valeHoje).map(h => `${h.nome}: ${h.feitoHoje ? "feito hoje" : "falta hoje"}, sequência de ${h.sequencia} dia(s)`);
      for (const m of ms) linhas.push(`Meta ${m.titulo}: já tem ${m.progresso} de ${m.alvo}${m.unidade ? " " + m.unidade : ""}${m.concluidaEm ? " (concluída)" : `, faltam ${m.alvo - m.progresso}`}`);
      return linhas.join("; ") || "Nenhum hábito vale para hoje.";
    },
  },
  {
    name: "marcar_habito",
    description: "Marca um hábito como feito hoje (ou desmarca). Use para 'marquei academia', 'fiz a leitura', 'já meditei hoje'.",
    parameters: obj({ habito: s("Nome do hábito"), feito: { type: "boolean", description: "true = feito (padrão)" } }, ["habito"]),
    executar: async a => {
      return falaDoHabito(marcarHabitoPorNome(str(a, "habito"), a["feito"] !== false), str(a, "habito"));
    },
    acao: a => ({ action: "habit_mark", name: str(a, "habito") }),
  },
  {
    name: "avancar_meta",
    description: "Soma progresso a uma meta ('li mais um livro', 'guardei 200 na meta da viagem'). Número negativo desconta.",
    parameters: obj({ meta: s("Título da meta"), quanto: { type: "number", description: "Quanto somar (padrão 1)" } }, ["meta"]),
    executar: async a => {
      // O 7B às vezes manda número como texto ("200"); sem isto virava +1.
      const bruto = num(a, "quanto") ?? Number(String(a["quanto"] ?? "").replace(",", "."));
      return falaDaMeta(avancarMetaPorNome(str(a, "meta"), bruto), str(a, "meta"));
    },
  },
  {
    name: "treino_de_hoje",
    description: "O treino da academia de hoje (rotação A/B/C) com os exercícios, séries e cargas. Use para 'qual é o treino hoje', 'o que eu treino hoje', 'quais exercícios do treino B'.",
    parameters: obj({}),
    executar: async () => treinoDeHojeFalado(),
  },
  {
    name: "ver_meta_calorias",
    description: "A meta de calorias e macros de hoje (proteína, gordura, carboidrato), já somando a corrida. Use para 'quantas calorias eu como hoje', 'quanto de proteína', 'minha meta'.",
    parameters: obj({}),
    executar: async () => metaFalada(),
  },
  {
    name: "marcar_treino",
    description: "Marca o treino da academia de hoje como feito (o da vez na rotação, ou o citado). Com o treino em andamento, 'terminei o treino' fecha a sessão e dá o resumo. Use para 'treinei', 'fiz o treino B', 'terminei o treino', 'terminei a academia'.",
    parameters: obj({ treino: s("Nome do treino, se citado (ex.: 'Treino B')") }),
    executar: async a => marcarTreinoFalado(str(a, "treino") || undefined),
    acao: a => ({ action: "workout_mark", name: str(a, "treino") || undefined }),
  },
  {
    name: "registrar_series",
    description: "Anota o que ele fez na academia: exercício, séries, repetições e carga ('supino 4x10 com 40', 'peguei 45 no supino', 'fiz o leg press', 'fiz rosca 3 séries de 12 com 14 kg e tríceps 3x15'). O que ele não disser vem da ficha. Acha o exercício na ficha, avisa recorde e, com o treino em andamento, liga o descanso.",
    parameters: obj({
      texto: s("As séries como ele falou, ex.: 'supino 4x10 com 40 e rosca 3x12 com 12'"),
      exercicio: s("Se não der para mandar o texto: o nome do exercício"),
      series: { type: "number", description: "Número de séries" },
      reps: { type: "number", description: "Repetições por série" },
      kg: { type: "number", description: "Carga em kg, se dita" },
    }),
    executar: async a => {
      const t = str(a, "texto");
      const umDoTexto = t ? pedidoDeCarga(t) ?? pedidoDeExercicioFeito(t) : null;
      const doTexto = t ? pedidoDeSeries(t) ?? (umDoTexto ? [umDoTexto] : null) : null;
      const series = num(a, "series"), reps = num(a, "reps"), kg = num(a, "kg");
      const lista: SerieFalada[] | null = doTexto ?? (str(a, "exercicio") ? [{ exercicio: str(a, "exercicio"), ...(series ? { series } : {}), ...(reps ? { reps } : {}), ...(kg ? { kg } : {}) }] : null);
      return lista ? registrarFalado(lista) : "Não entendi as séries. Fala assim: \"supino 4x10 com 40\".";
    },
  },
  {
    name: "comecar_treino",
    description: "Começa o treino da academia agora: liga o cronômetro do treino no ELYSIUM e o descanso automático entre as séries. Use para 'começa o treino', 'bora treinar', 'iniciar o treino B', 'tô na academia'.",
    parameters: obj({ treino: s("Treino, se citado (ex.: 'Treino B' ou 'B')") }),
    executar: async a => { try { return iniciarFalado(str(a, "treino") || undefined); } catch (e) { return `Não comecei: ${(e as Error).message}.`; } },
    acao: a => ({ action: "workout_start", name: str(a, "treino") || undefined }),
  },
  {
    name: "editar_ficha",
    description: "Muda a ficha de treino: séries, repetições, carga, descanso ou observação de um exercício ('muda o supino pra 4x8', 'sobe o leg press pra 70', 'descanso do supino 2 min'), adiciona ('põe rosca martelo 3x12 no A'), tira ('tira a rosca scott do A') ou troca ('troca o crucifixo por voador').",
    parameters: obj({
      acao: { type: "string", enum: ["mudar", "adicionar", "remover", "trocar"], description: "O que fazer" },
      exercicio: s("O exercício (o atual; em 'adicionar', o novo)"),
      treino: s("Treino, se citado (ex.: 'A', 'Treino B')"),
      novo_nome: s("Em 'trocar': o exercício novo"),
      series: { type: "number", description: "Séries" },
      reps: s("Repetições, ex.: '8', '10-12'"),
      carga: s("Carga, ex.: '70' ou '70 kg'"),
      descanso_s: { type: "number", description: "Descanso entre séries em segundos" },
      obs: s("Observação do exercício"),
    }, ["acao", "exercicio"]),
    executar: async a => {
      const acao = str(a, "acao");
      if (!["mudar", "adicionar", "remover", "trocar"].includes(acao)) return "Preciso saber se é para mudar, adicionar, tirar ou trocar.";
      const series = num(a, "series"), descanso = num(a, "descanso_s");
      const carga = str(a, "carga") || (typeof a["carga"] === "number" ? String(a["carga"]) : "");
      return editarFichaFalado({
        acao: acao as "mudar", exercicio: str(a, "exercicio"), treino: str(a, "treino") || undefined, novoNome: str(a, "novo_nome") || undefined,
        ...(series ? { series } : {}), ...(str(a, "reps") || typeof a["reps"] === "number" ? { reps: String(a["reps"]) } : {}),
        ...(carga ? { carga } : {}), ...(descanso ? { descanso } : {}), ...(typeof a["obs"] === "string" ? { obs: str(a, "obs") } : {}),
      });
    },
  },
  {
    name: "voltar_ficha_anterior",
    description: "Desfaz a última troca ou edição da ficha de treino ('volta a ficha de antes', 'desfaz a mudança do treino').",
    parameters: obj({}),
    executar: async () => voltarFichaFalado(),
  },
  {
    name: "historico_academia",
    description: "O histórico da academia: recorde e última vez de um exercício ('qual meu recorde no supino', 'quanto peguei no leg da última vez') ou o que fez da última vez num treino ('o que eu fiz no último treino A'). Sem nada: o treino da vez com a última vez.",
    parameters: obj({ exercicio: s("Exercício, se citado"), treino: s("Treino, se citado (ex.: 'Treino A')") }),
    executar: async a => historicoFalado({ exercicio: str(a, "exercicio") || undefined, treino: str(a, "treino") || undefined }),
  },
  {
    name: "registrar_corrida",
    description: "Anota uma corrida/esteira feita hoje (minutos e, se dito, km) e avança o plano de corrida. Use para 'corri 20 minutos', 'fiz 3 km na esteira em 25 min'.",
    parameters: obj({ minutos: { type: "number", description: "Duração em minutos" }, km: { type: "number", description: "Distância em km, se dita" } }, ["minutos"]),
    executar: async a => {
      const minutos = num(a, "minutos") ?? Number(String(a["minutos"] ?? "").replace(",", "."));
      if (!Number.isFinite(minutos) || minutos <= 0) return "Preciso dos minutos da corrida.";
      const km = num(a, "km") ?? (a["km"] !== undefined ? Number(String(a["km"]).replace(",", ".")) : undefined);
      return registrarCorridaFalada(minutos, km && Number.isFinite(km) ? km : undefined);
    },
    acao: a => ({ action: "run_log", minutes: Number(a["minutos"]) || 0 }),
  },
  {
    name: "registrar_peso",
    description: "Anota o peso de hoje em kg (a meta de calorias se ajusta). Use para 'pesei 58 quilos', 'estou com 58,5 kg'.",
    parameters: obj({ kg: { type: "number", description: "Peso em kg" } }, ["kg"]),
    executar: async a => {
      const kg = num(a, "kg") ?? Number(String(a["kg"] ?? "").replace(",", "."));
      return Number.isFinite(kg) ? registrarPesoFalado(kg) : "Preciso do peso em quilos.";
    },
    acao: a => ({ action: "weight_log", kg: Number(a["kg"]) || 0 }),
  },
  {
    name: "revisao_da_semana",
    description: "A revisão da semana: tarefas concluídas e atrasadas, hábitos (quantos dias de cada), metas, academia e corrida. Use para 'como foi minha semana', 'faz a revisão da semana'.",
    parameters: obj({}),
    executar: async () => revisaoDaSemana().texto,
  },
  {
    name: "painel_do_dia",
    description: "Tudo o que ainda está em aberto hoje, junto: lembretes, timers, listas pendentes, hábitos, metas, próxima rotina, clima e alertas do PC. Use para 'me dá o status de tudo', 'o que está em aberto hoje'.",
    parameters: obj({}),
    executar: async () => {
      const p = await montarPainelHoje();
      const partes = [p.frase.replace(/\.$/, "")];
      if (p.clima) partes.push(`Clima: ${p.clima.temperatura}° em ${p.clima.cidade}, ${p.clima.descricao}`);
      if (p.lembretes.length) partes.push(`Lembretes: ${p.lembretes.map(l => l.texto).join(", ")}`);
      if (p.habitos.length) partes.push(`Hábitos: ${p.habitos.map(h => `${h.nome} ${h.feitoHoje ? "feito" : "pendente"}`).join(", ")}`);
      if (p.proximaRotina) partes.push(`Próxima rotina: ${p.proximaRotina.nome}`);
      if (p.alertas.length) partes.push(`Alertas: ${p.alertas.map(x => x.titulo).join(", ")}`);
      return partes.join(". ");
    },
  },
  {
    name: "marcar_item",
    description: "Marca um item de uma LISTA (mercado, compras) como feito ou comprado, ou desmarca. Use para 'já comprei o leite', 'risca o ovo da lista'. Item de um plano do Hoje é marcar_no_plano.",
    parameters: obj({ item: s("O item"), lista: s("Nome da lista; padrão compras"), feito: { type: "boolean", description: "true = feito (padrão)" } }, ["item"]),
    executar: async a => {
      const i = marcarItem(str(a, "lista") || "compras", str(a, "item"), a["feito"] !== false);
      return i ? `Marquei ${i.texto} como ${i.feito ? "feito" : "pendente"}.` : "Não achei esse item na lista.";
    },
  },
  {
    name: "limpar_feitos",
    description: "Tira da lista os itens já marcados como feitos.",
    parameters: obj({ lista: s("Nome da lista; padrão compras") }),
    executar: async a => { const n = limparFeitos(str(a, "lista") || "compras"); return n ? `Tirei ${n} ${n === 1 ? "item feito" : "itens feitos"} da lista.` : "Não havia nada marcado como feito."; },
  },
  // Conta exata, comandos de IA e "resume este link" (blocos 137/138).
  {
    name: "calcular",
    description: "Faz uma conta exata: + − × ÷, potência, raiz, porcentagem ('15% de 230', '200 mais 10%'). Use SEMPRE para conta, em vez de calcular de cabeça.",
    parameters: obj({ expressao: s("A conta, ex.: '15% de 230', '(12+3)*4'") }, ["expressao"]),
    executar: async a => {
      const e = str(a, "expressao");
      const v = calcular(e);
      return v === null ? "Essa expressão não é uma conta que eu consiga fazer." : `${e} = ${formatarNumero(v)}`;
    },
  },
  // ETEC (20/12): Classroom pela API, NSA pela sessão dele. Só lê quando ele pede.
  {
    name: "escola_atividades",
    description: "Lê o Google Classroom agora: atividades pendentes com prazo, as novas, avisos do mural e provas; acerta o plano ETEC do Hoje. Use para 'tem atividade nova?', 'o que tenho pra entregar?', 'tem lição da ETEC?', 'o que tem no Classroom?'.",
    parameters: obj({}),
    executar: async () => (await atualizarClassroom()).frase,
  },
  {
    name: "escola_notas",
    description: "Lê o NSA (sistema da ETEC) agora: menções por matéria, faltas, frequência, quantas faltas ainda cabem e avisos. Use para 'como tão minhas notas?', 'minhas menções', 'posso faltar em química?', 'tem aviso no NSA?'.",
    parameters: obj({}),
    executar: async () => fraseDoNsa(await lerNsa()),
  },
  {
    name: "escola_material",
    description: "O texto do material postado no Classroom (Docs, Slides, PDF) para explicar, resumir ou fazer quiz. Use para 'me explica o material de sociologia', 'resume o PDF de história da semana'.",
    parameters: obj({ trecho: s("Matéria e/ou título do material, ex.: 'sociologia', 'revolução industrial'") }, ["trecho"]),
    executar: async (a) => materialDoClassroom(str(a, "trecho")),
  },
  {
    name: "entrar_no_nsa",
    description: "Abre no PC uma janela na página do NSA para ele entrar com RM e senha (quando a sessão venceu). Só quando ele pedir.",
    parameters: obj({}),
    executar: async () => entrarNoNsa().mensagem,
  },
  // Aba Estudo (20/12): vestibular (Fuvest, Enem, Provão Paulista).
  {
    name: "estudo_desempenho",
    description: "O estudo para o vestibular na aba Estudo: plano de hoje, acerto por matéria, temas mais fracos, último simulado, caderno de erros e dias até a prova. Use para 'o que estudo hoje?', 'quanto acertei em história?', 'como tô indo nos simulados?', 'qual meu ponto fraco?'.",
    parameters: obj({}),
    executar: async () => fraseDoEstudo(cartoesDeHoje().length),
  },
  {
    name: "estudo_questoes",
    description: "Gera questões de vestibular no estilo da Fuvest, do Enem ou do Provão Paulista (não oficiais) para fazer com ele no chat, uma por vez. Use para 'me dá 5 questões de química da Fuvest', 'quero treinar geografia', 'faz umas questões do Enem'. Sem matéria nem tema: os temas em que ele mais erra.",
    parameters: obj({
      materia: s("Matéria", { enum: MATERIAS.map((m) => m.id) }),
      tema: s("Assunto específico, ex.: 'Era Vargas', 'estequiometria' (opcional)"),
      n: { type: "integer", description: "Quantas (1 a 10, padrão 5)" },
      prova: s("Estilo da prova", { enum: ["fuvest", "enem", "provao"] }),
    }),
    executar: async (a) => {
      const termo = str(a, "tema");
      const achado = termo ? TEMAS.find((t) => semAcento(t.nome).includes(semAcento(termo)) || semAcento(termo).includes(semAcento(t.nome))) : undefined;
      const prova = str(a, "prova");
      return questoesEmTexto({ tema: achado?.id, materia: str(a, "materia") || achado?.materia, n: num(a, "n"), prova: (["fuvest", "enem", "provao"].includes(prova) ? prova : "fuvest") as "fuvest" });
    },
  },
  // Estudo (fase 20): o fastRoute pega as frases fechadas; estas cobrem o resto.
  {
    name: "plano_de_estudo",
    description: "Monta um plano de estudo para uma prova: divide os assuntos em sessões até a véspera (revisão na véspera) e cria as tarefas com aviso. Use para 'me ajuda a estudar pra prova de X', 'organiza meu estudo de X até sexta'. Pede confirmação antes de gravar.",
    parameters: obj({
      materia: s("A matéria da prova, ex.: 'física'"),
      dia: s("Dia da prova em AAAA-MM-DD, se ele disse; vazio = procura nas tarefas"),
      hora: s("Horário das sessões em HH:MM (padrão 19:00)"),
      assuntos: { type: "array", items: { type: "string" }, description: "Os assuntos, se ele disse" },
    }, ["materia"]),
    executar: async a => (await montarPlano(argsDoPlano(a))).resumo,
    confirmar: async (a) => {
      const p = await montarPlano(argsDoPlano(a));
      if (!p.itens.length) return null;
      return { descricao: `Vou criar ${p.resumo.charAt(0).toLowerCase()}${p.resumo.slice(1)}`, executar: async () => aplicarDespejo(p.itens).mensagem };
    },
  },
  {
    name: "pomodoro",
    description: "Pomodoro: blocos de foco com pausa (padrão 25+5, 4 ciclos), com o modo foco ligado nos blocos. Use para 'quero focar 50 minutos com pausa de 10', 'começa um pomodoro', 'para o pomodoro', 'quanto falta do pomodoro', 'pula a pausa'.",
    parameters: obj({
      operacao: s("start, stop, status ou skip", { enum: ["start", "stop", "status", "skip"] }),
      foco: { type: "integer", description: "Minutos de foco por bloco" },
      pausa: { type: "integer", description: "Minutos de pausa" },
      ciclos: { type: "integer", description: "Quantos blocos de foco" },
    }, ["operacao"]),
    executar: async a => {
      const op = str(a, "operacao");
      if (op === "stop") { const e = estadoPomodoro(); pararPomodoro(); return e.ativo ? "Pomodoro encerrado." : "Nenhum pomodoro rodando."; }
      if (op === "status") return falaDoEstado(estadoPomodoro());
      if (op === "skip") { if (!estadoPomodoro().ativo) return "Nenhum pomodoro rodando."; const e = await pularFase(); return e.ativo ? falaDaFase(e) : "Era a última fase: pomodoro concluído."; }
      const e = await comecarPomodoro({ foco: num(a, "foco"), pausa: num(a, "pausa"), ciclos: num(a, "ciclos") });
      return `Pomodoro: ${e.config.ciclos} ciclos de ${e.config.foco} minutos com ${e.config.pausa} de pausa, começando agora.`;
    },
  },
  {
    name: "guardar_cartao",
    description: "Guarda um cartão de revisão (pergunta e resposta) para a repetição espaçada — volta amanhã e depois em 3, 7, 14 e 30 dias. Use para 'quero revisar isso depois', 'cria um cartão sobre X'.",
    parameters: obj({ frente: s("A pergunta"), verso: s("A resposta") }, ["frente", "verso"]),
    executar: async a => { const c = criarCartao(str(a, "frente"), str(a, "verso"), "manual"); return c ? `Guardei o cartão: ${c.frente}. Volta amanhã na revisão.` : "Faltou a pergunta ou a resposta."; },
  },
  {
    name: "nota_necessaria",
    description: "Quanto ele precisa tirar na(s) próxima(s) prova(s) para fechar a média escolar, com pesos. Use para 'quanto preciso tirar', 'que nota preciso pra passar'. Conta exata — nunca de cabeça.",
    parameters: obj({
      notas: { type: "array", items: { type: "number" }, description: "As notas que ele já tirou" },
      pesos: { type: "array", items: { type: "number" }, description: "O peso de cada nota, na mesma ordem (vazio = todos 1)" },
      media: { type: "number", description: "A média para passar" },
      peso_faltante: { type: "number", description: "O peso da prova que falta (padrão 1)" },
      faltam: { type: "integer", description: "Quantas provas faltam (padrão 1)" },
    }, ["notas", "media"]),
    executar: async a => {
      const nums = (k: string) => (Array.isArray(a[k]) ? (a[k] as unknown[]).map(Number).filter(Number.isFinite) : []);
      const e = { notas: nums("notas"), pesos: nums("pesos"), media: Number(a["media"]), pesoFaltante: Number(a["peso_faltante"]) || undefined, faltam: Number(a["faltam"]) || undefined };
      if (!e.notas.length) return "Faltaram as notas que ele já tirou.";
      const r = notaNecessaria(e);
      return r ? falaDaNota(r, e) : "Faltou a média para passar.";
    },
  },
  {
    name: "hora_em",
    description: "Que horas são em outra cidade ou país (Tóquio, Nova York, Londres…). Use para 'que horas são em X', 'qual o horário no Japão'. NÃO é o clima.",
    parameters: obj({ cidade: s("A cidade ou o país") }, ["cidade"]),
    executar: async a => horaEm(str(a, "cidade")) ?? `Não sei o fuso de ${str(a, "cidade")}.`,
  },
  {
    name: "comando_de_ia",
    description: "Transforma um texto com um comando: corrigir português, traduzir para inglês, traduzir para português, resumir, deixar mais formal, deixar mais curto, explicar (ou um comando criado pelo usuário). Sem 'texto', usa o que está copiado. O resultado vai para a área de transferência. Use para 'corrige o texto que eu copiei', 'traduz isso pro inglês'.",
    parameters: obj({ comando: s("Qual comando: corrigir, ingles, portugues, resumir, formal, curto, explicar, ou o nome de um criado"), texto: s("O texto; vazio = o copiado") }, ["comando"]),
    executar: async a => {
      const texto = str(a, "texto") || clipboard.readText();
      if (!texto.trim()) return "Não tem texto copiado para transformar.";
      const { comando, resultado } = await rodarComando(str(a, "comando"), texto);
      clipboard.writeText(resultado);
      return `Pronto (${comando.nome}). O resultado está na área de transferência, é só colar:\n\n${resultado}`;
    },
  },
  {
    name: "resumir_link",
    description: "Lê uma página da web pelo endereço e resume. Use para 'resume esse link', 'do que fala essa matéria' com uma URL.",
    parameters: obj({ url: s("O endereço completo, com http(s)") }, ["url"]),
    executar: async a => {
      try { return await resumirLink(str(a, "url")); }
      catch (e) { return `Não consegui ler a página: ${e instanceof Error ? e.message : String(e)}`; }
    },
  },
  // Timers com nome (bloco 136).
  {
    name: "criar_timer",
    description: "Liga um timer (contagem regressiva) com nome opcional: 'timer de 10 minutos do miojo', 'cronômetro de meia hora'. Para hora marcada ou dia, use criar_lembrete.",
    parameters: obj({ minutos: { type: "number", description: "Duração em minutos (pode ter fração: 0.5 = 30 s)" }, nome: s("Para quê, opcional: miojo, forno, chá") }, ["minutos"]),
    executar: a => acao({ action: "timer_start", ms: Math.round((num(a, "minutos") ?? 0) * 60_000), name: str(a, "nome") || undefined }),
    acao: a => ({ action: "timer_start", ms: Math.round((num(a, "minutos") ?? 0) * 60_000), name: str(a, "nome") || undefined }),
  },
  {
    name: "ver_timers",
    description: "Quanto falta em cada timer correndo.",
    parameters: obj({}),
    executar: () => acao({ action: "timer_list" }),
  },
  {
    name: "cancelar_timer",
    description: "Cancela um timer (pelo nome; sem nome, o único que existir).",
    parameters: obj({ nome: s("Nome do timer, opcional") }),
    executar: a => acao({ action: "timer_cancel", name: str(a, "nome") || undefined }),
    acao: a => ({ action: "timer_cancel", name: str(a, "nome") || undefined }),
  },
  {
    name: "tirar_print",
    description: "Tira um print da tela e salva na Área de Trabalho. Para responder sobre o que aparece nela, use olhar_a_tela.",
    parameters: obj({}),
    executar: () => acao({ action: "screenshot" }),
    acao: () => ({ action: "screenshot" }),
  },
  {
    name: "olhar_a_tela",
    description: "Olha a tela do PC agora e responde uma pergunta sobre o que está nela (erro, texto, imagem).",
    parameters: obj({ pergunta: s("O que o usuário quer saber sobre a tela") }, ["pergunta"]),
    executar: a => acao({ action: "look_at_screen", question: str(a, "pergunta") }),
    acao: a => ({ action: "look_at_screen", question: str(a, "pergunta") }),
  },
  {
    // 26/12: documentos.ts escreve e monta. Fora de `pedeDocumento` o agente decide.
    name: "criar_documento",
    description: "Faz em segundo plano um documento do Word, uma planilha do Excel, uma apresentação ou uma página: pesquisa, escreve e salva em Documentos. Volta na hora; ele é avisado quando ficar pronto. Não use para pergunta, plano, lembrete nem arquivo de texto simples (criar_arquivo).",
    parameters: obj({ pedido: s("O pedido completo, com o tipo (documento, planilha, apresentação ou página) e todos os detalhes que ele deu") }, ["pedido"]),
    executar: async a => {
      const { porEmSegundoPlano } = await import("./segundoPlano");
      return porEmSegundoPlano(str(a, "pedido"), { tipo: "documento" });
    },
  },
  {
    name: "buscar_na_web",
    description: "Pesquisa na internet e resume, sem abrir nada na tela dele. Use para notícias, preços, fatos recentes que você não sabe. Se ele citou um site, use ler_site; se quer ver no navegador, abrir_site.",
    parameters: obj({ busca: s("O que pesquisar") }, ["busca"]),
    executar: async a => {
      // 27/11: o pedido era para ABRIR um site ("entra no portwatch", "entra aí e me diz") e o
      // modelo pesquisou: abre as páginas mesmo assim — o trecho da busca trazia número velho.
      const { siteDoPedido, lerSite } = await import("./webSearch");
      const { pedidoAtual } = await import("./contextoComando");
      const alvo = siteDoPedido(pedidoAtual() || "");
      const busca = str(a, "busca");
      if (alvo) return lerSite(alvo.site ?? busca, busca);
      return acao({ action: "web_search", query: busca });
    },
    acao: a => ({ action: "web_search", query: str(a, "busca") }),
  },
  {
    // 27/11: "o port de GTA 6 está a quantos por cento segundo o PortWatch? entra aí e me diz".
    name: "ler_site",
    description: "Abre um site e lê o que está nele AGORA (número, porcentagem, status, placar, preço da página). Use quando ele citar um site ('segundo o X', 'de acordo com o X', 'entra no X', 'olha no X') ou pedir um número que muda. Aceita o endereço ou só o nome do site.",
    parameters: obj({ site: s("Endereço ou nome do site: 'portwatch', 'https://…'"), pergunta: s("O que ele quer saber da página") }, ["site", "pergunta"]),
    executar: async (a) => { const { lerSite } = await import("./webSearch"); return lerSite(str(a, "site"), str(a, "pergunta")); },
    acao: a => ({ action: "web_search", query: `${str(a, "pergunta")} ${str(a, "site")}`.trim() }),
  },
  {
    name: "criar_lembrete",
    description: "Cria um lembrete. Use também para compromisso futuro com data ('prova sexta', 'consulta dia 12'), mesmo sem 'me lembra'. 'Daqui a N minutos' = em_minutos; com dia = quando (sem hora, só AAAA-MM-DD).",
    parameters: obj({
      texto: s("O que lembrar, curto (ex.: 'prova de cálculo')"),
      em_minutos: { type: "integer", description: "Daqui a quantos minutos (2 h = 120). Prefira isto a calcular a hora." },
      quando: s("Data local: AAAA-MM-DD sem hora dita, ou AAAA-MM-DDTHH:MM com hora"),
      semanal: { type: "boolean", description: "Repetir toda semana" },
    }, ["texto"]),
    executar: a => acao({ action: "create_reminder", text: str(a, "texto"), due_at: quandoDoLembrete(a), weekly: a.semanal === true, sem_hora: semHoraDita(a) }),
    acao: a => ({ action: "create_reminder", text: str(a, "texto"), due_at: quandoDoLembrete(a), weekly: a.semanal === true, sem_hora: semHoraDita(a) }),
  },
  {
    name: "cancelar_lembrete",
    description: "Cancela um lembrete pelo texto (ou parte dele).",
    parameters: obj({ texto: s("Trecho do lembrete") }, ["texto"]),
    executar: a => acao({ action: "cancel_reminder", query: str(a, "texto") }),
    acao: a => ({ action: "cancel_reminder", query: str(a, "texto") }),
  },
  {
    name: "lembrar_fato",
    description: "Guarda um fato sobre o usuário para sempre ('lembre que meu carro é um Civic').",
    parameters: obj({ fato: s("O fato, em uma frase") }, ["fato"]),
    executar: a => acao({ action: "remember", fact: str(a, "fato") }),
    acao: a => ({ action: "remember", fact: str(a, "fato") }),
  },
  {
    name: "esquecer_fato",
    description: "Apaga um fato que ela guardou sobre ele ('esquece que eu moro em X'). Para tirar um lembrete, use cancelar_lembrete.",
    parameters: obj({ texto: s("Trecho do fato") }, ["texto"]),
    executar: a => acao({ action: "forget", query: str(a, "texto") }),
    acao: a => ({ action: "forget", query: str(a, "texto") }),
    // O trecho casa por substring: "esquece o carro" podia apagar o fato errado sem ninguém ver.
    confirmar: async (a) => {
      const q = str(a, "texto").toLowerCase();
      const f = q ? listFacts().find(x => x.text.toLowerCase().includes(q) || q.includes(x.text.toLowerCase())) : undefined;
      if (!f) return null;
      return { descricao: `Vou esquecer: "${f.text}".`, executar: async () => (removeFactById(f.id) ? "Esquecido." : "Esse fato já não estava mais lá.") };
    },
  },
  {
    name: "rodar_preset",
    description: "Roda um preset (modo) pelo nome, ex.: 'modo trabalho'.",
    parameters: obj({ nome: s("Nome do preset") }, ["nome"]),
    executar: a => acao({ action: "run_preset", preset_name: str(a, "nome") }),
    acao: a => ({ action: "run_preset", preset_name: str(a, "nome") }),
  },
  {
    name: "criar_rotina",
    description: "Cria uma AUTOMAÇÃO: um pedido que o ELYSIUM executa sozinho numa hora, em certos dias, e entrega no PC e/ou no celular. Ex.: 'todo dia às 7h me manda o clima'. NÃO é para coisas que ele quer fazer, ver, comprar ou estudar (\"coloca na minha rotina ver os filmes X\", \"comprar material\"): isso é criar_plano. 'Toda segunda me lembra de X' é criar_lembrete com semanal.",
    parameters: obj({
      nome: s("Nome curto"),
      texto: s("O pedido, como o usuário falaria (ex.: 'como está o tempo hoje')"),
      hora: s("HH:MM"),
      dias: { type: "array", items: { type: "integer" }, description: "0=domingo … 6=sábado; vazio = todos os dias" },
      celular: { type: "boolean", description: "Entregar também no celular" },
      falar: { type: "boolean", description: "Falar a resposta no PC" },
    }, ["nome", "texto", "hora"]),
    // Fase 23.2 (auditoria): a rotina guarda um pedido que roda depois, sem ninguém olhando —
    // criar sempre pergunta, mostrando o pedido inteiro.
    confirmar: async (a) => ({
      descricao: `Vou criar a rotina "${str(a, "nome")}" às ${str(a, "hora")}, que pede: "${str(a, "texto").slice(0, 200)}".`,
      executar: () => ferramenta("criar_rotina")!.executar(a),
    }),
    executar: async (a) => {
      const r = salvarRotina({
        nome: str(a, "nome"), texto: str(a, "texto"), hora: str(a, "hora"),
        dias: Array.isArray(a.dias) ? (a.dias as unknown[]).map(Number) : [],
        entregar: a.celular === false ? ["pc"] : ["pc", "celular"],
        falar: a.falar === true,
      });
      const p = proximoDisparo(r);
      return `Rotina "${r.nome}" criada para as ${r.hora}${p ? `, primeira vez ${new Date(p).toLocaleString("pt-BR", { weekday: "long", hour: "2-digit", minute: "2-digit" })}` : ""}.`;
    },
  },
  // 10/12: tarefas longas pela conversa — "me avisa quando X", "fica de olho em Y" em qualquer jeito de
  // falar (antes só a frase exata, em command.ts). Viram vigias (vigias.ts), conferidas em segundo
  // plano, e o aviso vai ao celular.
  {
    name: "acompanhar",
    description: "Fica de olho em algo do mundo e AVISA quando acontecer: 'me avisa quando a RTX 5060 baixar de R$ 2000', 'fica de olho se saiu o trailer de X', 'me avisa quando abrir a venda de ingressos'. Confere sozinha a cada N horas pesquisando na web. Não é para lembrete com hora marcada (criar_lembrete) nem para relatório fixo toda semana (criar_rotina).",
    parameters: obj({
      o_que: s("O que vigiar, completo e com o critério: 'preço da RTX 5060 abaixo de R$ 2000 no Brasil'"),
      a_cada_horas: { type: "integer", description: "De quanto em quanto tempo conferir (1 a 24). Padrão 4." },
    }, ["o_que"]),
    executar: async (a) => {
      const alvo = str(a, "o_que").trim();
      if (alvo.length < 4) return "Diga o que vigiar.";
      const h = Math.min(24, Math.max(1, Math.round(Number(a.a_cada_horas) || 4)));
      return criarVigia({ tipo: "web", alvo: alvo.slice(0, 140), intervaloMs: h * 3_600_000 }, pedidoAtual() ?? alvo);
    },
  },
  {
    name: "meus_jogos",
    description: "Os jogos dele neste PC: o que está aberto, quanto jogou na semana, o último, os instalados, os de graça agora e a lista de desejos ('o que eu joguei essa semana?', 'tem jogo grátis?', 'há quanto tempo estou jogando?'). Para abrir um, use abrir_programa.",
    parameters: obj({}),
    executar: async () => { const e = await import("./biblioteca/estado"), o = await import("./biblioteca/ofertas"); await Promise.race([o.ofertas().catch(() => null), new Promise((ok) => setTimeout(ok, 5000))]); return e.resumoParaEly(await e.retratoDosJogos()); },
  },
  {
    name: "ver_acompanhamentos",
    description: "Lista o que a Ely está vigiando para avisar ('o que você está acompanhando?', 'quais avisos estão ligados?').",
    parameters: obj({}),
    executar: async () => comandoDeVigia("o que você está vigiando") ?? "Não estou vigiando nada.",
  },
  {
    name: "cancelar_acompanhamento",
    description: "Para de vigiar algo ('para de ficar de olho na RTX', 'cancela os avisos'). Sem nome, para tudo.",
    parameters: obj({ qual: s("Parte do nome do que vigiar; vazio = tudo") }),
    executar: async (a) => comandoDeVigia(`para de vigiar ${str(a, "qual")}`.trim()) ?? "Não achei essa vigia.",
  },
  // 01/12: planos — rotina, lista e lembrete num lugar só, com fichas (ver services/planos.ts).
  {
    name: "criar_plano",
    description: "Cria um plano na aba Hoje ('bota no Hoje', 'como meta', 'lista de tarefas', filmes para ver, compras, estudo). Modelo: secoes = naturezas diferentes num card (Xbox: Baixar/Comprar/Fazer, com preço); fichas = filmes/séries/livros; checklist = lista simples; etapas = passos com data. Ponha TODOS os itens ditos. Em correção ('não é isso, é no Hoje'), use os itens das falas anteriores.",
    parameters: obj({
      pedido: s("O pedido, com os detalhes"),
      tipo: s("O tipo", { enum: ["filmes", "series", "livros", "compras", "estudo", "trabalho", "evento", "geral"] }),
      modelo: s("Como o plano se desenha", { enum: ["fichas", "secoes", "checklist", "etapas"] }),
      secoes: { type: "array", description: "Modelo secoes: [{nome: \"Comprar\", itens: [{titulo: \"Pendrive 64 GB\", preco: 30}]}]", items: { type: "object", properties: { nome: { type: "string" }, itens: { type: "array", items: { type: "object", properties: { titulo: { type: "string" }, preco: { type: "number" } }, required: ["titulo"] } } }, required: ["nome", "itens"] } },
      titulo: s("Nome curto do plano (ex.: 'Filmes do Tim Burton')"),
      itens: { type: "array", items: { type: "string" }, description: "Os itens que ELE citou, se citou (senão a Ely monta)" },
      ja_fez: { type: "array", items: { type: "string" }, description: "Já feito (entra marcado)" },
      prazo: s("Data alvo, se houver: AAAA-MM-DD"),
    }, ["pedido", "tipo"]),
    executar: async (a) => {
      // 14/12: seções, checklist e etapas pelo montarPlano; fichas (filmes, livros…) pelo caminho de sempre.
      const { criarPlanoComModelo } = await import("./montarPlano");
      return criarPlanoComModelo(a as unknown as import("./montarPlano").ArgsCriarPlano, async () => {
        const { criarPlano, horaValida, itensLimpos, marcarItem, fraseDoLembrete, progresso, tipoValido, tituloDoPedido } = await import("./planos");
        const { enriquecerPlano } = await import("./enriquecerPlano");
        const tipo = tipoValido(str(a, "tipo"));
        const citados = Array.isArray(a.itens) ? (a.itens as unknown[]).map(String) : [];
        const jaFez = Array.isArray(a.ja_fez) ? (a.ja_fez as unknown[]).map(String) : [];
        const pedido = [str(a, "pedido"), citados.length ? `Itens que ele citou: ${citados.join("; ")}` : ""].filter(Boolean).join("\n");
        const fichas = await enriquecerPlano(pedido, tipo, jaFez).catch(() => null);
        const hora = horaValida(str(a, "hora_do_lembrete"));
        const prazoTxt = str(a, "prazo");
        const prazo = /^\d{4}-\d{2}-\d{2}/.test(prazoTxt) ? new Date(prazoTxt.length === 10 ? `${prazoTxt}T12:00` : prazoTxt).getTime() : undefined;
        const itens = fichas?.itens.length ? fichas.itens.map(({ feito: _f, ...i }) => i) : itensLimpos(citados);
        const p = criarPlano({
          titulo: str(a, "titulo") || fichas?.titulo || tituloDoPedido(str(a, "pedido")),
          tipo, descricao: fichas?.descricao, itens,
          // Pesquisa sem cota agora: o plano nasce com o que ele citou e as fichas chegam depois.
          ...(!fichas?.itens.length ? { pendente: { pedido, jaFez, tentativas: 0 } } : {}),
          ...(prazo && Number.isFinite(prazo) ? { prazo } : {}),
          ...(hora ? { lembrete: { hora, dias: Array.isArray(a.dias) ? (a.dias as unknown[]).map(Number).filter((d) => d >= 0 && d <= 6) : [] } } : {}),
        });
        // Os que ele já fez entram marcados (pela ficha ou pelo nome citado).
        const feitos = new Set([...(fichas?.itens.filter((i) => i.feito).map((i) => i.titulo) ?? [])]);
        const { acharItens } = await import("./planos");
        for (const i of acharItens(p, jaFez)) feitos.add(i.titulo);
        let final = p;
        for (const i of p.itens) if (feitos.has(i.titulo)) final = marcarItem(p.id, i.id, true) ?? final;
        const { feitos: f, total } = progresso(final);
        const prox = fraseDoLembrete(final).corpo;
        if (final.pendente) return `Plano "${final.titulo}" criado. A pesquisa está sem cota agora, então as fichas (${tipo === "filmes" ? "filmes, ano, onde assistir" : "os itens com os detalhes"}) chegam sozinhas assim que ela voltar — te aviso.${hora ? ` O lembrete das ${hora} já está valendo.` : ""}`;
        return `Plano "${final.titulo}" criado${total ? ` com ${total} ${tipo === "filmes" ? "filmes" : "itens"}${f ? ` (${f} já feito${f > 1 ? "s" : ""})` : ""}` : ""}. ${prox}.${hora ? ` Te lembro ${final.lembrete?.dias.length ? "nesses dias" : "todo dia"} às ${hora}, sempre com o próximo.` : ""} Está na aba Hoje, com as fichas.`;
      });
    },
    acao: a => ({ action: "chat" }) as BrainAction,
  },
  {
    name: "ver_planos",
    description: "Lista os planos dele (filmes, compras, estudo…) com o progresso e o próximo item de cada; com nome, mostra os itens de um plano.",
    parameters: obj({ nome: s("Nome (ou parte) do plano, opcional") }),
    executar: async (a) => {
      const { listarPlanos, acharPlano, progresso, proximoItem } = await import("./planos");
      const ps = listarPlanos();
      if (!ps.length) return "Nenhum plano ainda.";
      const nome = str(a, "nome");
      const p = nome ? acharPlano(ps, nome) : undefined;
      if (p) {
        // 14/12: com seções e preços, a resposta segue as seções e fecha com o total.
        const { secoesDoPlano, totalDoPlano, reais, modeloDe } = await import("./planos");
        const item = (i: (typeof p.itens)[number]) => `${i.feito ? "✓" : "○"} ${i.titulo}${i.campos?.["Ano"] ? ` (${i.campos["Ano"]})` : ""}${typeof i.preco === "number" ? ` ${reais(i.preco)}` : ""}`;
        const t = totalDoPlano(p);
        const corpo = modeloDe(p) === "secoes" ? secoesDoPlano(p).map((sec) => `${sec.nome}: ${sec.itens.map(item).join("; ")}`).join(" | ") : p.itens.map(item).join("; ");
        return `${p.emoji} ${p.titulo}: ${corpo}.${t.total ? ` Total ${reais(t.total)}, falta ${reais(t.falta)}.` : ""}`;
      }
      return ps.map((x) => { const g = progresso(x); const n = proximoItem(x); return `${x.emoji} ${x.titulo} — ${g.feitos}/${g.total}${n ? `, próximo: ${n.titulo}` : ", tudo feito"}`; }).join("\n");
    },
  },
  {
    name: "marcar_no_plano",
    description: "Marca (ou desmarca) itens de um PLANO do Hoje como feitos/vistos/comprados: 'vi o Edward', 'comprei o cabo do Xbox'. Item da lista do mercado é marcar_item.",
    parameters: obj({
      plano: s("Nome (ou parte) do plano"),
      itens: { type: "array", items: { type: "string" }, description: "Os itens (nome ou parte)" },
      feito: { type: "boolean", description: "true = feito (padrão); false = desmarcar" },
    }, ["itens"]),
    executar: async (a) => {
      const { listarPlanos, acharPlano, acharItens, marcarItem, proximoItem } = await import("./planos");
      const ps = listarPlanos();
      const nomes = Array.isArray(a.itens) ? (a.itens as unknown[]).map(String) : [];
      const p = acharPlano(ps, str(a, "plano")) ?? ps.find((x) => acharItens(x, nomes).length);
      if (!p) return "Não achei esse plano.";
      const achados = acharItens(p, nomes);
      if (!achados.length) return `Não achei ${nomes.join(", ")} em "${p.titulo}".`;
      let final = p;
      for (const i of achados) final = marcarItem(p.id, i.id, a.feito !== false) ?? final;
      const n = proximoItem(final);
      return `Marquei ${achados.map((i) => i.titulo).join(", ")} em "${p.titulo}".${n ? ` Próximo: ${n.titulo}.` : " Plano completo! 🎉"}`;
    },
  },
  {
    name: "adicionar_ao_plano",
    description: "Põe itens num plano que já existe ('põe também Beetlejuice 2 nos filmes do Tim Burton', 'põe um controle em Comprar no Xbox, uns 150').",
    parameters: obj({
      plano: s("Nome (ou parte) do plano"),
      itens: { type: "array", items: { type: "string" }, description: "Os itens" },
      secao: s("A seção (só em planos com seções: Baixar, Comprar, Fazer…)"),
      preco: { type: "number", description: "Preço em reais, se ele disse (vale para um item só)" },
    }, ["plano", "itens"]),
    executar: async (a) => {
      const { listarPlanos, acharPlano, adicionarItens, itensLimpos, modeloDe, precoDe } = await import("./planos");
      const p = acharPlano(listarPlanos(), str(a, "plano"));
      if (!p) return "Não achei esse plano.";
      const nomes = Array.isArray(a.itens) ? (a.itens as unknown[]).map(String) : [];
      // 14/12: fora do modelo fichas, o item entra como ele disse (com seção e preço), sem pesquisar ficha.
      if (modeloDe(p) !== "fichas") {
        const secao = str(a, "secao");
        const preco = typeof a.preco === "number" ? a.preco : null;
        const itens = itensLimpos(nomes.map((n) => ({ titulo: n.replace(/\s*[—–-]?\s*r\$\s*[\d.,]+\s*$/i, ""), ...(secao ? { secao } : {}), preco: (nomes.length === 1 ? preco : null) ?? precoDe(n) ?? undefined })));
        const r = adicionarItens(p.id, itens);
        if (r) { const { semPrecoParaPesquisar, pesquisarPrecos } = await import("./montarPlano"); if (semPrecoParaPesquisar(r).length) void pesquisarPrecos(r.id).catch(() => {}); }
        return r ? `Pus em "${p.titulo}"${secao ? ` (${secao})` : ""}: ${itens.map((i) => i.titulo).join(", ")}.` : "Não consegui pôr.";
      }
      const { enriquecerPlano } = await import("./enriquecerPlano");
      const fichas = await enriquecerPlano(`Só estes itens, para o plano "${p.titulo}": ${nomes.join("; ")}`, p.tipo).catch(() => null);
      const r = adicionarItens(p.id, fichas?.itens.length ? fichas.itens.map(({ feito: _f, ...i }) => i) : itensLimpos(nomes));
      return r ? `Pus em "${p.titulo}": ${nomes.join(", ")}.` : "Não consegui pôr.";
    },
  },
  {
    name: "remover_do_plano",
    description: "Tira itens de um plano ('tira o tema do Xbox', 'remove o cabo da lista').",
    parameters: obj({ plano: s("Nome (ou parte) do plano"), itens: { type: "array", items: { type: "string" }, description: "Os itens (nome ou parte)" } }, ["itens"]),
    executar: async (a) => {
      const { listarPlanos, acharPlano, acharItens, removerItem } = await import("./planos");
      const ps = listarPlanos();
      const nomes = Array.isArray(a.itens) ? (a.itens as unknown[]).map(String) : [];
      const p = acharPlano(ps, str(a, "plano")) ?? ps.find((x) => acharItens(x, nomes).length);
      if (!p) return "Não achei esse plano.";
      const achados = acharItens(p, nomes);
      if (!achados.length) return `Não achei ${nomes.join(", ")} em "${p.titulo}".`;
      for (const i of achados) removerItem(p.id, i.id);
      return `Tirei ${achados.map((i) => i.titulo).join(", ")} de "${p.titulo}".`;
    },
  },
  {
    name: "ajustar_item_do_plano",
    description: "Muda o preço, a seção ou o nome de um item de plano ('o cabo foi 35 reais', 'passa a limpeza para Fazer').",
    parameters: obj({
      plano: s("Nome (ou parte) do plano"),
      item: s("O item (nome ou parte)"),
      preco: { type: "number", description: "Novo preço em reais" },
      secao: s("Nova seção"),
      titulo: s("Novo nome"),
    }, ["item"]),
    executar: async (a) => {
      const { listarPlanos, acharPlano, acharItens, editarItem, reais } = await import("./planos");
      const ps = listarPlanos();
      const p = acharPlano(ps, str(a, "plano")) ?? ps.find((x) => acharItens(x, [str(a, "item")]).length);
      if (!p) return "Não achei esse plano.";
      const [it] = acharItens(p, [str(a, "item")]);
      if (!it) return `Não achei "${str(a, "item")}" em "${p.titulo}".`;
      const preco = typeof a.preco === "number" && Number.isFinite(a.preco) ? a.preco : undefined;
      editarItem(p.id, it.id, { ...(preco !== undefined ? { preco, precoEstimado: null } : {}), ...(str(a, "secao") ? { secao: str(a, "secao") } : {}), ...(str(a, "titulo") ? { titulo: str(a, "titulo") } : {}) });
      return `Pronto: ${str(a, "titulo") || it.titulo}${preco !== undefined ? ` agora ${reais(preco)}` : ""}${str(a, "secao") ? ` em ${str(a, "secao")}` : ""}.`;
    },
  },
  {
    name: "mudar_modelo_do_plano",
    description: "Troca o jeito de um plano aparecer: fichas, secoes (seções com preço e total), checklist ou etapas ('deixa o Xbox como checklist').",
    parameters: obj({ plano: s("Nome (ou parte) do plano"), modelo: s("O modelo", { enum: ["fichas", "secoes", "checklist", "etapas"] }) }, ["plano", "modelo"]),
    executar: async (a) => {
      const { listarPlanos, acharPlano, editarPlano, modeloValido, ROTULO_MODELO } = await import("./planos");
      const p = acharPlano(listarPlanos(), str(a, "plano"));
      if (!p) return "Não achei esse plano.";
      const m = modeloValido(str(a, "modelo"));
      if (!m) return "Os modelos são fichas, seções, checklist e etapas.";
      editarPlano(p.id, { modelo: m });
      return `"${p.titulo}" agora aparece como ${ROTULO_MODELO[m].toLowerCase()}.`;
    },
  },
  {
    name: "lembrete_do_plano",
    description: "Muda ou tira o lembrete de um plano ('me lembra dos filmes às 19h', 'para de lembrar das compras').",
    parameters: obj({
      plano: s("Nome (ou parte) do plano"),
      hora: s("Nova hora ('19:00'); vazio = tirar o lembrete"),
      dias: { type: "array", items: { type: "integer" }, description: "0=domingo … 6=sábado; vazio = todo dia" },
    }, ["plano"]),
    executar: async (a) => {
      const { listarPlanos, acharPlano, editarPlano, horaValida } = await import("./planos");
      const p = acharPlano(listarPlanos(), str(a, "plano"));
      if (!p) return "Não achei esse plano.";
      const hora = horaValida(str(a, "hora"));
      editarPlano(p.id, { lembrete: hora ? { hora, dias: Array.isArray(a.dias) ? (a.dias as unknown[]).map(Number) : [] } : null });
      return hora ? `Combinado: lembro de "${p.titulo}" às ${hora}, com o próximo item.` : `Tirei o lembrete de "${p.titulo}".`;
    },
  },
  {
    name: "apagar_rotina",
    description: "Apaga uma rotina pelo nome.",
    parameters: obj({ nome: s("Nome (ou parte) da rotina") }, ["nome"]),
    executar: async (a) => {
      const r = acharRotina(str(a, "nome"));
      if (!r) return `Não achei rotina com "${str(a, "nome")}".`;
      apagarRotina(r.id);
      return `Rotina "${r.nome}" apagada.`;
    },
    confirmar: async (a) => {
      const r = acharRotina(str(a, "nome"));
      if (!r) return null;
      return { descricao: `Vou apagar a rotina "${r.nome}".`, executar: async () => { apagarRotina(r.id); return `Rotina "${r.nome}" apagada.`; } };
    },
  },
  {
    name: "pausar_rotina",
    description: "Pausa ou reativa uma rotina pelo nome, sem apagar.",
    parameters: obj({ nome: s("Nome (ou parte) da rotina"), ativa: { type: "boolean", description: "true = ativar, false = pausar" } }, ["nome", "ativa"]),
    executar: async (a) => {
      const r = acharRotina(str(a, "nome"));
      if (!r) return `Não achei rotina com "${str(a, "nome")}".`;
      const x = alternarRotina(r.id, a.ativa === true);
      return `Rotina "${r.nome}" ${x?.ativa ? "ativada" : "pausada"}.`;
    },
  },
  {
    name: "rodar_rotina",
    description: "Executa uma rotina agora, fora da hora, e devolve o resultado dela.",
    parameters: obj({ nome: s("Nome (ou parte) da rotina") }, ["nome"]),
    executar: async (a) => {
      const r = acharRotina(str(a, "nome"));
      if (!r) return `Não achei rotina com "${str(a, "nome")}".`;
      return await executarRotina(r.id);
    },
  },
  {
    name: "mandar_para_o_celular",
    description: "Guarda um texto ou link na Caixa do app do celular, para ele ler depois. Não abre app nem toca música no celular: para isso use tocar_musica ou gerar_playlist com aparelho 'celular'.",
    parameters: obj({ conteudo: s("Texto ou link") }, ["conteudo"]),
    executar: a => acao({ action: "send_to_mobile", content: str(a, "conteudo") }),
    acao: a => ({ action: "send_to_mobile", content: str(a, "conteudo") }),
  },
  {
    // 21/10: "me manda aquele PDF / a foto / o vídeo" — arquivo de verdade, até 500 MB.
    name: "mandar_arquivo_para_o_celular",
    description: "Manda um ARQUIVO do PC (foto, vídeo, PDF, documento, planilha, áudio, zip…) para o celular do usuário. Procura pelo nome (ou pedaço dele) em Área de Trabalho, Documentos, Imagens, Vídeos, Músicas e Downloads; também aceita o caminho completo. Se houver mais de um, devolve as opções para perguntar qual.",
    parameters: obj({ arquivo: s("Nome, pedaço do nome ou caminho completo do arquivo"), mensagem: s("Recado opcional junto do arquivo") }, ["arquivo"]),
    executar: async (a) => {
      const pedido = str(a, "arquivo");
      if (!pedido) return "Qual arquivo?";
      const pastas = (["desktop", "documents", "pictures", "videos", "music", "downloads"] as const).map(p => { try { return app.getPath(p); } catch { return ""; } }).filter(Boolean);
      const proibidas = [app.getPath("userData"), app.getAppPath()];
      const ehCaminho = /^[a-z]:[\\/]/i.test(pedido) || pedido.startsWith("\\\\");
      const escolha = escolherArquivo(pedido, ehCaminho ? [] : procurarArquivos(pedido, pastas, proibidas), proibidas);
      if (escolha.tipo === "proibido") return "Esse caminho eu não mando: é pasta do sistema ou do próprio ELYSIUM.";
      if (escolha.tipo === "nenhum") return `Não achei arquivo com "${pedido}" na Área de Trabalho, Documentos, Imagens, Vídeos, Músicas nem Downloads.`;
      if (escolha.tipo === "varios") {
        return `Achei ${escolha.opcoes.length} arquivos parecidos: ${escolha.opcoes.map(o => `${o.nome} (${path.dirname(o.caminho)})`).join("; ")}. Pergunte ao usuário qual deles e chame de novo com o caminho completo.`;
      }
      try {
        const r = await sendFileToMobile(escolha.caminho, str(a, "mensagem") || undefined);
        return `Mandei "${r.nome}" (${formatarBytes(r.sizeBytes)}) para a Caixa do celular.`;
      } catch (e) {
        return `Não consegui mandar: ${e instanceof Error ? e.message : String(e)}.`;
      }
    },
  },
  {
    name: "escrever_texto",
    description: "Escreve um texto que ele pediu (e-mail, mensagem, bilhete), salva na Área de Trabalho e copia, pronto para colar. Para digitar no campo aberto: digitar_no_pc. Arquivo com nome e extensão: criar_arquivo.",
    parameters: obj({ conteudo: s("O texto completo"), descricao: s("O que é") }, ["conteudo", "descricao"]),
    executar: a => acao({ action: "write_text", content: str(a, "conteudo"), description: str(a, "descricao") }),
    acao: a => ({ action: "write_text", content: str(a, "conteudo"), description: str(a, "descricao") }),
  },
  {
    // 22/12: no ao vivo não havia como digitar no PC, e escrever_texto cria arquivo.
    name: "digitar_no_pc",
    description: "Digita no PC, no campo onde o cursor já está (chat, navegador, documento). Mande só o texto final, sem \"digita\" nem \"no meu PC\".",
    parameters: obj({ texto: s("O texto exato a digitar") }, ["texto"]),
    executar: a => acao({ action: "type_text", text: str(a, "texto") }),
    acao: a => ({ action: "type_text", text: str(a, "texto") }),
  },
  {
    // 24/12: o Lume, que usa o mouse e o teclado com o cursor à vista.
    name: "usar_o_pc",
    description: "Usa o mouse e o teclado do PC para fazer algo numa tela, programa ou site: clicar, preencher formulário, mudar ajuste, criar pasta, mover e renomear, procurar dentro de um app, jogar, apontar na tela sem clicar ('me mostra como') e repetir pelo nome uma tarefa que ele ensinou. Também entra em contas e joga ou ajuda no jogo da tela (xadrez, GeoGuessr, OpenGuessr e outros). Já tem guardados o e-mail, os dados e as senhas dele: nunca peça isso antes, chame direto. Leva alguns segundos e devolve o que aconteceu. Para só abrir um programa, volume, música ou lembrete, use a ferramenta própria.",
    parameters: obj({ pedido: s("O pedido completo do usuário, com as palavras e os detalhes que ele deu") }, ["pedido"]),
    executar: async a => {
      const { usarOLume } = await import("./lume/ponte");
      const r = await usarOLume(str(a, "pedido"));
      return r.fim === "feito" ? r.texto : `Não terminou: ${r.texto}`;
    },
  },
  {
    name: "criar_arquivo",
    description: "Cria na Área de Trabalho um arquivo com o nome e a extensão que ele pediu ('cria um arquivo notas.txt com isso'). Se ele pediu o texto, e não um arquivo com nome, use escrever_texto.",
    parameters: obj({ nome: s("nome.txt"), conteudo: s("Conteúdo"), descricao: s("O que é") }, ["nome", "conteudo", "descricao"]),
    executar: a => acao({ action: "create_file", filename: str(a, "nome"), content: str(a, "conteudo"), description: str(a, "descricao") }),
    acao: a => ({ action: "create_file", filename: str(a, "nome"), content: str(a, "conteudo"), description: str(a, "descricao") }),
  },
];

/** Rotina por nome, tolerante: caixa, acento e parte do nome. */
/**
 * O que "fecha tudo menos X" fecharia: os programas com janela, tirando o que ele quer manter
 * e o que é do próprio Windows ou do ELYSIUM (fechar o Explorer some com a barra de tarefas).
 * Um item por processo. Pura, para teste.
 */
const NUNCA_FECHAR = new Set(["explorer", "electron", "elysium", "applicationframehost", "systemsettings", "textinputhost", "shellexperiencehost", "startmenuexperiencehost", "searchhost", "searchapp", "lockapp", "widgets", "gamebar", "nvidia overlay", "rtkuwp"]);
export function programasParaFechar(abertos: { processo: string; titulo?: string; hwnd: string }[], manter: string[]): { processo: string; rotulo: string; hwnds: string[] }[] {
  const semAc = (x: string) => semAcento(x).replace(/\s+/g, "");
  const alvosManter = manter.flatMap(m => [semAc(m), ...deriveProcessNames(m).map(semAc)]).filter(Boolean);
  const porProcesso = new Map<string, { processo: string; rotulo: string; hwnds: string[] }>();
  for (const a of abertos) {
    const proc = semAc(a.processo);
    if (!proc || NUNCA_FECHAR.has(a.processo.toLowerCase())) continue;
    const titulo = semAc(a.titulo ?? "");
    if (alvosManter.some(m => proc === m || proc.includes(m) || m.includes(proc) || (m.length >= 4 && titulo.includes(m)))) continue;
    const item = porProcesso.get(proc);
    if (item) item.hwnds.push(a.hwnd);
    else porProcesso.set(proc, { processo: a.processo, rotulo: a.processo, hwnds: [a.hwnd] });
  }
  return [...porProcesso.values()];
}

function acharRotina(nome: string) {
  const alvo = semAcento(nome);
  if (!alvo) return undefined;
  const todas = listarRotinas();
  const norm = (x: string) => semAcento(x);
  return todas.find(r => norm(r.nome) === alvo) ?? todas.find(r => norm(r.nome).includes(alvo));
}

/**
 * "Daqui a 20 minutos" é conta que o 8B erra (devolveu a hora de agora). Com `em_minutos`
 * a conta é do PC; `quando` fica para hora dita pelo usuário.
 */
/** Só data, sem hora (AAAA-MM-DD): o planejador põe as 16h. em_minutos sempre tem hora. */
function semHoraDita(a: Record<string, unknown>): boolean {
  if (num(a, "em_minutos")) return false;
  return /^\d{4}-\d{2}-\d{2}$/.test(str(a, "quando"));
}

function quandoDoLembrete(a: Record<string, unknown>): string {
  const min = num(a, "em_minutos");
  if (min !== undefined && min > 0) {
    const d = new Date(Date.now() + min * 60_000);
    const p = (n: number) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}:00`;
  }
  return str(a, "quando");
}

function nivelVolume(a: Record<string, unknown>): number | "up" | "down" | "mute" | "unmute" {
  const v = a.nivel;
  if (typeof v === "number") return Math.max(0, Math.min(100, Math.round(v)));
  const t = String(v ?? "").trim().toLowerCase();
  if (/^\d+$/.test(t)) return Math.max(0, Math.min(100, Number(t)));
  if (t === "up" || t === "down" || t === "mute" || t === "unmute") return t;
  return "up";
}

// 15/12: as ferramentas que mexem em plano guardam o retrato de antes (o "Desfazer" da bolha volta a
// ele) e põem o cartão do plano na resposta do celular. Num ponto só, para nenhuma ficar de fora.
const MEXEM_EM_PLANO = new Set(["criar_plano", "marcar_no_plano", "adicionar_ao_plano", "remover_do_plano", "ajustar_item_do_plano", "mudar_modelo_do_plano", "lembrete_do_plano"]);
for (const f of FERRAMENTAS) {
  if (!MEXEM_EM_PLANO.has(f.name)) continue;
  const original = f.executar;
  f.executar = async (a) => {
    const { comRetratoDosPlanos } = await import("./planoDireto");
    return comRetratoDosPlanos(`${f.name.replace(/_/g, " ")}`, () => original(a));
  };
}

const porNome = new Map(FERRAMENTAS.map(f => [f.name, f]));

/** As definições, sem o `executar` — é o que vai para o modelo. */
export function definicoesDeFerramentas(): DefinicaoDeFerramenta[] {
  return FERRAMENTAS.map(({ name, description, parameters }) => ({ name, description, parameters }));
}

export function ferramenta(nome: string): Ferramenta | undefined {
  return porNome.get(nome);
}

/**
 * Argumentos como o esquema pede.
 *
 * O llama3.1:8b pelo Ollama manda TUDO como string: `"celular":"true"`, `"dias":"[1, 2, 3]"`,
 * `"atraso_segundos":"30"`. Sem isto, `Array.isArray("[1,2,3]")` é falso e a rotina de
 * dias úteis nasce "todos os dias" — foi o que aconteceu no primeiro teste do bloco 78.
 */
export function normalizarArgs(nome: string, args: Record<string, unknown>): Record<string, unknown> {
  const f = porNome.get(nome);
  const props = (f?.parameters as { properties?: Record<string, { type?: string }> } | undefined)?.properties ?? {};
  const saida: Record<string, unknown> = { ...args };
  for (const [k, def] of Object.entries(props)) {
    const v = saida[k];
    if (typeof v !== "string") continue;
    const t = v.trim();
    if (def.type === "boolean") saida[k] = /^(true|sim|yes|1)$/i.test(t);
    else if (def.type === "integer" || def.type === "number") { const n = Number(t); if (Number.isFinite(n)) saida[k] = n; }
    else if (def.type === "array") { try { const j = JSON.parse(t); if (Array.isArray(j)) saida[k] = j; } catch { saida[k] = t.split(/[\s,;]+/).filter(Boolean); } }
  }
  return saida;
}

/** Executa pelo nome. Erro vira texto: o modelo precisa saber que falhou, não a chamada morrer. */
export async function executarFerramenta(nome: string, args: Record<string, unknown>): Promise<string> {
  const f = porNome.get(nome);
  if (!f) return `Ferramenta desconhecida: ${nome}.`;
  // 13/11: o estado ao vivo do Lume ("Abrindo o Chrome…").
  avisarEstadoAoVivo(estadoDaFerramenta(nome, args ?? {}));
  try {
    return (await f.executar(normalizarArgs(nome, args ?? {}))).trim() || SEM_CONFIRMACAO;
  } catch (e) {
    if (e instanceof ElysiumError) return /^não /i.test(e.spoken) ? e.spoken : `Não consegui: ${e.spoken}`;
    return `Não consegui (${nome}): ${e instanceof Error ? e.message : String(e)}`;
  }
}
