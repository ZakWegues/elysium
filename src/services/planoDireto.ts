import { semAcento } from "./texto";
import {
  adicionarItens, editarItem, editarPlano, listarPlanos, marcarItem, obterPlano, precoDe, progresso, reais, removerItem,
  restaurarPlano, retratoDoPlano, ROTULO_MODELO, secoesDoPlano, totalDoPlano, apagarPlano,
  type ItemPlano, type ModeloPlano, type Plano,
} from "./planos";
import { registrarDesfazer } from "./desfazer";
import { registrarPlano, type PlanoDaResposta } from "./contextoComando";

/**
 * Plano sem IA (15/12). O dono: "às vezes preciso falar rápido, marcar rápido". No teste do Xbox,
 * "troque o designzinho disso para seções" caiu num modelo sem cota e virou um .txt na Área de
 * Trabalho. As frases curtas de sempre — "comprei o pendrive", "tira o tema", "o cabo foi 35",
 * "muda o Xbox pra seções", "põe um controle em Comprar" — resolvem aqui, por regra, na hora e
 * sem gastar cota. Só age quando acha o plano e o item sem dúvida; senão o pedido segue para a Ely.
 */

export type PedidoDireto =
  | { tipo: "marcar"; item: string; plano?: string }
  | { tipo: "remover"; item: string; plano?: string }
  | { tipo: "preco"; item: string; preco: number; plano?: string }
  | { tipo: "modelo"; modelo: ModeloPlano; plano?: string }
  | { tipo: "adicionar"; itens: string[]; secao: string; plano?: string };

function norm(t: string): string {
  return semAcento(t).toLowerCase().replace(/[!?.;:"“”]/g, " ").replace(/\s+/g, " ").trim();
}
const ART = "(?:o |a |os |as |um |uma |uns |umas |aquele |aquela |esse |essa )?";
const DO_PLANO = "(?: (?:do|da|no|na) (?:plano|lista)(?: (?:do|da|de))? (.+))?";

const MODELO_DA_PALAVRA: [RegExp, ModeloPlano][] = [
  [/\b(secoes|secao|sessoes|sessao|partes|categorias)\b/, "secoes"],
  [/\b(checklist|check list|lista simples)\b/, "checklist"],
  [/\b(etapas|etapa|passo a passo|linha do tempo|cronograma)\b/, "etapas"],
  [/\b(fichas|ficha|cards?)\b/, "fichas"],
];

/** Lê a frase. Pura. `null` = não é uma frase direta de plano. */
export function lerPedidoDireto(texto: string): PedidoDireto | null {
  const t = norm(texto).replace(/^(ely|ei ely|ô ely|o ely)\s+/, "");
  if (t.length > 160) return null;

  // Trocar o desenho: verbo de mudança + a palavra do modelo, sem ser pedido de plano novo.
  if (!/\b(cria|crie|criar|monta|monte|montar|novo plano|faz um plano|faca um plano)\b/.test(t)
    && /\b(muda|mude|mudar|troca|troque|trocar|deixa|deixe|deixar|transforma|transforme|ajusta|ajuste|organiza|organize|separa|separe|reorganiza|vira|refaz|refaca|coloca|coloque|poe|bota|faz|faca|design\w*)\b/.test(t)) {
    const m = MODELO_DA_PALAVRA.find(([re]) => re.test(t));
    if (m && /\b(para|pra|pro|como|em|por|baseada?|no formato|no modelo)\b/.test(t)) {
      const plano = /\b(?:o|a|do|da|de) (?:plano|lista)(?: (?:do|da|de))? (.+?) (?:para|pra|como|em|por|baseada?)\b/.exec(t)?.[1]
        ?? /\b(?:muda|mude|troca|troque|deixa|deixe|transforma|ajusta|ajuste|organiza|separa|vira|refaz|coloca|poe|bota) (?:o |a )?(?!design|disso|isso|ela|ele|lista|plano)(.+?) (?:para|pra|como|em|por)\b/.exec(t)?.[1];
      // "o designzinho disso", "isso", "ela": é o plano da conversa, não um nome.
      const nome = plano && !/\b(design\w*|disso|isso|ela|ele|aquilo|tudo)\b/.test(plano) ? plano : undefined;
      return { tipo: "modelo", modelo: m[1], ...(nome ? { plano: nome } : {}) };
    }
  }

  // Preço: "o cabo foi 35", "o pendrive custou 29,90", "a limpeza sai por 100 reais".
  const pr = new RegExp(`^${ART}(.+?) (?:foi|custou|custa|sai|saiu|ficou|ta|esta|e) (?:por |de )?(?:uns |umas |uns )?(r\\$ ?)?(\\d+(?:[.,]\\d{1,2})?)(?: (?:reais|real|conto|pila|pratas))?${DO_PLANO}$`).exec(t);
  if (pr) {
    const preco = precoDe(`R$ ${pr[3]}`);
    if (preco !== null && preco > 0) return { tipo: "preco", item: pr[1], preco, ...(pr[4] ? { plano: pr[4] } : {}) };
  }

  // Tirar: "tira o tema", "remove o cabo do plano do Xbox".
  const rm = new RegExp(`^(?:tira|tire|tirar|remove|remova|remover|exclui|exclua)(?: tambem)? ${ART}(.+?)${DO_PLANO}$`).exec(t);
  if (rm) return { tipo: "remover", item: rm[1], ...(rm[2] ? { plano: rm[2] } : {}) };

  // Pôr numa seção: "põe um controle em Comprar", "adiciona o Órbita em Baixar no Xbox".
  const ad = new RegExp(`^(?:poe|bota|coloca|coloque|adiciona|adicione|acrescenta|inclui)(?: tambem)? ${ART}(.+?) (?:em|no|na) (comprar|baixar|fazer|[a-z]+)(?: (?:do|da|no|na) (?:plano )?(?:do |da |de )?(.+))?$`).exec(t);
  if (ad && !/\b(hoje|plano|lista|celular|pc|spotify|tela)\b/.test(ad[2])) {
    const itens = ad[1].split(/\s*(?:,| e )\s*/).map((x) => x.replace(new RegExp(`^${ART}`), "").trim()).filter((x) => x.length > 1);
    if (itens.length) return { tipo: "adicionar", itens, secao: ad[2], ...(ad[3] ? { plano: ad[3] } : {}) };
  }

  // Marcar: "comprei o pendrive", "já baixei o tema", "fiz a limpeza", "marca o cabo".
  const mk = new RegExp(`^(?:ja )?(?:comprei|baixei|fiz|terminei|instalei|assisti|paguei|conclui|peguei|resolvi|marca|marque|marcar)(?: ja)? ${ART}(.+?)(?: como (?:feito|feita|comprado|comprada|pronto|pronta))?${DO_PLANO}$`).exec(t);
  if (mk) return { tipo: "marcar", item: mk[1], ...(mk[2] ? { plano: mk[2] } : {}) };
  return null;
}

/** Item de um plano pelo nome falado, nos dois sentidos ("o pendrive de 64" ↔ "Pendrive 64GB"). Pura. */
export function itemDoPlano(p: Plano, falado: string): ItemPlano | undefined {
  const f = norm(falado);
  const titulos = p.itens.map((i) => ({ i, t: norm(i.titulo) }));
  const exato = titulos.find((x) => x.t === f) ?? titulos.find((x) => x.t.includes(f) && f.length >= 3) ?? titulos.find((x) => f.includes(x.t) && x.t.length >= 3);
  if (exato) return exato.i;
  // Palavras de 4+ letras em comum: só vale se um item ganhar sozinho.
  const palavras = f.split(" ").filter((w) => w.length >= 4);
  const pontos = titulos.map((x) => ({ i: x.i, n: palavras.filter((w) => x.t.includes(w)).length })).filter((x) => x.n > 0).sort((a, b) => b.n - a.n);
  return pontos.length && (pontos.length === 1 || pontos[0].n > pontos[1].n) ? pontos[0].i : undefined;
}

/** O plano citado pelo nome dentro da frase ("o Xbox", "lista do Xbox e compras"). Pura. */
export function planoCitado(ps: Plano[], trecho: string): Plano | undefined {
  const t = norm(trecho);
  if (!t) return undefined;
  const ativos = ps.filter((p) => !p.arquivado);
  return ativos.find((p) => norm(p.titulo) === t)
    ?? ativos.find((p) => norm(p.titulo).includes(t) || t.includes(norm(p.titulo)))
    ?? ativos.find((p) => t.split(" ").filter((w) => w.length >= 4).some((w) => norm(p.titulo).split(" ").includes(w)));
}

/** Qual plano e qual item, sem dúvida. Pura: `ps` vem em ordem do mais recente. */
export function resolverDireto(pd: PedidoDireto, ps: Plano[], frase: string): { plano: Plano; item?: ItemPlano } | null {
  const ativos = ps.filter((p) => !p.arquivado);
  if (!ativos.length) return null;
  const citado = pd.plano ? planoCitado(ativos, pd.plano) : undefined;
  if (pd.plano && !citado) return null;
  if (pd.tipo === "modelo") {
    // "troque o designzinho disso para seções" = o plano mais recente; com nome, o citado.
    const naFrase = citado ?? ativos.find((p) => norm(frase).includes(norm(p.titulo))) ?? planoCitado(ativos, norm(frase).replace(/\b(muda|troca|deixa|ajusta|lista|plano|afazeres|para|pra|como|em|secoes|sessoes|checklist|etapas|fichas|que|voce|fez|ela|seja|baseada|do|da|de|e)\b/g, " "));
    return { plano: naFrase ?? ativos[0] };
  }
  if (pd.tipo === "adicionar") {
    const secao = (p: Plano) => secoesDoPlano(p).find((s) => norm(s.nome) === norm(pd.secao))?.nome;
    const alvo = citado ?? ativos.find((p) => p.modelo === "secoes" && secao(p));
    return alvo && secao(alvo) ? { plano: alvo } : null;
  }
  const busca = citado ? [citado] : ativos;
  const achados = busca.map((p) => ({ plano: p, item: itemDoPlano(p, pd.item) })).filter((x) => x.item);
  return achados.length === 1 ? achados[0] as { plano: Plano; item: ItemPlano } : null;
}

/** O plano no formato do cartão do chat. Pura. */
export function resumoDoPlano(p: Plano): PlanoDaResposta {
  const { feitos, total } = progresso(p);
  const t = totalDoPlano(p);
  const linha = t.total > 0 ? `${reais(t.total)}${t.falta > 0 && t.falta !== t.total ? ` · falta ${reais(t.falta)}` : ""}${t.semPreco ? ` · ${t.semPreco} sem preço` : ""}` : undefined;
  return {
    id: p.id, titulo: p.titulo, emoji: p.emoji, modelo: p.modelo ?? "fichas", feitos, total,
    ...(linha ? { linhaDoTotal: linha } : {}),
    secoes: (p.modelo === "secoes" ? secoesDoPlano(p) : []).map((s) => ({ nome: s.nome, n: s.itens.length })),
  };
}

/**
 * Toda mudança da Ely num plano passa por aqui: guarda o retrato de antes (o "Desfazer" da bolha
 * volta a ele) e põe o cartão na resposta. `criado` = o plano não existia (desfazer apaga).
 */
export function mudancaDaEly<T extends Plano | null>(planoId: string | null, rotulo: string, fazer: () => T): T {
  const antes = planoId ? retratoDoPlano(planoId) : undefined;
  const depois = fazer();
  if (depois) registrarMudanca(antes, depois, rotulo);
  return depois;
}

function registrarMudanca(antes: Plano | undefined, depois: Plano, rotulo: string): void {
  registrarDesfazer(rotulo, () => {
    if (antes) { restaurarPlano(antes); return `Desfeito: o plano "${antes.titulo}" voltou como estava.`; }
    apagarPlano(depois.id);
    return `Desfeito: apaguei o plano "${depois.titulo}".`;
  });
  registrarPlano(resumoDoPlano(obterPlano(depois.id) ?? depois));
}

/**
 * Para as ferramentas da Ely: roda `fazer` e, se um plano mudou (ou nasceu), registra o desfazer e
 * o cartão. Compara o `atualizadoEm` de todos — são poucos planos e é um JSON pequeno.
 */
export async function comRetratoDosPlanos(rotulo: string, fazer: () => Promise<string>): Promise<string> {
  const antes = new Map(listarPlanos(true).map((p) => [p.id, structuredClone(p)]));
  const r = await fazer();
  const mudou = listarPlanos(true).find((p) => p.atualizadoEm !== antes.get(p.id)?.atualizadoEm);
  if (mudou) registrarMudanca(antes.get(mudou.id), mudou, rotulo.charAt(0).toUpperCase() + rotulo.slice(1));
  return r;
}

function contagem(p: Plano): string {
  const { feitos, total } = progresso(p);
  return `${feitos} de ${total}`;
}

/** Faz o pedido direto, se for um. `null` = segue para a Ely. */
export function fazerPedidoDireto(texto: string): string | null {
  const pd = lerPedidoDireto(texto);
  if (!pd) return null;
  const alvo = resolverDireto(pd, listarPlanos(), texto);
  if (!alvo) return null;
  const { plano, item } = alvo;
  switch (pd.tipo) {
    case "marcar": {
      if (!item) return null;
      if (item.feito) return `"${item.titulo}" já estava marcado em ${plano.titulo}.`;
      const p = mudancaDaEly(plano.id, `Marcou ${item.titulo}`, () => marcarItem(plano.id, item.id, true));
      return p ? `Marquei "${item.titulo}" em ${p.titulo} (${contagem(p)}).` : null;
    }
    case "remover": {
      if (!item) return null;
      const p = mudancaDaEly(plano.id, `Tirou ${item.titulo}`, () => removerItem(plano.id, item.id));
      return p ? `Tirei "${item.titulo}" de ${p.titulo}.` : null;
    }
    case "preco": {
      if (!item) return null;
      const p = mudancaDaEly(plano.id, `Preço de ${item.titulo}`, () => editarItem(plano.id, item.id, { preco: pd.preco, precoEstimado: null }));
      if (!p) return null;
      const t = totalDoPlano(p);
      return `Pronto: ${item.titulo} agora ${reais(pd.preco)}. Total de ${p.titulo}: ${reais(t.total)}${t.semPreco ? ` (${t.semPreco} sem preço)` : ""}.`;
    }
    case "modelo": {
      if ((plano.modelo ?? "fichas") === pd.modelo) return `${plano.titulo} já está em ${ROTULO_MODELO[pd.modelo].toLowerCase()}.`;
      const p = mudancaDaEly(plano.id, `${plano.titulo} em ${ROTULO_MODELO[pd.modelo]}`, () => editarPlano(plano.id, { modelo: pd.modelo }));
      if (!p) return null;
      const secs = pd.modelo === "secoes" ? secoesDoPlano(p).map((s) => `${s.nome} (${s.itens.length})`).join(", ") : "";
      return `Pronto: ${p.titulo} agora em ${ROTULO_MODELO[pd.modelo].toLowerCase()}${secs ? `: ${secs}` : ""}. Está na aba Hoje.`;
    }
    case "adicionar": {
      const secao = secoesDoPlano(plano).find((s) => norm(s.nome) === norm(pd.secao))!.nome;
      const itens = pd.itens.map((x) => ({ titulo: x.replace(/\s*(?:por |de )?(?:uns |umas )?r?\$?\s*\d+(?:[.,]\d{1,2})?\s*(?:reais)?$/i, "").trim() || x, secao, ...(precoDe(x) !== null ? { preco: precoDe(x)! } : {}) }));
      const p = mudancaDaEly(plano.id, `Pôs em ${secao}`, () => adicionarItens(plano.id, itens.map((i) => ({ ...i, titulo: i.titulo.charAt(0).toUpperCase() + i.titulo.slice(1) }))));
      return p ? `Pus em ${secao} de ${p.titulo}: ${itens.map((i) => i.titulo).join(", ")}.` : null;
    }
  }
}
