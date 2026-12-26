/**
 * Clima pela Open-Meteo.
 *
 * POR QUE ESTA API
 *
 * Não exige chave, não exige cadastro e não exige SDK — é um GET e um JSON. O projeto
 * inteiro tem quatro dependências de produção (§1 do handoff) e essa regra não vale a
 * pena quebrar por uma temperatura na tela.
 *
 * PRIVACIDADE
 *
 * A cidade fica gravada no config, escolhida pelo usuário. Não há geolocalização do
 * sistema nem descoberta por IP: a única coisa que sai daqui é um par de coordenadas
 * arredondadas, e só quando o card ou uma bolha de sugestão pede.
 *
 * FALHA
 *
 * Sem rede, sem cidade configurada ou com a API fora do ar, isto devolve `null` e quem
 * chamou some com o card. Clima é enfeite: não pode segurar a tela Início, que é a
 * primeira coisa que aparece quando a janela abre.
 */

import { getConfig, type AppConfig } from "../main/config";
import { climaGuardado, comLugar, juntarLugares, lerPrevisao, limparLugar, limparLugares, urlDaPrevisao, type Clima, type Lugar, type RespostaTempo } from "../compartilhado/tempo";
import { buscarEstacoes, correcaoEm, medir } from "./estacoes";

export type { Clima };

/** 23/11: a medição das estações muda no meio da hora (uma tempestade derruba 6° em 20 minutos). */
const VALIDADE_MS = 15 * 60 * 1000;
/**
 * Falha vale bem menos tempo. Guardar "não deu" por uma hora significa que tirar o cabo da
 * rede por um minuto deixa o card mudo pelo resto da manhã.
 */
const VALIDADE_FALHA_MS = 60 * 1000;
let cache: { em: number; dado: Clima | null } | null = null;
/** 22/12: a última leitura boa. A consulta falhou? Ela vale por até 3 horas, em vez de sumir com o clima. */
let ultimoBom: Clima | null = null;
const HORAS_DO_ULTIMO_BOM = 3;
/** Passou disto, quem mostra diz a hora em que foi lido. */
const LEITURA_VELHA_MS = 30 * 60 * 1000;
const esperar = (ms: number) => new Promise<void>((ok) => { setTimeout(ok, ms); });

/**
 * A previsão, com prazo só dela (o texto da resposta entra na conta) e uma segunda chance. Antes o
 * prazo corria junto com o das estações: estação lenta cortava a previsão que já tinha chegado.
 * 25/12: a segunda espera um pouco (a rede que caiu agora ainda não voltou) e tem prazo maior.
 */
async function buscarPrevisao(url: string): Promise<RespostaTempo> {
  const pedir = async (prazoMs: number) => {
    const r = await fetch(url, { signal: AbortSignal.timeout(prazoMs) });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    return await r.json() as RespostaTempo;
  };
  return pedir(6000).catch(async () => { await esperar(1500); return pedir(10_000); });
}

/**
 * O clima em uma frase, para a ação `weather` (fastRoute e roteador). Antes disto o modelo
 * respondia "não tenho acesso à previsão do tempo" enquanto a Início mostrava o tempo ao
 * lado — a rotina "Bom dia" do bloco 68 foi quem denunciou.
 */
export async function climaFalado(): Promise<string> {
  const c = await climaAgora();
  if (!c) {
    return motivoDaFalha() === "sem-cidade"
      ? "Ainda não sei a sua cidade — defina em Ajustes, Clima."
      : motivoDaFalha() === "servico-fora"
        ? "O serviço do tempo não respondeu agora. Me pergunta de novo daqui a pouco."
        : "Não consegui consultar o tempo agora; parece que estou sem internet.";
  }
  const lido = c.em && Date.now() - c.em > LEITURA_VELHA_MS ? `Pela leitura das ${new Date(c.em).toTimeString().slice(0, 5)}, em` : "Em";
  const partes = [`${lido} ${c.cidade}, ${Math.round(c.temperatura)} graus e ${c.descricao}`];
  if (typeof c.sensacao === "number" && Math.abs(c.sensacao - c.temperatura) >= 2) partes[0] += `, sensação de ${Math.round(c.sensacao)}`;
  partes.push(`Máxima de ${Math.round(c.max)}, mínima de ${Math.round(c.min)}`);
  const chuvaEmBreve = (c.horas ?? []).find(h => h.chuva);
  if (chuvaEmBreve) partes.push(`Chuva por volta das ${chuvaEmBreve.hora} horas`);
  else if (c.chuvaHoje) partes.push("Pode chover hoje");
  else partes.push("Sem chuva à vista");
  if (c.amanha) partes.push(`Amanhã, ${Math.round(c.amanha.max)} de máxima e ${Math.round(c.amanha.min)} de mínima`);
  return partes.join(". ") + ".";
}

/** 22/12: o lugar do clima e os salvos, os mesmos no PC e no celular. */
export function lugaresDoClima(): { atual: Lugar | null; salvos: Lugar[] } {
  const { climaCidade: cidade, climaLat: lat, climaLon: lon, climaLugares } = getConfig();
  const salvos = limparLugares(climaLugares);
  const atual = lat === null || lon === null ? null : limparLugar({ cidade, lat, lon });
  return { atual, salvos: atual ? comLugar(salvos, atual) : salvos };
}

/** O que muda na configuração com a troca que chegou. Junta com o que já havia: o outro aparelho pode não conhecer todos. */
export function mudarLugares(x: Record<string, unknown>): Pick<AppConfig, "climaLugares"> & Partial<AppConfig> {
  const antes = lugaresDoClima(), atual = limparLugar(x["atual"]) ?? antes.atual;
  const salvos = juntarLugares(antes.salvos, limparLugares(x["salvos"]), limparLugares(x["tirados"]));
  return {
    climaLugares: atual ? comLugar(salvos, atual) : salvos,
    ...(atual ? { climaCidade: atual.cidade, climaLat: atual.lat, climaLon: atual.lon } : {}),
  };
}

/** Último motivo de falha, para o card dizer "sem conexão" em vez de "defina a cidade". */
let ultimaFalha: string | null = null;

export function motivoDaFalha(): string | null { return ultimaFalha; }

/** 25/12: a Início, o Hoje e os avisos perguntam juntos; vai uma consulta só. */
let consulta: Promise<Clima | null> | null = null;

export async function climaAgora(): Promise<Clima | null> {
  const validade = cache?.dado ? VALIDADE_MS : VALIDADE_FALHA_MS;
  if (cache && Date.now() - cache.em < validade) return cache.dado;
  if (!consulta) {
    const nova = consulta = consultar().finally(() => { if (consulta === nova) consulta = null; });
  }
  // Rede lenta não segura a tela: em 3 s vale a última leitura boa, e a nova entra quando chegar.
  const guardado = climaGuardado(ultimoBom, new Date(), HORAS_DO_ULTIMO_BOM);
  return guardado ? Promise.race([consulta, esperar(3000).then(() => guardado)]) : consulta;
}

async function consultar(): Promise<Clima | null> {
  const cfg = getConfig();
  const { climaLat: lat, climaLon: lon, climaCidade: cidade } = cfg;
  if (typeof lat !== "number" || typeof lon !== "number" || !cidade) {
    ultimaFalha = "sem-cidade";
    cache = { em: Date.now(), dado: null };
    return null;
  }

  try {
    const [j, estacoes] = await Promise.all([buscarPrevisao(urlDaPrevisao(lat, lon)), buscarEstacoes(lat, lon)]);
    // Trocou de lugar enquanto a consulta viajava: esta resposta é do lugar antigo.
    if (getConfig().climaLat !== lat || getConfig().climaLon !== lon) return consultar();
    const agora = new Date();
    // A posição da cidade vai junto: com ela o celular consulta sozinho quando o PC está fechado.
    const dado: Clima = { ...lerPrevisao(j, cidade, agora), lat, lon };
    aplicarMedido(dado, estacoes, j.hourly, agora);
    ultimaFalha = null;
    ultimoBom = dado;
    cache = { em: Date.now(), dado };
    return dado;
  } catch (e) {
    console.warn("[clima] não consegui consultar a Open-Meteo:", (e as Error).message);
    // Guarda a falha no cache também: sem rede, isto seria uma tentativa a cada
    // atualização da Início, cada uma esperando o timeout inteiro — mas por um minuto só.
    const guardado = climaGuardado(ultimoBom, new Date(), HORAS_DO_ULTIMO_BOM);
    ultimaFalha = guardado ? null : /^HTTP /.test((e as Error).message) ? "servico-fora" : "sem-rede";
    // A leitura guardada também só vale um minuto no cache: logo tenta de novo.
    cache = { em: guardado ? Date.now() - VALIDADE_MS + VALIDADE_FALHA_MS : Date.now(), dado: guardado };
    return guardado;
  }
}

/**
 * 23/11: põe o que as estações mediram no lugar da conta do modelo — agora, a máxima e a mínima que
 * já aconteceram hoje — e corrige as próximas horas pelo erro de agora, que some aos poucos.
 */
function aplicarMedido(
  dado: Clima,
  estacoes: Awaited<ReturnType<typeof buscarEstacoes>>,
  hourly: { time?: string[]; temperature_2m?: number[] } | undefined,
  agora: Date,
): void {
  const meiaNoite = new Date(agora.getFullYear(), agora.getMonth(), agora.getDate()).getTime();
  const m = medir(estacoes, meiaNoite, agora.getTime());
  if (!m) return;
  const erro = m.temp - dado.temperatura;
  // Mais que isto não é o mesmo lugar (serra, praia): fica a previsão.
  if (Math.abs(erro) > 8) return;
  dado.temperatura = m.temp;
  if (typeof dado.sensacao === "number") dado.sensacao += erro;
  if (m.umidade !== undefined) dado.umidade = m.umidade;
  if (m.ventoKmh !== undefined) dado.ventoKmh = m.ventoKmh;
  if (m.ceu) { dado.descricao = m.ceu.descricao; dado.icone = m.ceu.icone; dado.chuvaHoje = m.ceu.chuva; }
  dado.horas?.forEach((h, k) => { h.temp += correcaoEm(erro, k + 1); });
  dado.dia24?.forEach((h, k) => { h.temp += correcaoEm(erro, k + 1); });
  // O resto de hoje pela previsão corrigida; o que já passou, pelo que foi medido.
  const dia = `${agora.getFullYear()}-${String(agora.getMonth() + 1).padStart(2, "0")}-${String(agora.getDate()).padStart(2, "0")}`;
  const resto = (hourly?.time ?? [])
    .map((t, i) => ({ t, h: Number(t.slice(11, 13)) - agora.getHours(), temp: hourly?.temperature_2m?.[i] }))
    .filter((x): x is { t: string; h: number; temp: number } => x.t.startsWith(dia) && x.h > 0 && typeof x.temp === "number")
    .map((x) => x.temp + correcaoEm(erro, x.h));
  dado.max = Math.max(m.max, ...resto);
  dado.min = Math.min(m.min, ...resto);
}

/**
 * Chamado quando a cidade muda em Ajustes.
 *
 * 🔴 Sem isto o clima simplesmente NÃO FUNCIONA, e foi o bug relatado: antes de a cidade
 * existir, `climaAgora()` cacheia `dado: null`. Definir a cidade não invalidava nada, então
 * o card continuava dizendo "defina a cidade em Ajustes" por até uma hora depois de ela ter
 * sido definida. A função existia desde o começo e ninguém a chamava.
 */
export function limparCacheClima(): void {
  cache = null;
  consulta = null;
  ultimoBom = null;
  ultimaFalha = null;
}
