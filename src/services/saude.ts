import { getApiKey, getConfig, getGeminiKey } from "../main/config";
import { inicioAutomaticoConfere, sincronizarInicioAutomatico } from "../main/autoLaunch";
import { baseDoOllama, momentoDoUltimoLimiteGroq, ollamaDisponivel } from "./llm";
import { garantirOllama } from "./ollamaVivo";
import { estadoAtualizacao, EstadoAtualizacao } from "./atualizacao";
import { discoCritico } from "../actions/armazenamento";
import { DiskEntry, getDashboardTelemetry } from "../actions/systemInfo";
import { listarAparelhos } from "./aparelhos";
import { clientesConectados, estadoDoServidor } from "./server";
import { abrirTailscale, EstadoTailscale, estadoTailscale } from "./tailscale";
import { app, shell } from "electron";
import { lerSaidaDeSom, problemaDeSom, ultimaSaidaDeSom, type SaidaDeSom } from "./saidaDeSom";
import * as fs from "node:fs";
import * as path from "node:path";

/**
 * "Saúde do ELYSIUM" (fase 12) — um card que diz o que está quebrado antes de o dono
 * descobrir falando com o assistente.
 *
 * Nasceu de três falhas silenciosas achadas numa noite só: o Ollama parado (todo pedido caía
 * na Groq e batia no limite → "não entendi"), a lista de jogos que nunca entrou no build, e
 * o Windows subindo uma cópia velha no boot. Nenhuma aparecia na tela. Cada item diz o que
 * viu e, quando dá, oferece o conserto num clique.
 *
 * `avaliarSaude` é pura (fatos → itens) para ser testada; `verificarSaude` junta os fatos.
 */

export type Nivel = "ok" | "aviso" | "erro";

export interface ItemSaude {
  id: string;
  titulo: string;
  nivel: Nivel;
  detalhe: string;
  /** "consertar" chama `consertarSaude(valor)`; "painel" abre um painel da aba PC; "rpc" chama o método. */
  conserto?: { rotulo: string; tipo: "consertar" | "painel" | "rpc"; valor: string };
}

export interface FatosSaude {
  cerebroLocal: boolean;
  ollama: { ok: boolean; detalhe: string };
  modeloLocal: string;
  groqChave: boolean;
  /** Minutos desde o último 429 da Groq, ou null se não houve nesta sessão. */
  groqLimiteHaMin: number | null;
  inicioDesejado: boolean;
  inicio: { ok: boolean; detalhe: string };
  atualizacao: EstadoAtualizacao;
  discos: DiskEntry[];
  celularConectado: boolean;
  /** Última vez que o app do celular falou com o PC (ms), ou null se nunca. */
  celularVistoEm: number | null;
  /** Último backup das chaves de assinatura (scripts/backup-chaves.ps1), ou null se nunca. */
  backupChavesEm: number | null;
  /** Bloco 122. Ausente = não deu para ler (teste antigo, sem Tailscale). */
  tailscale?: EstadoTailscale;
  /** Bloco 127. Ausente = teste antigo; o servidor é tratado como de pé. */
  servidor?: { ouvindo: boolean; erro: string | null };
  /** 26/12: dados que estavam estragados na abertura e o que foi feito. Ausente = tudo inteiro. */
  dados?: string;
  /** Fase 19: para onde vai o som (a voz da Ely). Ausente = não deu para ler. */
  som?: SaidaDeSom | null;
  /** 27/11: o cérebro Hermes. Ausente = desligado em Ajustes ou teste antigo. */
  hermes?: { estado: string; erro: string | null; modelo: string | null; semCota: boolean };
  /** 27/11: o Gemini (cérebro, voz, telas e pesquisa). Ausente = sem chave. */
  gemini?: { semCotaEmTodos: boolean };
  /** 27/11: o modelo de visão local (olhos da Ely). Ausente = não deu para ler. */
  visaoLocal?: { ok: boolean; detalhe: string };
  agora: number;
}

/** Número à brasileira: 24,8 e não 24.8. */
const br = (n: number) => String(n).replace(".", ",");

function haQuanto(ms: number): string {
  const min = Math.round(ms / 60000);
  if (min < 60) return `${min} min`;
  const h = Math.round(min / 60);
  return h < 48 ? `${h} h` : `${Math.round(h / 24)} dias`;
}

export function avaliarSaude(f: FatosSaude): ItemSaude[] {
  const itens: ItemSaude[] = [];

  // Cérebro local
  if (f.cerebroLocal) {
    if (f.ollama.ok) itens.push({ id: "cerebro", titulo: "Cérebro local", nivel: "ok", detalhe: `${f.modeloLocal} pronto no Ollama` });
    else if (/não foi baixado/.test(f.ollama.detalhe)) itens.push({ id: "cerebro", titulo: "Cérebro local", nivel: "erro", detalhe: f.ollama.detalhe });
    // 08/12: o Ollama parado é escolha do dono (ele liga pelo celular quando quer), não defeito.
    else itens.push({ id: "cerebro", titulo: "Cérebro local", nivel: "aviso", detalhe: "o Ollama está desligado — a Ely usa a nuvem; ligue quando quiser", conserto: { rotulo: "Ligar o Ollama", tipo: "consertar", valor: "ollama" } });
  } else {
    itens.push({ id: "cerebro", titulo: "Cérebro", nivel: "ok", detalhe: "na nuvem (Groq), por escolha em Ajustes" });
  }

  // 27/11: o Hermes, o Gemini e os olhos locais. Antes o Hermes reiniciava o dia todo por cota e o
  // modelo local sumiu do Ollama sem ninguém saber — o card não olhava nenhum dos dois.
  if (f.hermes) {
    const h = f.hermes;
    if (h.estado === "sem-hermes") itens.push({ id: "hermes", titulo: "Hermes", nivel: "erro", detalhe: "não está instalado — a Ely responde pelo cérebro de reserva" });
    else if (h.estado === "erro") itens.push({ id: "hermes", titulo: "Hermes", nivel: "erro", detalhe: `fora do ar (${h.erro ?? "erro"}) — tentando subir de novo; até lá, a reserva responde` });
    else if (h.semCota) itens.push({ id: "hermes", titulo: "Hermes", nivel: "aviso", detalhe: `${h.modelo ?? "o modelo"} sem cota hoje — respondendo pela fila de reserva` });
    else itens.push({ id: "hermes", titulo: "Hermes", nivel: "ok", detalhe: h.estado === "pronto" ? `pronto${h.modelo ? ` (${h.modelo})` : ""}` : h.estado });
  }
  if (f.gemini?.semCotaEmTodos) itens.push({ id: "gemini", titulo: "Gemini", nivel: "aviso", detalhe: "cota grátis do dia acabou em todos os modelos — voz, telas e pesquisa vão pelas reservas até a virada" });
  if (f.visaoLocal && !f.visaoLocal.ok) itens.push({ id: "visao", titulo: "Olhos locais", nivel: "aviso", detalhe: `${f.visaoLocal.detalhe} — a Ely olha a tela só pelo Gemini` });

  // Groq: visão, busca e transcrição dependem dela mesmo com o cérebro local.
  if (!f.groqChave) itens.push({ id: "groq", titulo: "Groq", nivel: "erro", detalhe: "sem chave — voz, visão e busca na web param" });
  else if (f.groqLimiteHaMin !== null && f.groqLimiteHaMin < 10) itens.push({ id: "groq", titulo: "Groq", nivel: "aviso", detalhe: `bateu no limite por minuto há ${Math.max(1, Math.round(f.groqLimiteHaMin))} min` });
  else itens.push({ id: "groq", titulo: "Groq", nivel: "ok", detalhe: "chave presente" });

  // Início com o Windows
  if (f.inicioDesejado) {
    itens.push(f.inicio.ok
      ? { id: "inicio", titulo: "Início com o Windows", nivel: "ok", detalhe: f.inicio.detalhe }
      : { id: "inicio", titulo: "Início com o Windows", nivel: "erro", detalhe: f.inicio.detalhe, conserto: { rotulo: "Corrigir", tipo: "consertar", valor: "inicio" } });
  }

  // Versão
  const a = f.atualizacao;
  if (a.desktop?.pronto) itens.push({ id: "versao", titulo: "Versão", nivel: "aviso", detalhe: `a ${a.desktop.versao} está baixada (você está na ${a.atual})`, conserto: { rotulo: "Instalar", tipo: "rpc", valor: "update.install" } });
  else if (a.desktop) itens.push({ id: "versao", titulo: "Versão", nivel: "ok", detalhe: `baixando a ${a.desktop.versao}… ${Math.round(a.desktop.progresso * 100)}%` });
  else if (a.semToken) itens.push({ id: "versao", titulo: "Versão", nivel: "aviso", detalhe: `${a.atual}; sem acesso às releases (token do GitHub em Ajustes → Sobre)` });
  else if (a.erro) itens.push({ id: "versao", titulo: "Versão", nivel: /assinatura/.test(a.erro) ? "erro" : "aviso", detalhe: `${a.atual}; a última verificação falhou: ${a.erro}` });
  else itens.push({ id: "versao", titulo: "Versão", nivel: "ok", detalhe: `${a.atual}, a mais nova` });

  // Disco: crítico (≥ 95% ou < 10 GB, o mesmo do vigia) é erro; a partir de 88% (o limite
  // da sugestão da Início) é aviso. "Espaço de sobra" com o C: em 94% seria mentira.
  const critico = discoCritico(f.discos);
  const cheio = critico ?? f.discos.find(x => x.totalGB > 0 && x.usedPct >= 88) ?? null;
  const verDisco = { rotulo: "Ver o que ocupa", tipo: "painel" as const, valor: "armazenamento" };
  if (cheio) itens.push({ id: "disco", titulo: `Disco ${cheio.name}`, nivel: critico ? "erro" : "aviso", detalhe: `${br(cheio.freeGB)} GB livres (${br(cheio.usedPct)}% usado)`, conserto: verDisco });
  else if (f.discos.length) {
    const c = f.discos.find(x => /^c/i.test(x.name)) ?? f.discos[0];
    itens.push({ id: "disco", titulo: "Discos", nivel: "ok", detalhe: `${c.name}: ${br(c.freeGB)} GB livres` });
  }

  // Servidor do celular (bloco 127): sem ele nada do celular funciona — vem antes do resto.
  if (f.servidor && !f.servidor.ouvindo) {
    itens.push({ id: "servidor", titulo: "Conexão com o celular", nivel: "erro", detalhe: `${f.servidor.erro ?? "o servidor não subiu"} — o celular não alcança este PC. Feche o outro programa (ou um ELYSIUM de desenvolvimento aberto); tento de novo a cada 30 s` });
  }

  if (f.dados) itens.push({ id: "dados", titulo: "Seus dados", nivel: "aviso", detalhe: f.dados });

  // Celular
  if (f.celularConectado) itens.push({ id: "celular", titulo: "Celular", nivel: "ok", detalhe: "conectado agora" });
  else if (f.celularVistoEm === null) itens.push({ id: "celular", titulo: "Celular", nivel: "aviso", detalhe: "nunca falou com este PC — pareie pelo QR (orbe da Início)" });
  else {
    const ha = f.agora - f.celularVistoEm;
    itens.push({ id: "celular", titulo: "Celular", nivel: ha > 3 * 86_400_000 ? "aviso" : "ok", detalhe: `visto há ${haQuanto(ha)}` });
  }

  // Tailscale (bloco 122): o caminho de fora de casa. Só fala quando ele existe.
  const ts = f.tailscale;
  if (ts?.instalado) {
    if (!ts.rodando) itens.push({ id: "tailscale", titulo: "Tailscale", nivel: "aviso", detalhe: "parado no PC — fora de casa o celular não alcança", conserto: { rotulo: "Abrir o Tailscale", tipo: "consertar", valor: "tailscale" } });
    else {
      const desligados = ts.celulares.filter(c => !c.online);
      if (ts.celulares.length && desligados.length === ts.celulares.length) {
        const c = desligados[0];
        itens.push({ id: "tailscale", titulo: "Tailscale", nivel: "aviso", detalhe: `o ${c.nome} está desligado no Tailscale${c.vistoEm ? ` (visto há ${haQuanto(f.agora - c.vistoEm)})` : ""} — fora de casa ele não alcança o PC. No celular: abrir o Tailscale e tirar a economia de bateria dele` });
      } else {
        itens.push({ id: "tailscale", titulo: "Tailscale", nivel: "ok", detalhe: `ligado${ts.ip ? ` (${ts.ip})` : ""}${ts.celulares.some(c => c.online) ? ", celular conectado" : ""}` });
      }
    }
  }

  // Som (fase 19): o "a Ely não fala" de 08/10 era a saída padrão num alto-falante virtual
  // do Steam. Antes só a notificação do Windows e o celular avisavam; o card não dizia nada.
  if (f.som) {
    const problema = problemaDeSom(f.som);
    if (problema) itens.push({ id: "som", titulo: "Som", nivel: "aviso", detalhe: problema, conserto: { rotulo: "Abrir o som do Windows", tipo: "consertar", valor: "som" } });
    else itens.push({ id: "som", titulo: "Som", nivel: "ok", detalhe: `${f.som.nome} · ${f.som.volume}%` });
  }

  // Chaves de assinatura (bloco 113): sem cópia, nenhum APK novo instala por cima do atual.
  const SEIS_MESES = 180 * 86_400_000;
  const script = "rode scripts\\backup-chaves.ps1 para um pendrive e uma nuvem";
  if (f.backupChavesEm === null) itens.push({ id: "chaves", titulo: "Chaves de assinatura", nivel: "aviso", detalhe: `sem backup — ${script}` });
  else if (f.agora - f.backupChavesEm > SEIS_MESES) itens.push({ id: "chaves", titulo: "Chaves de assinatura", nivel: "aviso", detalhe: `último backup há ${haQuanto(f.agora - f.backupChavesEm)} — ${script}` });
  else itens.push({ id: "chaves", titulo: "Chaves de assinatura", nivel: "ok", detalhe: `backup há ${haQuanto(f.agora - f.backupChavesEm)}` });

  return itens;
}

let dadosEstragados: string | undefined;
/** O recado do conserto na abertura (jsonFirme.ts): fica no card até o app fechar. */
export function definirDadosEstragados(corpo: string): void { dadosEstragados = corpo; }

function lerBackupChaves(): number | null {
  try {
    const r = JSON.parse(fs.readFileSync(path.join(app.getPath("userData"), "backup-chaves.json"), "utf8")) as { em?: number };
    return typeof r.em === "number" ? r.em : null;
  } catch { return null; }
}

/**
 * 27/11: quais problemas avisar agora, sem o dono abrir o card. Só "erro", e só quando ele aparece
 * em duas checagens seguidas (um Hermes reiniciando por 30 s não vira aviso). Devolve os itens a
 * avisar e a contagem nova (quem sarou sai dela e pode avisar de novo se voltar). Pura.
 */
export function problemasParaAvisar(itens: ItemSaude[], seguidas: Map<string, number>): { avisar: ItemSaude[]; seguidas: Map<string, number> } {
  // 20/12: o disco tem aviso próprio (vigiarDisco, no máximo 1 por dia) — aqui avisava de novo como "quebra".
  // Histerese: depois de avisado, o item só "sara" após SARAR checagens seguidas sem erro (~1 h);
  // antes disso, se voltar, não avisa de novo (contagem negativa = sarando).
  const erros = new Set(itens.filter((i) => i.nivel === "erro" && i.id !== "disco").map((i) => i.id));
  const nova = new Map<string, number>();
  const avisar: ItemSaude[] = [];
  for (const i of itens) {
    if (!erros.has(i.id) || nova.has(i.id)) continue;
    const antes = seguidas.get(i.id) ?? 0;
    const n = antes < 0 ? 3 : antes + 1;
    nova.set(i.id, n);
    if (n === 2) avisar.push(i);
  }
  for (const [id, n] of seguidas) {
    if (erros.has(id)) continue;
    if (n >= 2) nova.set(id, -1);
    else if (n < 0 && n > -SARAR) nova.set(id, n - 1);
  }
  return { avisar, seguidas: nova };
}

/** Checagens seguidas sem erro (de 10 em 10 min) para um problema já avisado poder avisar de novo. */
const SARAR = 6;

/** 20/12: o aviso de cada problema diz o que aconteceu e o que fazer — nunca "Algo quebrou". Pura. */
export function textoDoAviso(i: Pick<ItemSaude, "id" | "titulo" | "detalhe">): { titulo: string; corpo: string } {
  const t: Record<string, string> = {
    hermes: "A Ely está respondendo pela reserva",
    cerebro: "O cérebro local não está pronto",
    groq: "Falta a chave do Groq",
    inicio: "O ELYSIUM não vai abrir com o Windows",
    servidor: "O celular não alcança o PC",
    versao: "A atualização do PC falhou",
  };
  const corpo = i.detalhe.charAt(0).toUpperCase() + i.detalhe.slice(1);
  return { titulo: t[i.id] ?? `Atenção: ${i.titulo}`, corpo: /[.!?]$/.test(corpo) ? corpo : `${corpo}.` };
}

export async function verificarSaude(): Promise<ItemSaude[]> {
  const cfg = getConfig();
  // 24/10: com a chave do Gemini o "local" roda no Gemini; o Ollama só importa como reserva ligada.
  const cerebroLocal = (cfg.routerProvider === "ollama" || cfg.chatProvider !== "groq") && (!getGeminiKey() || !!cfg.ollamaReserva);
  const [ollama, inicio, discos, tailscale, som] = await Promise.all([
    cerebroLocal ? ollamaDisponivel(cfg.ollamaRouterModel) : Promise.resolve({ ok: true, detalhe: "" }),
    inicioAutomaticoConfere().catch(() => ({ ok: true, detalhe: "não consegui ler o Registro" })),
    getDashboardTelemetry().then(t => t.disks ?? []).catch(() => [] as DiskEntry[]),
    // Bloco 128: só quando o dono quer acompanhar o acesso de fora (Ajustes).
    cfg.acessoRemotoNaSaude ? estadoTailscale().catch(() => undefined) : Promise.resolve(undefined),
    // A leitura que o main faz a cada 3 min; sem ela ainda, lê agora (~1 s).
    ultimaSaidaDeSom() ? Promise.resolve(ultimaSaidaDeSom()) : lerSaidaDeSom().catch(() => null),
  ]);
  const limite = momentoDoUltimoLimiteGroq();
  // 27/11: o Hermes, o Gemini e o modelo de visão local (import tardio: o cérebro puxa o Electron).
  const { estadoHermes } = await import("./hermes/cerebro");
  const { hermesSemCota, cotaEsgotada } = await import("./cotaGemini");
  const h = estadoHermes();
  const chaveGemini = getGeminiKey();
  let semCotaEmTodos = false;
  if (chaveGemini) {
    const { modelosGemini } = await import("./gemini");
    const m = await modelosGemini(chaveGemini).catch(() => null);
    semCotaEmTodos = !!m && [...m.flash, ...m.lite].every((x) => cotaEsgotada(x) || hermesSemCota(x));
  }
  const { MODELO_VISAO_LOCAL } = await import("./olhos");
  const visaoLocal = await ollamaDisponivel(MODELO_VISAO_LOCAL).catch(() => undefined);
  const celular = listarAparelhos().filter(a => /ELYSIUM-M/.test(a.cliente) && a.pedidos > 0);
  return avaliarSaude({
    cerebroLocal,
    ollama,
    modeloLocal: cfg.ollamaRouterModel,
    groqChave: Boolean(getApiKey()),
    groqLimiteHaMin: limite ? (Date.now() - limite) / 60000 : null,
    inicioDesejado: cfg.autoLaunch !== false,
    inicio,
    atualizacao: estadoAtualizacao(),
    discos,
    celularConectado: clientesConectados() > 0,
    celularVistoEm: celular.length ? Math.max(...celular.map(a => a.ultimaVez)) : null,
    backupChavesEm: lerBackupChaves(),
    tailscale,
    servidor: estadoDoServidor(),
    dados: dadosEstragados,
    som,
    hermes: h.ligado ? { estado: h.estado, erro: h.erro, modelo: cfg.geminiModelo || h.modelo, semCota: hermesSemCota(cfg.geminiModelo) } : undefined,
    gemini: chaveGemini ? { semCotaEmTodos } : undefined,
    // Ollama parado já aparece no item do cérebro; aqui só o modelo que sumiu.
    visaoLocal: visaoLocal && /não foi baixado/.test(visaoLocal.detalhe) ? visaoLocal : undefined,
    agora: Date.now(),
  });
}

/** Os consertos de um clique. Devolve a frase do que aconteceu. */
export async function consertarSaude(item: string): Promise<string> {
  if (item === "ollama") {
    return (await garantirOllama(baseDoOllama(), true)) ? "O Ollama está de pé." : "Não consegui subir o Ollama — abra-o pelo menu Iniciar.";
  }
  if (item === "som") {
    // Trocar a saída é configuração do Windows: o app só abre a tela certa.
    await shell.openExternal("ms-settings:sound");
    return "Abri as configurações de som — escolha o alto-falante certo em Saída.";
  }
  if (item === "tailscale") {
    return (await abrirTailscale()) ? "Abri o Tailscale; entre na conta se ele pedir." : "Não achei o Tailscale instalado neste PC.";
  }
  if (item === "ponte") {
    const { estadoDaPonte, ligarPonte } = await import("./ponte");
    ligarPonte(true);
    for (let i = 0; i < 20 && !estadoDaPonte().conectada; i++) await new Promise((ok) => setTimeout(ok, 400));
    return estadoDaPonte().conectada ? "Ponte conectada." : "A ponte ainda não respondeu; ela segue tentando sozinha.";
  }
  if (item === "inicio") {
    await sincronizarInicioAutomatico(true);
    const r = await inicioAutomaticoConfere();
    return r.ok ? "Pronto: o Windows vai subir esta versão." : `Não consegui corrigir: ${r.detalhe}`;
  }
  throw new Error(`não sei consertar "${item}"`);
}
