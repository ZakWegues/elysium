import { lugarDireto } from "./navegador";
import type { EstadoDoLume } from "../../main/lume";
import { pacotesNaLoja } from "../acharApp";
import { dicaDaQueixa, gestoDeJanela, soAQueixa, paginaDeAjustes, telaDoAjuste } from "./janelas";
import { siteConhecido } from "../../actions/sites";
import { nomeConhecido } from "./partes";
import type { Atalho, Fim, Maos, Passo } from "./tipos";

/**
 * As mãos no celular (24/12): o motor é o mesmo do PC, com as mesmas travas, e quem toca na tela é o
 * serviço de acessibilidade do app. O celular vem buscar as ordens (`lume.celular`) e traz as
 * respostas; nada é empurrado para ele, e se ele some a tarefa para.
 */
export interface Ordem { n: number; cmd: string; dados: Record<string, unknown> }
export interface Resposta { n: number; ok?: unknown; erro?: string; parado?: string }
export interface Entrega { cmds: Ordem[]; estado: Pick<EstadoDoLume, "agora" | "pergunta" | "opcoes" | "confirma">; fim: Fim | null }

const SUMIU = 40_000;

/** Quem parou, dito pelo celular, para o registro. Só estes: texto de fora não entra lá. Pura. */
export const motivoDoCelular = (x: unknown): string => (x == null || x === "" ? "" : ["botao", "toque", "tela", "permissao", "rede"].includes(String(x)) ? String(x) : "desconhecido");

export class MaosDoCelular implements Maos {
  motivo = "";
  readonly id = `c${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
  private n = 0;
  /** Sem resposta ainda: vão de novo em cada visita, porque a rede pode ter perdido a entrega (o celular não repete a que já fez). */
  private abertas = new Map<number, { ordem: Ordem; sim: (v: unknown) => void; nao: (e: Error) => void }>();
  private acordar: (() => void) | null = null;
  private visto = Date.now();
  private novidade = false;
  private fechada = false;
  /** Já fez uma ordem; mandaram parar daqui; quando a primeira foi recusada. */
  private comecou = false; private parando = false; private recusada = 0;

  pedir<T = Record<string, unknown>>(cmd: string, dados: Record<string, unknown> = {}): Promise<T> {
    if (this.fechada) return Promise.reject(new Error("o celular desligou"));
    if (cmd === "parar") this.parando = true;
    return new Promise<T>((sim, nao) => {
      const n = ++this.n;
      this.abertas.set(n, { ordem: { n, cmd, dados }, sim: sim as (v: unknown) => void, nao });
      this.acordar?.();
    });
  }
  /** O andamento mudou: o celular fica sabendo na hora. */
  avisar(): void { this.novidade = true; this.acordar?.(); }
  /** O celular parou de vir buscar (sem rede, app fechado). */
  get sumiu(): boolean { return Date.now() - this.visto > SUMIU; }

  /** Uma visita do celular: entrega o que ele fez e leva o que falta. Sem nada novo, espera um pouco. */
  async visita(respostas: Resposta[], ler: () => Omit<Entrega, "cmds">, espera = 10_000): Promise<Entrega> {
    this.visto = Date.now();
    for (const r of respostas) {
      const a = this.abertas.get(r.n); if (!a) continue;
      this.abertas.delete(r.n);
      // O "parado" da tarefa anterior pode ainda estar guardado lá quando chega a primeira ordem (25/12): tenta
      // de novo por 2 s. Parar de verdade avisa por outro caminho e vale na hora.
      if (r.parado && !this.comecou && !this.parando && !this.fechada && Date.now() - (this.recusada ||= Date.now()) < 2000) {
        const n = ++this.n; setTimeout(() => { if (this.fechada || this.parando) { a.nao(Object.assign(new Error("parado"), { parado: "parar" })); return; } this.abertas.set(n, { ...a, ordem: { ...a.ordem, n } }); this.acordar?.(); }, 150);
        continue;
      }
      if (!r.erro) this.comecou = true;
      if (r.erro) a.nao(Object.assign(new Error(String(r.erro).slice(0, 200)), r.parado ? { parado: r.parado } : {})); else a.sim(r.ok ?? {});
    }
    this.acordar?.(); // uma visita antiga que ficou presa vai embora de mãos vazias
    if (!this.abertas.size && !this.novidade && !ler().fim) {
      await new Promise<void>((ok) => {
        const t = setTimeout(() => fim(), espera);
        const fim = () => { clearTimeout(t); if (this.acordar === fim) this.acordar = null; ok(); };
        this.acordar = fim;
      });
    }
    this.visto = Date.now(); this.novidade = false;
    return { cmds: [...this.abertas.values()].map((a) => a.ordem), ...ler() };
  }
  fechar(): void {
    this.fechada = true;
    for (const a of this.abertas.values()) a.nao(Object.assign(new Error("parado"), { parado: "parar" }));
    this.abertas.clear(); this.acordar?.();
  }
}

const norm = (t: string) => t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
/** O pedido sem o "no celular", que aqui já se sabe. Pura. */
export const semDizerCelular = (t: string): string => t.replace(/\s*\b(?:aqui )?(?:no|do|pelo|neste|nesse|deste) (?:meu )?(?:celular|telefone|aparelho)\b/gi, "").replace(/\s+/g, " ").trim();

/** "Abre o WhatsApp", e só isso: vai direto, sem pensar. Pura. */
export function soAbrir(pedido: string): string {
  const t = semDizerCelular(pedido).replace(/[.!?]+$/, ""), m = /^(?:(?:ei|oi|lume|por favor|pode|agora),? )*(?:abre|abra|abrir|entra n[oa]|entre n[oa]|(?:volta|vai) (?:n[oa]|pr[oa]|para [oa])) (?:para mim |pra mim )?(?:(?:o|a|os|as) )?(?:(?:app|aplicativo) (?:do|da|de)? ?)?([^,;:]{2,40})$/i.exec(t);
  return m && m[1].trim().split(/\s+/).length <= 4 && !/\b(e|depois|para|pra|com|que|proxim\w+|conversa|aba|pagina|site|perfil|configurac\w+ d\w)\b/.test(norm(m[1])) ? m[1].trim() : "";
}

/** Toque que o PC não conhece e custa caro ou incomoda alguém: ligar para uma pessoa. Pura. */
export function perigoNoCelular(p: Passo, nomeNoPonto: string): string {
  if (!p.acao.startsWith("clicar")) return "";
  const n = norm(nomeNoPonto || p.alvo || "");
  // "Ligar o Wi-Fi" é uma chave, não uma chamada.
  return /^(ligar|chamar|call)( para\b.*| agora)?$|\b(chamada|ligacao|video ?chamada|voice call|video call)\b/.test(n) ? `Tocar em "${(nomeNoPonto || p.alvo || "").slice(0, 60)}", que pode ligar para alguém` : "";
}

/** O que o próprio Android faz na hora, sem foto nem cérebro (24/12). */
const GESTOS: [RegExp, string, string][] = [
  [/^(?:volt\w*(?: (?:uma tela|uma vez|a tela))?|apert\w* (?:o |em )?(?:botao )?(?:de )?voltar)$/, "voltar", "Voltei."],
  [/^(?:(?:vai|ir|volt\w*|abr\w*) )?(?:pra |para a |para o |pro |a |o )?(?:tela inicial|tela de inicio|inicio do celular|home)$|^volt\w* (?:pro|para o|ao) inicio$|^(?:minimiz\w*(?: (?:tudo|(?:o|a) [a-z0-9 ]{2,25}))?|(?:fech\w*|sai|sair) (?:o|do|desse|deste|esse) (?:app|aplicativo))$/, "inicio", "Fui para a tela inicial."],
  [/^(?:abr\w*|mostr\w*|ve) (?:os |as )?(?:(?:apps |aplicativos )?recentes|(?:apps|aplicativos) abertos)$/, "recentes", "Abri os apps recentes."],
  [/^(?:abr\w*|mostr\w*|pux\w*|a?baix\w*|desc\w*) (?:a |as |minhas )?(?:barra de |central de )?notificac(?:ao|oes)$/, "notificacoes", "Abri as notificações."],
  [/^(?:abr\w*|mostr\w*|pux\w*|abaix\w*) (?:os |as |a )?(?:(?:ajustes|atalhos|configuracoes|controles) rapid[oa]s|central de controle)$/, "rapidos", "Abri os atalhos rápidos."],
  [/^(?:tir\w*|faz|bat\w*) (?:um |o |uma )?(?:print|screenshot|captura)(?: (?:da|dessa|desta) tela)?$|^print\w*(?: (?:a|essa|esta) tela| isso)?$/, "print", "Tirei o print: está nas suas fotos."],
  [/^(?:bloque\w*|tranc\w*|apag\w*) (?:a )?tela$|^(?:bloque\w*|tranc\w*|trav\w*) (?:o )?(?:celular|telefone|tela)$/, "bloquear", "Bloqueei a tela."],
  [/^(?:lig\w*|acend\w*) a (?:lanterna|luz)$/, "lanterna", "Liguei a lanterna."],
  [/^(?:deslig\w*|apag\w*) a (?:lanterna|luz)$/, "sem_lanterna", "Desliguei a lanterna."],
  [/^(?:aument\w*|sob\w*) (?:o )?(?:volume|som)$/, "volume_mais", "Aumentei o volume."],
  [/^(?:diminu\w*|abaix\w*|baix\w*) (?:o )?(?:volume|som)$/, "volume_menos", "Abaixei o volume."],
  [/^(?:silenci\w*|mut\w*|tir\w* o som)(?: (?:o )?(?:celular|som|volume))?$|^(?:deix|bot|coloc|poe)\w* (?:o celular )?(?:no|em) (?:mudo|silencioso)$/, "volume_zero", "Tirei o som da mídia."],
  // 02/01: vão pelo Android, sem foto. Um APK mais velho responde que não sabe, e o cérebro faz do jeito dele.
  [/^(?:divid\w*|separ\w*) (?:a )?tela(?: (?:em|no) (?:dois|duas|meio))?$|^(?:abr\w*|lig\w*) (?:a )?tela dividida$/, "dividir", "Dividi a tela."],
  [/^(?:abr\w*|mostr\w*) (?:o )?menu (?:de )?(?:desligar|energia)$/, "energia", "Abri o menu de desligar."],
  [/^(?:volt\w*|vai) (?:pro|para o|ao) (?:app|aplicativo) (?:anterior|de antes)$|^troc\w* de (?:app|aplicativo)$/, "app_anterior", "Voltei para o app de antes."],
  [/^(?:paus\w*|par\w*) (?:a |o )?(?:musica|video|audio|som|podcast)$|^paus\w*$/, "midia_pausar", "Pausei."],
  [/^(?:continu\w*|volt\w* a tocar|solt\w*|retom\w*|desp\w*) (?:a |o )?(?:musica|video|audio|podcast)$/, "midia_tocar", "Voltou a tocar."],
  [/^(?:(?:pass\w*|pul\w*|toc\w*|vai)(?: (?:pra|para a|a))? )?proxima musica$|^(?:pass\w*|pul\w*) (?:a |essa |de )?musica$/, "midia_proxima", "Passei a música."],
  [/^(?:volt\w* (?:a )?musica|(?:(?:toc\w*|volt\w*)(?: (?:pra|para a|a))? )?musica (?:anterior|de antes))$/, "midia_anterior", "Voltei a música."],
];
/** "Alarme pras 7 e meia", "timer de 10 minutos": o app Relógio já com ele marcado. Recebe o texto sem acento. Pura. */
export function alarmeNoCelular(t: string): { acao: string; fala: string } | null {
  const c = /^(?:(?:bot|coloc|marc|cri|lig|poe|ponh|inici|comec|faz)\w* )?(?:um |o )?(?:timer|temporizador|cronometro) (?:de |pra |para |por |em )?(\d{1,3}|um|uma|meia) ?(segundo|seg|minuto|min|hora)s?(?: e (meia|meio))?$/.exec(t);
  if (c) {
    const n = /^uma?$/.test(c[1]) ? 1 : c[1] === "meia" ? 0.5 : Number(c[1]), s = Math.round((n + (c[3] ? 0.5 : 0)) * (c[2].startsWith("h") ? 3600 : c[2].startsWith("m") ? 60 : 1));
    return s > 0 && s <= 86_400 ? { acao: `timer_${s}`, fala: `Timer de ${s % 60 ? `${s} segundos` : s % 3600 ? `${s / 60} minuto${s === 60 ? "" : "s"}` : `${s / 3600} hora${s === 3600 ? "" : "s"}`} ligado.` } : null;
  }
  const a = /^(?:(?:bot|coloc|marc|cri|lig|poe|ponh)\w* )?(?:um |o )?(?:alarme|despertador) (?:pra |pras |para |para as |as |das )(?:as )?(\d{1,2})(?:(?::|h| e )(\d{2}|meia))?(?: ?h(?:oras?)?)?(?: (?:da |de )?(manha|tarde|noite|madrugada))?$|^(?:me )?acord\w* (?:as |pras )(\d{1,2})(?:(?::|h| e )(\d{2}|meia))?(?: ?h(?:oras?)?)?(?: (?:da |de )?(manha|tarde|noite|madrugada))?$/.exec(t);
  if (!a) return null;
  const min = (a[2] ?? a[5]) === "meia" ? 30 : Number(a[2] ?? a[5] ?? 0), parte = a[3] ?? a[6]; let h = Number(a[1] ?? a[4]);
  if ((parte === "tarde" || parte === "noite") && h < 12) h += 12;
  return h < 24 && min < 60 ? { acao: `alarme_${String(h).padStart(2, "0")}${String(min).padStart(2, "0")}`, fala: `Alarme marcado para ${h}:${String(min).padStart(2, "0")}.` } : null;
}
const AJUSTES_DO_ANDROID: Record<string, string> = {
  "network-vpn": "VPN", "network-mobilehotspot": "WIRELESS", quiethours: "ZEN_MODE", easeofaccess: "ACCESSIBILITY", "easeofaccess-magnifier": "ACCESSIBILITY", "easeofaccess-highcontrast": "ACCESSIBILITY", "easeofaccess-colorfilter": "ACCESSIBILITY", "privacy-location": "LOCATION_SOURCE", about: "DEVICE_INFO",
  developers: "APPLICATION_DEVELOPMENT", signinoptions: "SECURITY", lockscreen: "SECURITY", typing: "INPUT_METHOD", nightlight: "NIGHT_DISPLAY", project: "CAST", "display-advanced": "DISPLAY",
  bluetooth: "BLUETOOTH", "network-wifi": "WIFI", "network-status": "WIRELESS", sound: "SOUND", display: "DISPLAY", "personalization-background": "DISPLAY", "personalization-colors": "DISPLAY", powersleep: "BATTERY_SAVER", storagesense: "INTERNAL_STORAGE",
  windowsupdate: "SYSTEM_UPDATE", notifications: "ALL_APPS_NOTIFICATION", appsfeatures: "APPLICATION", defaultapps: "MANAGE_DEFAULT_APPS", dateandtime: "DATE", regionlanguage: "LOCALE", privacy: "PRIVACY",
};
/** O que só um celular tem nas configurações. */
const SO_DO_ANDROID: [RegExp, string, string][] = [
  [/^(?:uso de )?dados(?: moveis)?$|^internet movel$/, "DATA_USAGE", "dados móveis"], [/^nfc$|^(?:pagamento )?(?:por )?aproximacao$/, "NFC", "NFC"], [/^(?:espelhar|espelhamento|transmitir|transmissao)(?: (?:de |a )?tela)?$/, "CAST", "espelhar a tela"],
  [/^roaming$/, "DATA_ROAMING", "roaming"], [/^contas?$/, "SYNC", "contas"], [/^(?:chip|sim|operadora)$/, "NETWORK_OPERATOR", "operadora"], [/^(?:seguranca|senha|digital|desbloqueio)$/, "SECURITY", "segurança"], [/^legendas?$/, "CAPTIONING", "legendas"],
  [/^(?:tela inicial padrao|launcher)$/, "HOME", "tela inicial"], [/^(?:rotacao|girar a tela)$/, "AUTO_ROTATE", "rotação da tela"], [/^(?:economia de )?bateria$/, "BATTERY_SAVER", "bateria"], [/^(?:sobre o telefone|versao do android)$/, "DEVICE_INFO", "informações do celular"],
];
/** A queixa que só faz sentido num celular: a tela certa, e o que olhar nela. Pura. */
const QUEIXAS_DO_CELULAR: [RegExp, string, string][] = [
  [/^(?:o |meu )?(?:(?:celular|telefone|armazenamento) )?(?:(?:ta|esta) )?(?:muito |quase )?(?:cheio|sem (?:espaco|memoria|armazenamento))$/, "INTERNAL_STORAGE", "o que ocupa mais espaço: conte os três maiores e pergunte o que pode sair. Não apague nada sozinho"],
  [/^(?:a )?bateria (?:(?:ta |esta )?(?:acabando|acaba|descarregando|descarrega|gastando|indo)|(?:ta |esta )?durando|dura) ?(?:muito )?(?:rapido|pouco|rapida)?$/, "BATTERY_SAVER", "ligue a economia de bateria e veja quais apps gastam mais; conte quais são"],
  [/^(?:a )?tela (?:(?:ta |esta |fica )?(?:girando|gira|virando|vira)(?: sozinha| toda hora)*|nao (?:gira|vira))$/, "AUTO_ROTATE", "a chave de girar automaticamente: girando sozinha, desligue; não gira, ligue"],
  [/^(?:os |meus )?dados(?: moveis)? (?:(?:tao|estao) )?(?:acabando|acabaram|acabam|acabou)(?: rapido| muito rapido)?$/, "DATA_USAGE", "quais apps gastaram mais dados e a economia de dados, que pode ser ligada"],
  [/^(?:o |meu )?(?:celular|telefone) (?:(?:ta|esta|fica) )?(?:muito |meio )?(?:lento|travando|lerdo)$/, "INTERNAL_STORAGE", "se o espaço está quase cheio, que é o que mais deixa um celular lento; conte o que achou"],
  [/^(?:o )?(?:gps|mapa|maps|localizacao) (?:(?:ta|esta) )?(?:errad[oa]|nao (?:funciona|acha|pega)|perdid[oa])$/, "LOCATION_SOURCE", "se a localização está ligada e se a precisão do Google está ligada"],
  [/^(?:o )?teclado (?:(?:ta|esta|fica) )?(?:pequeno|grande|trocando as letras|corrigindo (?:errado|tudo)|em ingles)$/, "INPUT_METHOD", "o teclado em uso: entre nele e mexa em altura, correção ou idioma, conforme a queixa"],
];
export function queixaDoCelular(pedido: string): { tela: string; dica: string } | null {
  const t = soAQueixa(pedido), q = QUEIXAS_DO_CELULAR.find(([r]) => r.test(t) || r.test(norm(semDizerCelular(t)))); // "a bateria do celular" e "o celular tá cheio"
  return q ? { tela: q[1], dica: `Isto é uma queixa, não um pedido de informação: resolva. Nesta tela, olhe: ${q[2]}.` } : null;
}
/** "Tira um print", "liga a lanterna", "abre as configurações de Wi-Fi": a ordem para o Android, ou null. Pura. */
export function gestoNoCelular(pedido: string): { acao: string; fala: string } | null {
  const t = norm(semDizerCelular(pedido)).replace(/[.!?]+$/, "").replace(/^(?:(?:lume|ei|agora|ai|por favor|pode)[, ]+)+/, "").replace(/(?:,? (?:ai|agora|por favor|pra mim))+$/, "").trim();
  const g = GESTOS.find(([r]) => r.test(t)); if (g) return { acao: g[1], fala: g[2] };
  const hora = alarmeNoCelular(t); if (hora) return hora;
  // Fechar um app, no celular, é sair dele. "Fecha o aviso" é outra coisa: só com nome de app.
  const sai = /^(?:fech\w*|sai|sair) (?:(?:o|a|do|da) )?(.+)$/.exec(t); if (sai && nomeConhecido(sai[1])) return { acao: "inicio", fala: "Fui para a tela inicial." };
  // Reels, Shorts e TikTok trocam de vídeo rolando.
  const r = /^(?:(?:pass\w*|vai|pul\w*|volt\w*) )?(?:pr[oa] |para [oa] |[oa] )?(proxim|anterior)\w* (?:reels?|shorts?|tik ?tok|stor(?:y|ies) de baixo)$|^(?:pass\w*|pul\w*) (?:esse |este |o )?(?:reels?|shorts?|tik ?tok)$/.exec(t);
  if (r) return { acao: r[1] === "anterior" ? "rolar_cima" : "rolar_baixo", fala: "Passei." };
  // Esperar e rolar são os mesmos do PC, feitos aqui sem o cérebro.
  const igual = gestoDeJanela(t);
  if (igual?.op === "esperar") return { acao: `esperar_${igual.ms}`, fala: `Esperei ${igual.ms / 1000} segundos.` };
  if (igual?.op === "tecla" && /^page/.test(igual.combo)) return { acao: igual.combo === "pageup" ? "rolar_cima" : "rolar_baixo", fala: `${igual.fala}.` };
  const v = /^(?:(?:bot|coloc|deix|poe|ponh)\w* )?(?:o )?(?:volume|som) (?:no|em|a|pra|para) (maximo|talo|ultimo|metade|\d{1,3})(?: ?%| por cento)?$/.exec(t);
  if (v) { const n = /^(?:maximo|talo|ultimo)$/.test(v[1]) ? 100 : v[1] === "metade" ? 50 : Math.min(100, Number(v[1])); return { acao: `volume_${n}`, fala: `Volume em ${n}%.` }; }
  const nela = /^(?:abr\w*|vai (?:em|na|nas|pra|para)|entr\w* (?:em|na|nas)) (?:as? |os? )?(?:configurac(?:ao|oes)|ajustes?|opcoes) (?:de |do |da |dos |das )(.+)$/.exec(t), so = nela && SO_DO_ANDROID.find(([r]) => r.test(nela[1]));
  if (so) return { acao: `ajustes_${so[1]}`, fala: `Abri as configurações de ${so[2]}.` };
  const p = /^(?:abr\w*|vai (?:em|na|nas|pra|para)|entr\w* (?:em|na|nas)) /.test(t) ? paginaDeAjustes(t.replace(/^(?:abr\w*|vai \S+|entr\w* \S+) /, "")) : null, tela = p && AJUSTES_DO_ANDROID[p.uri.slice(12)];
  return tela ? { acao: `ajustes_${tela}`, fala: `Abri as configurações de ${p!.nome}.` } : null;
}
/**
 * "Liga o Wi-Fi", "desativa o modo avião": o Android não deixa um app virar essas chaves, então o Lume
 * abre a tela delas e o cérebro só toca no botão. A ordem para abrir a tela, ou null. Pura.
 */
export function telaDaChave(pedido: string): string | null {
  if (/^(?:aument|abaix|diminu|sob|baix|mud)\w* (?:o )?brilho\b/.test(norm(semDizerCelular(pedido)))) return "ajustes_DISPLAY";
  const m = /^(?:(?:lume|ei|agora|ai|por favor|pode)[, ]+)*(?:lig|deslig|ativ|desativ|habilit|desabilit)\w* (?:o |a )?(.+)$/.exec(norm(semDizerCelular(pedido)).replace(/[.!?]+$/, ""));
  const tela = m && ([[/^wi-?fi$/, "WIFI"], [/^bluetooth$/, "BLUETOOTH"], [/^modo aviao$/, "AIRPLANE_MODE"], [/^(?:localizacao|gps)$/, "LOCATION_SOURCE"], [/^nfc$/, "NFC"], [/^(?:economia de (?:bateria|energia)|modo de economia)$/, "BATTERY_SAVER"], [/^modo escuro$/, "DISPLAY"]] as const).find(([r]) => r.test(m[1]));
  if (tela) return `ajustes_${tela[1]}`;
  const q = queixaDoCelular(pedido); if (q) return `ajustes_${q.tela}`;
  // "A letra do celular tá pequena": a mesma página da queixa no PC, no Android.
  const limpo = semDizerCelular(pedido), pagina = dicaDaQueixa(limpo) ? telaDoAjuste(limpo)!.slice(12) : "", la = /^(?:easeofaccess-display|nightlight|powersleep)$/.test(pagina) ? "DISPLAY" : AJUSTES_DO_ANDROID[pagina];
  return la ? `ajustes_${la}` : null;
}
/** As chaves que o celular vira na hora quando ele liga o Shizuku (01/01). O nome, e como contar o que fez. */
const CHAVES: [RegExp, string, string][] = [
  [/^wi-?fi$/, "wifi", "o Wi-Fi"], [/^bluetooth$/, "bluetooth", "o Bluetooth"], [/^(?:dados(?: moveis)?|internet movel|4g|5g)$/, "dados", "os dados móveis"], [/^modo aviao$/, "aviao", "o modo avião"],
  [/^(?:localizacao|gps)$/, "local", "a localização"], [/^nfc$/, "nfc", "o NFC"], [/^(?:modo )?(?:escuro|noturno)$|^tema escuro$/, "escuro", "o modo escuro"],
  [/^(?:modo )?(?:economia de (?:bateria|energia)|de economia)$/, "economia", "a economia de bateria"], [/^(?:modo )?(?:nao (?:perturbe|incomode))$/, "silencio", "o Não perturbe"], [/^(?:rotacao(?: automatica)?|giro automatico)$/, "giro", "a rotação automática"],
];
/** "Meu celular tá esquentando", "a bateria do celular acaba rápido": quem olha e arruma é o celular, com o Shizuku. O mesmo filtro do Cuidado.kt. Pura. */
const CUIDADO = /\b(?:bateria|carga)\b.*\b(?:acab\w*|gast\w*|dura\w*|descarreg\w*|dren\w*|rapido|ruim|econom\w*|indo embora)\b|\b(?:acab\w*|gast\w*|comendo|sugando|econom\w*|poup\w*) .{0,24}\b(?:bateria|carga)\b|\b(?:celular|telefone|aparelho|tele)\b.*\b(?:esquent\w*|quente|ferv\w*|pegando fogo|superaquec\w*|travand\w*|lento|lerdo)\b|\b(?:esquent\w*|esfri\w*) .{0,16}\b(?:celular|telefone|aparelho)\b|\b(?:ajeit\w*|arrum\w*|otimiz\w*) (?:o |do )?(?:meu )?(?:celular|telefone|aparelho)\b/;
/** Som baixo no celular: também é ele que arruma (Cuidado.kt). */
const SOM_BAIXO = /\b(?:som|volume|audio|alto.falante)\b(?: \w+){0,4} (?:baix(?:o|inho)|frac(?:o|inho)|abafado)\b/;
export const pedeSom = (pedido: string): boolean => { const t = norm(pedido); return t.length < 200 && SOM_BAIXO.test(t) && /\b(?:celular|telefone|aparelho)\b/.test(t) && !/\b(?:pc|computador|notebook|fone|manda|mensagem)\b|\b(?:bot\w*|coloc\w*|deix\w*|poe|ponh\w*|abaix\w*|diminu\w*|quero|lembr\w*|pesquis\w*|escrev\w*)\b/.test(t); };
export const pedeCuidado = (pedido: string): boolean => { const t = norm(pedido); return t.length < 200 && CUIDADO.test(t) && !/\b(?:pc|computador|notebook|relogio|fone|controle|mouse|teclado)\b|\b(?:lembr\w*|me avis\w*|pesquis\w*|escrev\w*|manda|mensagem)\b/.test(t); };
/** "Liga o Wi-Fi", "desativa o modo avião", "brilho em 40%": a ordem direta para o Android, ou null. Sem o Shizuku, quem faz é a tela de Configurações. Pura. */
export function chaveNoCelular(pedido: string): { acao: string; fala: string } | null {
  const t = norm(semDizerCelular(pedido)).replace(/[.!?]+$/, "").replace(/^(?:(?:lume|ei|agora|ai|por favor|pode)[, ]+)+/, "").trim();
  if (pedeCuidado(pedido)) return { acao: "chave_cuidar", fala: "Olhei o celular. O que achei e o que fiz está no aviso que chegou nele." };
  const b = /^(?:(?:bot|coloc|deix|poe|ponh|mud)\w* )?(?:o )?brilho (?:n[oa]|em|a|pra|para) (maximo|talo|minimo|metade|\d{1,3})(?: ?%| por cento)?$/.exec(t);
  if (b) { const n = /^(?:maximo|talo)$/.test(b[1]) ? 100 : b[1] === "minimo" ? 1 : b[1] === "metade" ? 50 : Math.max(1, Math.min(100, Number(b[1]))); return { acao: `chave_brilho_${n}`, fala: `Brilho em ${n}%.` }; }
  const m = /^(?:(lig|ativ|habilit)|deslig|desativ|desabilit|tir)\w* (?:[oa]s? )?(.+)$/.exec(t), c = m && CHAVES.find(([r]) => r.test(m[2]));
  return c ? { acao: `chave_${c[1]}_${m[1] ? 1 : 0}`, fala: `${m[1] ? "Liguei" : "Desliguei"} ${c[2]}.` } : null;
}
/** "Entra no site chess.com", "abre o site do Termo": o endereço, ou null. Só o nome ("abre o YouTube") é o app. Pura. */
export function siteNoPedido(pedido: string): string | null {
  const lugar = lugarDireto(semDizerCelular(pedido), "", siteConhecido, true); if (lugar) return lugar.url;
  const m = /^(?:me )?(?:abr\w*|entr\w*|acess\w*|vai) (?:n?[oa] |em )?((?:site|pagina) (?:d[oae] )?)?(\S+(?: \S+){0,3})$/.exec(norm(semDizerCelular(pedido)).replace(/[!?.]+$/, ""));
  return m && (m[1] || /^\S+\.(?:com|org|net|br|io|gg|tv|app|me|co|ooo)(?:\.br)?$/.test(m[2])) ? siteConhecido(m[2]) : null;
}
/** O que se pede a um celular e não a um PC: ligar, chamar um carro, postar. Senão iria para a conversa. Pura. */
const SO_NO_CELULAR = /^(?:me )?(?:lev\w* (?:pra|para|ate|pro|ao?)\b.+ n[oa] |cham\w* (?:um|uma|o) |ped\w* (?:um|uma|o|a) .+ n[oa] |tir\w* (?:uma? )?(?:selfie|foto)|post\w* |delet\w* |grav\w* (?:a tela|um video|um audio)|faz\w* (?:uma )?(?:chamada|ligacao)|(?:fal|avis|diz)\w* (?:pr[ao]|para|com|[oa]) .+ que )/;
export const tarefaDoCelular = (pedido: string): boolean => { const q = soAbrir(pedido); return !!siteNoPedido(pedido) || SO_NO_CELULAR.test(norm(pedido)) || !!gestoNoCelular(pedido) || !!chaveNoCelular(pedido) || !!telaDaChave(pedido) || !!q && (/^(?:me )?(?:abr|entr)/.test(norm(pedido)) || nomeConhecido(norm(q))); };
/** "Pesquisa isso no meu PC" → "pesquisa isso". Pura. */
export const semDizerPc = (pedido: string): string => pedido.replace(/\s*\b(?:l[áa] )?(?:no|pelo) (?:meu )?(?:pc|computador|notebook)\b/gi, "").replace(/\s+([.,!?])/g, "$1").trim();
/** O pedido é no outro aparelho: "abre a calculadora no PC". Pura. */
export const pedeNoPc = (pedido: string): boolean => /\b(?:no|do|pelo) (?:meu )?(?:pc|computador|notebook)\b/.test(norm(pedido));
/** Null: o APK ainda não sabe, e o cérebro faz do jeito dele. */
export async function fazerNoCelular(m: Maos, g: { acao: string; fala: string }, dormir: (ms: number) => Promise<void> = (ms) => new Promise((ok) => setTimeout(ok, ms))): Promise<Atalho | null> {
  const espera = /^esperar_(\d+)$/.exec(g.acao), rola = /^rolar_(cima|baixo)$/.exec(g.acao);
  if (espera || rola) {
    if (espera) await dormir(Number(espera[1])); else { await m.pedir("rolar", { passos: rola![1] === "cima" ? 5 : -5 }); await m.pedir("assentar", { max: 700 }); }
    return { passos: [], fim: g.fala, feito: g.fala.toLowerCase().replace(/\.$/, "") };
  }
  const r = await m.pedir<{ feito?: boolean }>("sistema", { acao: g.acao }).catch((e: Error & { parado?: string }) => { if (e.parado) throw e; return { feito: false }; });
  if (!r.feito) return null;
  await m.pedir("assentar", { max: 900 });
  return { passos: [], fim: g.fala, feito: g.fala.toLowerCase().replace(/\.$/, "") };
}

/** A busca já no resultado, no app de lá (YouTube, Maps) ou no navegador. Null: o APK ainda não sabe. */
export async function pesquisarNoCelular(m: Maos, b: { url: string; busca: string }): Promise<Atalho | null> {
  const r = await m.pedir<{ aberto?: string }>("abrir", { nome: "", url: b.url }).catch(() => ({ aberto: "" }));
  if (!r.aberto) return null;
  await m.pedir("assentar", { max: 2500 });
  return { passos: [], fim: `Pesquisei "${b.busca}".`, feito: `pesquisei "${b.busca}" no ${r.aberto}: os resultados estão na tela` };
}

/** Abrir um app pelo nome: o celular acha e abre; o motor só anota. */
export async function abrirNoCelular(m: Maos, nome: string, aoNaoAchar?: (instalados: string[]) => void): Promise<Atalho | null> {
  let r = await m.pedir<{ aberto?: string; instalados?: string[] }>("abrir", { nome });
  if (!r.aberto && r.instalados?.length) aoNaoAchar?.(r.instalados);
  // "GG Poker" pode estar instalado como "GGPoker"; e a loja sabe o código do app.
  if (!r.aberto && /[\s-]/.test(nome)) r = await m.pedir<{ aberto?: string }>("abrir", { nome: nome.replace(/[\s-]+/g, "") });
  if (!r.aberto) { const pacotes = await pacotesNaLoja(nome); if (pacotes.length) r = await m.pedir<{ aberto?: string }>("abrir", { nome, pacotes }); }
  if (!r.aberto) return null;
  await m.pedir("assentar", { max: 2500 });
  return { passos: [], fim: `Abri o ${r.aberto}.`, feito: `abri o app ${r.aberto}` };
}
