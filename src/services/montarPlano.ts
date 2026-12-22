import { getConfig, getGeminiKey } from "../main/config";
import { gerarGemini } from "./gemini";
import { callChat } from "./llm";
import {
  acharItens, criarPlano, definirPrecosPendentes, editarItem, fraseDoLembrete, horaValida, itensLimpos, marcarItem, modeloDoPedido,
  modeloValido, obterPlano, pistaDeSecao, precoDe, progresso, reais, ROTULO_MODELO, secoesDoPlano, tipoValido, tituloDoPedido,
  totalDoPlano, type ItemPlano, type ModeloPlano, type Plano, type TipoPlano,
} from "./planos";

/**
 * 14/12 — o `criar_plano` com modelos (fichas, seções, checklist, etapas). O dono pediu de voz:
 * "baixar a loja, o tema e o Órbita pro Xbox; comprar um pendrive de 64 GB (uns R$30) e um cabo
 * HDMI (pesquisa o preço); fazer a limpeza (R$100) — bota no Hoje: Xbox, e ao clicar aparecem as
 * outras". Isso é UM plano no modelo "secoes". Fichas continuam pelo `enriquecerPlano` de sempre.
 */

export type SecaoPedida = { nome: string; itens: (string | { titulo: string; preco?: unknown; prazo?: string })[] };

/** As seções que o modelo mandou → itens com `secao` e `preco` (o preço pode vir no texto: "pendrive 64GB — R$30"). Pura. */
const VERBO_DE_SECAO = /^(baixar|comprar|fazer|instalar|assistir|ver|ler|estudar|pagar|levar|resolver|limpar|arrumar|consertar|marcar|ligar|separar|jogar)\b\s*/i;

/**
 * 15/12: o modelo local (e às vezes o da nuvem) põe a frase inteira no nome da seção — "Baixar
 * God's Tricks e o tema Series 360", com os itens vazios. O nome vira o verbo ("Baixar") e, sem
 * itens, o resto da frase vira os itens ("God's Tricks", "tema Series 360"). Pura.
 */
export function repararSecao(sec: { nome?: unknown; itens?: unknown }): SecaoPedida {
  const bruto = String(sec?.nome ?? "").trim();
  const itens = Array.isArray(sec?.itens) ? (sec.itens as SecaoPedida["itens"]) : [];
  const verbo = VERBO_DE_SECAO.exec(bruto);
  if (!verbo || bruto.split(/\s+/).length <= 2) return { nome: bruto, itens };
  const nome = verbo[1][0].toUpperCase() + verbo[1].slice(1).toLowerCase();
  if (itens.some((i) => (typeof i === "string" ? i : i?.titulo)?.toString().trim())) return { nome, itens };
  const resto = bruto.slice(verbo[0].length).replace(/^(o|a|os|as|um|uma)\s+/i, "");
  const partes = resto.split(/\s*(?:,|;|\be também\b|\be\b)\s*/i).map((x) => x.replace(/^(o|a|os|as|um|uma)\s+/i, "").trim()).filter((x) => x.length > 1);
  return { nome, itens: partes };
}

export function itensDasSecoes(secoes: unknown): Omit<ItemPlano, "id" | "feito">[] {
  if (!Array.isArray(secoes)) return [];
  const brutos: Record<string, unknown>[] = [];
  for (const sec of (secoes as SecaoPedida[]).map(repararSecao)) {
    const nome = String(sec?.nome ?? "").trim();
    for (const it of Array.isArray(sec?.itens) ? sec.itens : []) {
      const o = typeof it === "string" ? { titulo: it } : (it as Record<string, unknown>);
      const titulo = String(o?.titulo ?? "").trim();
      if (!titulo) continue;
      // "Pendrive 64 GB (R$ 30)" → título limpo + preço.
      const precoNoTexto = precoDe(titulo);
      const limpo = precoNoTexto !== null ? titulo.replace(/\s*[—–(-]?\s*(?:por\s+)?(?:uns\s+)?r\$\s*[\d.,]+\)?\s*$/i, "").trim() : titulo;
      // Preço 0 é "não sei" (o 9B manda 0 para o cabo que ele pediu para pesquisar).
      const dito = typeof o?.preco === "number" ? (o.preco > 0 ? o.preco : undefined) : o?.preco;
      brutos.push({ titulo: limpo || titulo, secao: nome || undefined, preco: dito ?? precoNoTexto ?? undefined, prazo: o?.prazo });
    }
  }
  return itensLimpos(brutos, 60);
}

/** A frase de resposta do plano criado (o que ele ouve). Pura. */
export function fraseDoPlanoCriado(p: Plano, pesquisando: string[]): string {
  const { total, semPreco } = totalDoPlano(p);
  const modelo = p.modelo ?? "fichas";
  const partes: string[] = [`Plano "${p.titulo}" criado no Hoje`];
  if (modelo === "secoes") {
    const secs = secoesDoPlano(p);
    partes[0] += ` com ${secs.length} ${secs.length === 1 ? "seção" : "seções"}: ${secs.map((s) => `${s.nome} (${s.itens.length})`).join(", ")}`;
  } else {
    const { total: n } = progresso(p);
    partes[0] += ` como ${ROTULO_MODELO[modelo].toLowerCase()}, com ${n} ${n === 1 ? "item" : "itens"}`;
  }
  if (total > 0) partes.push(`Total até agora: ${reais(total)}${semPreco ? ` + ${semPreco === 1 ? "1 item sem preço" : `${semPreco} itens sem preço`}` : ""}`);
  if (pesquisando.length) partes.push(`Vou pesquisar o preço de ${pesquisando.join(", ")} e ponho lá`);
  if (modelo === "etapas") { const prox = fraseDoLembrete(p).corpo; if (prox) partes.push(prox); }
  return partes.join(". ") + ".";
}

/** O prompt para montar os itens quando ele não listou (checklist, seções, etapas). Pura. */
export function promptDoModelo(pedido: string, modelo: ModeloPlano, hoje = new Date()): string {
  const iso = hoje.toISOString().slice(0, 10);
  const forma = modelo === "secoes"
    ? `{"titulo": "...", "descricao": "uma linha", "itens": [{"titulo": "...", "secao": "Baixar|Comprar|Fazer|… (a seção que fizer sentido)", "preco": 30}]}  (preco só se ele disse ou se for item de comprar; número em reais)`
    : modelo === "etapas"
      ? `{"titulo": "...", "descricao": "uma linha: o objetivo", "itens": [{"titulo": "etapa curta", "prazo": "AAAA-MM-DD"}]}  (hoje é ${iso}; distribua as etapas até o prazo que ele disse)`
      : `{"titulo": "...", "itens": [{"titulo": "..."}]}`;
  return `Monte um plano pessoal em português do Brasil para um app de lista com caixas de marcar.
Pedido dele: "${pedido}"
Responda SÓ com JSON, sem markdown: ${forma}
- Use os itens que ele disse, com as palavras dele; complete só o que for óbvio (no máximo 20 itens).
- Títulos curtos (até 6 palavras).`;
}

async function montarItens(pedido: string, modelo: ModeloPlano): Promise<{ titulo?: string; descricao?: string; itens: Omit<ItemPlano, "id" | "feito">[] } | null> {
  const prompt = promptDoModelo(pedido, modelo);
  const ler = (texto: string) => {
    const ini = texto.indexOf("{"), fim = texto.lastIndexOf("}");
    if (ini < 0 || fim <= ini) return null;
    try {
      const j = JSON.parse(texto.slice(ini, fim + 1)) as { titulo?: unknown; descricao?: unknown; itens?: unknown };
      const itens = itensLimpos(j.itens, 40);
      return itens.length ? { titulo: typeof j.titulo === "string" ? j.titulo : undefined, descricao: typeof j.descricao === "string" ? j.descricao : undefined, itens } : null;
    } catch { return null; }
  };
  const cfg = getConfig();
  const texto = await callChat({ provider: "groq", model: cfg.brainModel, temperature: 0.2, maxTokens: 2500, timeoutMs: 25_000, esforco: "low", messages: [{ role: "user", content: prompt }] })
    .catch(() => (getGeminiKey() ? gerarGemini({ mensagens: [{ papel: "user", texto: prompt }], leve: true, temperatura: 0.2, maxTokens: 2500, prazoMs: 25_000 }).then((r) => r?.texto ?? "") : ""))
    .catch(() => "");
  return ler(texto);
}

/** O preço pesquisado de cada item: faixa em texto, um número para o total e um link. */
export type PrecoAchado = { titulo: string; preco?: number; faixa?: string; link?: string };

/** Lê `{"itens":[{"titulo","preco","faixa","link"}]}`. Pura. */
export function lerPrecos(texto: string): PrecoAchado[] {
  const ini = texto.indexOf("{"), fim = texto.lastIndexOf("}");
  if (ini < 0 || fim <= ini) return [];
  try {
    const j = JSON.parse(texto.slice(ini, fim + 1)) as { itens?: unknown };
    return (Array.isArray(j.itens) ? j.itens : []).map((x) => {
      const o = x as Record<string, unknown>;
      const preco = precoDe(o.preco ?? null);
      return {
        titulo: String(o.titulo ?? "").trim(),
        ...(preco !== null ? { preco } : {}),
        ...(typeof o.faixa === "string" && o.faixa.trim() ? { faixa: o.faixa.trim().slice(0, 40) } : {}),
        ...(typeof o.link === "string" && /^https:\/\/\S+$/.test(o.link) ? { link: o.link } : {}),
      };
    }).filter((p) => p.titulo && (p.preco !== undefined || p.faixa));
  } catch { return []; }
}

/** Os itens de comprar ainda sem preço. Pura. */
export function semPrecoParaPesquisar(p: Plano): ItemPlano[] {
  return p.itens.filter((i) => !i.feito && i.preco === undefined && (/compr/i.test(i.secao ?? "") || (p.tipo === "compras" && !i.secao && (pistaDeSecao(i) ?? "Comprar") === "Comprar")));
}

/**
 * Pesquisa o preço do que está sem preço (Gemini com a busca do Google; sem ele, a Groq com busca)
 * e põe no item: faixa ("R$ 25–40"), o meio dela para o total e um link de compra. Sem cota: o
 * plano fica com `precosPendentes` e o vigia tenta de novo depois (como as fichas).
 */
export async function pesquisarPrecos(planoId: string): Promise<number> {
  const p = obterPlano(planoId);
  if (!p) return 0;
  const alvos = semPrecoParaPesquisar(p);
  if (!alvos.length) return 0;
  const pedido = `Pesquise o preço NOVO, hoje, no Brasil (Mercado Livre, Amazon, Kabum, Magalu), destes itens: ${alvos.map((i) => i.titulo).join("; ")}.
Responda SÓ JSON: {"itens": [{"titulo": "o nome exatamente como eu dei", "faixa": "R$ 25–40", "preco": 32, "link": "https://… de uma oferta real"}]}
"preco" é o valor típico (número em reais). Se não achar, deixe o item de fora.`;
  let texto = "";
  if (getGeminiKey()) texto = (await gerarGemini({ mensagens: [{ papel: "user", texto: pedido }], buscar: true, leve: true, temperatura: 0.1, maxTokens: 2000, prazoMs: 40_000 }).catch(() => null))?.texto ?? "";
  // 21/12: a pesquisa do app, uma busca por item; os trechos dos buscadores já trazem o preço.
  if (!lerPrecos(texto).length) {
    const { pesquisarEResponder } = await import("./pesquisa");
    texto = (await pesquisarEResponder({ sistema: "Você acha preços em resultados de busca de lojas do Brasil.", pergunta: pedido, consultas: alvos.slice(0, 6).map((i) => `${i.titulo} preço comprar Brasil`), soTrechos: true, json: true, fundo: true, maxTokens: 1500 }).catch(() => null))?.texto ?? "";
  }
  if (!lerPrecos(texto).length) {
    const { groqComBusca } = await import("./webSearch");
    texto = await groqComBusca(pedido, 1500).catch(() => "");
  }
  const achados = lerPrecos(texto);
  let postos = 0;
  for (const a of achados) {
    const [item] = acharItens(p, [a.titulo]);
    if (!item) continue;
    editarItem(p.id, item.id, { ...(a.preco !== undefined ? { preco: a.preco } : {}), precoEstimado: a.faixa ?? (a.preco !== undefined ? `~${reais(a.preco)}` : null), ...(a.link && !item.link ? { link: a.link } : {}) });
    postos++;
  }
  // Faltou algum (sem cota, não achou): fica marcado para o vigia tentar de novo, até 6 vezes.
  const faltam = semPrecoParaPesquisar(obterPlano(p.id) ?? p).length;
  definirPrecosPendentes(p.id, faltam && (p.precosPendentes ?? 0) < 6 ? (p.precosPendentes ?? 0) + 1 : 0);
  if (postos) console.log(`[planos] preços pesquisados: ${postos} em "${p.titulo}"`);
  return postos;
}

/** Os argumentos do `criar_plano`, já limpos. */
export type ArgsCriarPlano = {
  pedido: string; tipo?: unknown; modelo?: unknown; titulo?: string; itens?: unknown; secoes?: unknown;
  ja_fez?: unknown; hora_do_lembrete?: string; dias?: unknown; prazo?: string;
};

/** Cria o plano no modelo certo e devolve a frase. Fichas vão pelo caminho de sempre (`fichas`). */
export async function criarPlanoComModelo(a: ArgsCriarPlano, fichas: () => Promise<string>): Promise<string> {
  const tipo: TipoPlano = tipoValido(a.tipo);
  const deSecoes = itensDasSecoes(a.secoes);
  const nSecoes = new Set(deSecoes.map((i) => i.secao).filter(Boolean)).size;
  // 15/12: o 9B local mandou "etapas" (e o 4B "fichassecoeschecklistetapas") junto de 3 seções sem data.
  // Com duas seções ou mais, o desenho é o de seções, a não ser que sejam fichas de verdade.
  const pedido = modeloValido(a.modelo);
  const modelo = nSecoes >= 2 && pedido !== "fichas" && !deSecoes.some((i) => i.prazo) ? "secoes" : pedido ?? modeloDoPedido(a.pedido, tipo, nSecoes);
  if (modelo === "fichas") return fichas();
  const citados = Array.isArray(a.itens) ? itensLimpos((a.itens as unknown[]).map((x) => (typeof x === "string" ? { titulo: x.replace(/\s*[—–-]?\s*r\$\s*[\d.,]+\s*$/i, ""), preco: precoDe(x) ?? undefined } : x)), 60) : [];
  let itens = [...deSecoes, ...citados];
  let titulo = a.titulo?.trim() || "";
  let descricao: string | undefined;
  if (!itens.length) {
    const montado = await montarItens(a.pedido, modelo).catch(() => null);
    if (montado) { itens = montado.itens; titulo ||= montado.titulo ?? ""; descricao = montado.descricao; }
  }
  if (!itens.length) itens = itensLimpos([a.pedido.slice(0, 80)]);
  const hora = horaValida(a.hora_do_lembrete);
  const prazoTxt = String(a.prazo ?? "");
  const prazo = /^\d{4}-\d{2}-\d{2}/.test(prazoTxt) ? new Date(prazoTxt.length === 10 ? `${prazoTxt}T12:00` : prazoTxt).getTime() : undefined;
  const p = criarPlano({
    titulo: titulo || tituloDoPedido(a.pedido), tipo, modelo, descricao, itens,
    ...(prazo && Number.isFinite(prazo) ? { prazo } : {}),
    ...(hora ? { lembrete: { hora, dias: Array.isArray(a.dias) ? (a.dias as unknown[]).map(Number).filter((d) => d >= 0 && d <= 6) : [] } } : {}),
  });
  // O que ele já fez entra marcado.
  const jaFez = Array.isArray(a.ja_fez) ? (a.ja_fez as unknown[]).map(String) : [];
  let final = p;
  for (const i of acharItens(p, jaFez)) final = marcarItem(p.id, i.id, true) ?? final;
  const pesquisar = semPrecoParaPesquisar(final);
  if (pesquisar.length) void pesquisarPrecos(final.id).catch(() => {});
  return fraseDoPlanoCriado(final, pesquisar.map((i) => i.titulo));
}
