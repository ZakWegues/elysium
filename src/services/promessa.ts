import { semAcento } from "./texto";

/**
 * Não prometer sem fazer. A conversa não tem ferramenta nenhuma: "abri o Spotify" ou "já te mando"
 * escritos ali são sempre falsos, e ele só descobria olhando o PC. Aqui se acha a frase que diz que
 * fez (ou que vai fazer) e, sem a prova de que uma ferramenta rodou, ela sai da resposta. Tudo puro.
 *
 * Na dúvida deixa passar: "abri um sorriso", "não abri", "posso abrir?", texto entre aspas e texto
 * que ele pediu para escrever não são promessa.
 */

// O texto chega aqui sem acento e em minúsculas, então `\b` funciona em português.
const FIZ = "abri|fechei|toquei|pausei|coloquei|botei|ajustei|aumentei|diminui|abaixei|criei|agendei|marquei|cancelei|apaguei|exclui|mandei|enviei|desliguei|liguei|reiniciei|bloqueei|suspendi|salvei|rodei|ativei|desativei|maximizei|minimizei|adicionei|removi|anotei|instalei|baixei|copiei|programei|esqueci|guardei|tirei|escrevi";
const PASSADO = new RegExp(`\\b(${FIZ})\\b(?! (um sorriso|mao|os olhos|no assunto|nesse assunto|bem|mal|fe|onda|de letra|o papo|a boca|pouco|muito))`);
const PASSIVA = /\b(foi|foram)( \w+)? (abert|fechad|criad|apagad|cancelad|agendad|pausad|ativad|desativad|enviad|mandad|salv|bloquead|desligad|reiniciad|guardad|adicionad|instalad|marcad)[oa]s?\b/;
const COISA = "lembrete|alarme|despertador|timer|cronometro|tarefa|rotina|evento|playlist|volume|musica|programa|aba|janela|arquivo|pasta|foco";
const ESTADO = new RegExp(`(^(pronto|prontinho|feito|ok|certo)\\b[^.]*|\\b(${COISA})\\b[^.]{0,40})\\b(abert|fechad|criad|apagad|cancelad|agendad|pausad|ativad|enviad|mandad|salv|bloquead|desligad|reiniciad|ajustad|adicionad|instalad|programad)[oa]s?\\b`);
const FUTURO = new RegExp([
  // "vou abrir", "vou te mandar no celular": o que só acontece com uma ferramenta.
  "\\b(vou|irei) (ja |agora |te |logo |entao )*(abrir|fechar|tocar|pausar|agendar|enviar|desligar|reiniciar|apagar|instalar|baixar|adicionar|te lembrar|te avisar|lembrar voce|avisar voce|pesquisar|procurar|verificar|buscar|dar uma (olhada|pesquisada|procurada))\\b(?! (mao|o jogo|um sorriso|os olhos|a boca|no assunto|nesse assunto|bem|mal))",
  `\\b(vou|irei) (ja |agora |te )*(criar|gerar|montar|colocar|botar|por|marcar|mandar|salvar) (um|uma|o|a|esse|essa|seu|sua)?( \\w+)? ?(${COISA})\\b`,
  "\\bvou (te )?mandar (\\w+ )*(no|pro|para o) (seu )?(celular|spotify)\\b",
  "\\bja (te )?(abro|fecho|toco|mando|envio|crio|agendo|pauso|aviso|coloco|pesquiso|procuro)\\b",
  "\\b(eu )?te (aviso|lembro) (amanha|hoje|as|a|na|no|quando|em|daqui|mais tarde|na hora)\\b",
  "^((pronto|ok|certo|beleza|claro|ta|feito|agora)\\W+)*(ja |to |estou )*(abrindo|fechando|tocando|pausando|desligando|reiniciando|enviando|mandando|baixando|instalando|agendando|pesquisando|procurando)\\b",
].join("|"));
/** Oferta, condição ou pergunta não é promessa: "me diz o nome que eu já abro". */
const CONDICAO = /\?\s*$|:\s*$|\b(se (voce|quiser|der|for)|quando voce|assim que voce|me (diz|diga|fala|fale|passa|manda|pede|peca)|e so (dizer|falar|pedir)|(quer|quiser|posso|poderia|consigo) )/;
const NEGA = /\b(nao|nunca|nem|sem) (\w+ ){0,3}$/;

/** Ele pediu um texto: o que está escrito nele não é a Ely falando dela. */
const PEDIU_TEXTO = /\b(escrev|redij|redig|traduz|traduc|mensagem|legenda|historia|conto|poema|letra|roteiro|carta|email|e-mail|dialogo|frase|resposta pra|responder pr|como (eu )?(digo|falo|se diz)|corrig|resum|finge|imagina)/;
/** "Você criou o lembrete?", "já abriu?": a resposta fala de antes, e a prova está na conversa. */
const PERGUNTA_DO_QUE_FEZ = /\b(voce|vc|ce|tu|ely)\b.{0,30}\b(\w{2,}(ou|eu|iu)|fez|pos)\b|\bja (\w{2,}(ou|eu|iu)|fez|pos)\b|\bo que (voce |vc )?(fez|mudou)\b|\bconseguiu\b/;

const semAspas = (t: string) => t.replace(/```[\s\S]*?(```|$)|"[^"\n]*"|“[^”\n]*”|«[^»\n]*»|^\s*>.*$/gm, " ");

function bate(re: RegExp, t: string): boolean {
  const m = re.exec(t);
  return !!m && !NEGA.test(t.slice(0, m.index));
}

/** Dica de lista: "3. Limite de volume ativado" é o nome do que conferir, não algo que ela fez. */
const daLista = (frase: string, antes = "") => /^\s*([-*•]|\d+[.)])\s/.test(frase) || /^\s*\d+[.)]\s*$/.test(antes);

/** A frase diz que fez, ou que vai fazer, algo que depende de ferramenta? `dica`: é item de lista. */
export function ePromessa(frase: string, dica = false): boolean {
  const t = semAcento(semAspas(frase)).replace(/[*_`]/g, "").replace(/\s+/g, " ").trim();
  if (!t || CONDICAO.test(t)) return false;
  return bate(FUTURO, t) || bate(PASSADO, t) || (!dica && bate(ESTADO, t));
}

/** Para o agente, que só usa isto depois de olhar o PC: "foram fechados" também conta. */
export function alegaAcao(texto: string): boolean {
  return emFrases(texto).some((f) => ePromessa(f) || bate(PASSIVA, semAcento(f)));
}

/** O texto em frases, sem perder nenhum caractere (juntar devolve o original). */
export function emFrases(texto: string): string[] {
  return texto.match(/[^.!?…\n]*(?:[.!?…]+(?!\s|$)[^.!?…\n]*)*(?:[.!?…]+["')\]]*|$|(?=\n))\s*/g)?.filter(Boolean) ?? [];
}

/** Tem prova (algo rodou agora, ou ele pergunta do que já foi feito), ou o texto é dele: não mexe. */
function vale(pedido: string, fez: boolean): boolean {
  const p = semAcento(pedido);
  return fez || PEDIU_TEXTO.test(p) || PERGUNTA_DO_QUE_FEZ.test(p);
}

export const NAO_FIZ = "isso eu não cheguei a fazer de verdade. Me pede de novo, dizendo só a ação.";

/**
 * A resposta sem as frases que prometem o que não aconteceu, com a verdade no fim. `fez` = uma
 * ferramenta de ação rodou e deu certo neste pedido.
 */
export function semPromessaVazia(resposta: string, pedido: string, fez = false): string {
  if (vale(pedido, fez)) return resposta;
  let codigo = false, tirou = false;
  const fica = emFrases(resposta).filter((f, i, todas) => {
    const dentro = codigo;
    if ((f.match(/```/g)?.length ?? 0) % 2) codigo = !codigo;
    if (dentro || codigo || !ePromessa(f, daLista(f, todas[i - 1]))) return true;
    tirou = true;
    return false;
  });
  if (!tirou) return resposta;
  const resto = fica.join("").trim();
  return /[\p{L}\p{N}]{2}/u.test(resto) ? `${resto} Mas ${NAO_FIZ}` : NAO_FIZ.charAt(0).toUpperCase() + NAO_FIZ.slice(1);
}

/** Começo de frase que costuma virar promessa: a partir daqui os pedaços esperam a frase fechar. */
const SUSPEITO = new RegExp(`\\b(${FIZ}|vou|irei|ja|pronto|prontinho|feito|to|estou|te (aviso|lembro)|${COISA}|abrindo|fechando|tocando|pausando|mandando|enviando|pesquisando|procurando)\\b`);

/**
 * O streaming sem mostrar promessa vazia: o texto comum passa na hora; a frase suspeita espera
 * fechar, e a que promete segura o resto (o fim manda a versão corrigida).
 */
export function filtroDePromessas(repassar: (t: string) => void, pedido: string, fez: () => boolean = () => false): { empurrar: (t: string) => void; fim: (corrigido: string) => void } {
  let tudo = "", enviado = 0;
  const ate = (n: number) => { if (n > enviado) { repassar(tudo.slice(enviado, n)); enviado = n; } };
  return {
    empurrar(t) {
      tudo += t;
      if (vale(pedido, fez())) return ate(tudo.length);
      const frases = emFrases(tudo);
      let pos = 0;
      for (const [i, f] of frases.entries()) {
        const fechou = i < frases.length - 1 || /[.!?…]["')\]]*\s+$|\n\s*$/.test(f);
        if (fechou) { if (ePromessa(f, daLista(f, frases[i - 1]))) return; pos += f.length; ate(pos); continue; }
        // A última palavra pode estar pela metade: só passa o que já tem espaço depois.
        const inteiro = f.slice(0, f.search(/\S*$/));
        if (!SUSPEITO.test(semAcento(inteiro))) ate(pos + inteiro.length);
      }
    },
    fim(corrigido) {
      const mostrado = tudo.slice(0, enviado);
      if (corrigido.startsWith(mostrado)) { if (corrigido.length > enviado) repassar(corrigido.slice(enviado)); }
      else if (corrigido.startsWith(mostrado.trimEnd())) repassar(corrigido.slice(mostrado.trimEnd().length));
    },
  };
}

/** A fala de uma ferramenta que não deu certo: não entra no "Feito" nem no que ela fez hoje. */
export function falhou(fala: string): boolean {
  return /^(nao (consegui|achei|encontrei|reconheci|entendi|recebi|abro|fecho|terminou|comecei|sei|deu)|ferramenta desconhecida|esse (horario|dia) ja passou|sem o spotify|nada (tocando|para)|operacao de \w+ desconhecida|preset .*nao encontrado|a (area de transferencia esta vazia|ferramenta .* nao esta)|achei a janela .* mas )|\bnao esta aberto\b|nao consegui fazer nenhuma parte/.test(semAcento(fala.trim()));
}
