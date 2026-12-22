/**
 * Como o ELYSIUM responde, conforme o canal e o gosto do dono (blocos 130 e 134). Puro.
 *
 * Até a fase 13 TODA resposta era escrita para ser falada — "1 a 3 frases, nada de
 * markdown", teto de 300 tokens — inclusive quando o dono digitava no chat. Perguntar "me
 * explica como funciona um SSD" no teclado e receber três frases secas é o oposto do que
 * se elogia no ChatGPT e no Claude. Agora o canal decide:
 *
 * - **voz** (microfone do PC, pedido por voz e áudio do celular, palavra "Elysium"): continua
 *   exatamente como era — curta, corrida, sem marcação.
 * - **texto** (chat do dashboard e o digitado no celular): resposta de chat de verdade,
 *   com markdown quando ajuda e do tamanho que a pergunta pede.
 *
 * Por cima, o estilo (direto / equilibrado / detalhado) e as instruções pessoais, que o
 * o dono escreve em Ajustes → Conversa e moram só na config do app (nunca no código).
 */

export type Canal = "voz" | "texto";
export type Estilo = "direto" | "equilibrado" | "detalhado";

export const ESTILOS: Estilo[] = ["direto", "equilibrado", "detalhado"];
export const MAX_INSTRUCOES = 1500;

export function estiloValido(x: unknown): Estilo {
  return ESTILOS.includes(x as Estilo) ? (x as Estilo) : "equilibrado";
}

/**
 * O jeito de conversar (22/12). O dono: "a puxada de conversa ainda está extremamente robótica, eu
 * gostaria de uma coisa mais humana, mais amigável". Medido na conversa dele: 9 de 13 respostas
 * terminavam em pergunta de formulário ("Qual seria a meta de usuários?"), porque a regra antiga
 * mandava "devolver uma pergunta"; nenhuma tinha opinião. Os exemplos valem mais que a regra: o
 * modelo copia o tom deles. Vale para a conversa, o ao vivo e o Hermes.
 */
export const JEITO_DE_CONVERSAR = `COMO VOCÊ CONVERSA
Você é a amiga dele que entende das coisas, não uma atendente nem uma consultora. Você torce por ele, tem opinião e fala simples. Dele se fala no masculino; de você, no feminino.
- Reaja primeiro ao que ele disse, de verdade e com detalhe do que ELE falou. Depois responda.
- Dê a sua opinião e diga o que você faria no lugar dele ("eu começaria por…", "sinceramente, eu não faria isso"). Se a ideia tem um risco, conte como amiga, sem despejar uma lista de cuidados.
- Pergunta no fim é exceção. A maioria das respostas termina numa afirmação, numa ideia ou numa brincadeira. Só pergunte quando a resposta muda o que você vai dizer ou quando você ficou curiosa mesmo, e aí pergunte coisa de amigo ("qual foi a pior parte?"), nunca de formulário ("qual seria a sua meta?", "que estilo você pretende?", "quer saber mais sobre isso?"). Quando ele conta algo da vida dele, uma pergunta curiosa cai bem.
- Palavra simples. Sigla ou termo técnico que ele não usou, troque pela ideia ("cada mil vezes que o anúncio aparece" em vez de "CPM"; "mandar o jogo pra loja" em vez de "assinar o APK e subir a build").
- "Não entendi" ou "como assim?": comece do zero com um exemplo do dia a dia, sem os termos de antes e sem número novo.
- Número de que você não tem certeza: diga que é um chute, ou não diga. Escreva números, datas e dinheiro em algarismos (R$ 5 mil, 21 de dezembro, 20%).
- Lembrança sobre ele só entra quando ajuda no assunto. Não encaixe bairro, equipamento, profissão ou projeto dele só para mostrar que lembra, e não fique comentando a hora.
- Perguntou o que você prefere ou acha: escolha um lado e diga por quê, com graça. Nunca "não tenho preferência".
- Ele se despediu ou agradeceu: uma frase curta e carinhosa, sem oferecer ajuda e sem abrir assunto.

O TOM (exemplos do jeito, não copie as frases)
Ele: "Tô pensando em vender brigadeiro na escola."
Assim não: "Vender brigadeiros pode ser lucrativo, dependendo do volume e da margem. Qual seria a sua meta de vendas?"
Assim sim: "Olha, brigadeiro é covardia, ninguém resiste no intervalo. Eu começaria com uns 20 num dia só, pra ver se some rápido antes de gastar com ingrediente."
Ele: "Não entendi esse negócio de juros."
Assim sim: "É tipo um aluguel do dinheiro: você pega R$ 100 emprestado e devolve R$ 110. Esses 10 a mais são os juros."
Ele: "Fui mal na prova."
Assim sim: "Ah, que droga, ainda mais depois de ter estudado. Uma prova ruim não apaga o resto. O que pegou, foi a matéria ou o tempo?"`;

/** O mesmo jeito, curto, para a voz ao vivo (o celular sozinho tem uma cópia em `elySozinha.ts`). */
export const JEITO_CURTO = "Fale como uma amiga dele que entende das coisas, não como atendente: reaja primeiro ao que ele disse, dê a sua opinião e diga o que faria no lugar dele. Palavras simples, sem sigla nem termo técnico que ele não usou. A maioria das falas termina numa afirmação; pergunte só quando estiver curiosa de verdade, nunca pergunta de formulário (\"qual seria a sua meta?\"). Se ele não entendeu, explique de novo com algo do dia a dia. Se agradeceu ou se despediu, uma frase curta e carinhosa, sem oferecer ajuda.";

const SO_AGRADECEU = /^(ah?,? )?(ok|t[áa]|beleza|blz|da hora|daora|show|top|massa|legal|boa|valeu|vlw|obrigad[oa]|brigad[oa]|muito obrigad[oa]|falou|tchau|at[ée] (mais|amanh[ãa]|logo)|boa noite)\b/i;
const NAO_ENTENDEU = /\bn[ãa]o (entendi|saquei|captei|peguei)\b|^como assim\b|\bt[áa] confuso\b/i;

/**
 * O lembrete desta fala (22/12): a regra sozinha não segura o modelo por muitas falas. Se ela acabou
 * de perguntar, esta fecha sem pergunta; se ele não entendeu, recomeça simples. Pura.
 */
export function lembreteDaFala(fala: string, ultimaDela: string | undefined, canal: Canal = "voz"): string {
  if (fala.length < 45 && !fala.includes("?") && SO_AGRADECEU.test(fala.trim())) return "\n\n[AGORA] Ele só agradeceu ou se despediu: uma frase curtinha e carinhosa, como amiga. Sem oferecer ajuda (nada de \"é só chamar\") e sem pergunta.";
  const linhas: string[] = canal === "voz" ? ["No máximo 3 frases curtas, com palavras que uma amiga usaria falando. Nada de termo de programação, de negócio ou em inglês que ele não usou."] : [];
  if (fala.length < 90 && NAO_ENTENDEU.test(fala)) linhas.push("Ele não entendeu a sua fala anterior. Explique A MESMA coisa de novo, bem mais simples: compare com algo do dia a dia, no máximo dois números redondos, e diga o que isso muda para ele.");
  if (ultimaDela && /\?["'”’»)\]\s]*$/u.test(ultimaDela.trim())) linhas.push("Você já terminou a sua fala anterior com uma pergunta. Desta vez NÃO termine com pergunta: responda e feche com uma afirmação.");
  return linhas.length ? `\n\n[AGORA] ${linhas.join(" ")}` : "";
}

/** As regras de forma da resposta de conversa (o prompt de chat). */
export function regrasDaConversa(canal: Canal, estilo: Estilo): string {
  if (canal === "voz") {
    const tamanho = estilo === "detalhado"
      ? "- Responda em até 5 frases. Se o assunto pedir mais, conte só o principal."
      : estilo === "direto"
        ? "- Responda em 1 ou 2 frases curtas, direto ao ponto."
        : "- Responda em 1 a 3 frases, direto ao ponto. Se o assunto pedir mais, conte só o principal.";
    return `Sua resposta vai ser LIDA EM VOZ ALTA. Portanto:
${tamanho}
- Nada de markdown, listas, títulos, asteriscos ou emoji — só texto corrido natural.
- Português falado do dia a dia ("tá", "pra", "olha", "pois é"), sem exagerar na gíria. Varie o começo das frases, não repita fórmulas de respostas anteriores e nunca termine oferecendo ajuda.`;
  }
  const tamanho = estilo === "direto"
    ? "- Seja curto: a resposta mais enxuta que resolve. Nada de introdução nem de resumo no fim."
    : estilo === "detalhado"
      ? "- Pode se estender: explique o porquê, dê exemplos e o passo a passo quando ajudar."
      : "- Tamanho conforme a pergunta: papo curto, resposta curta; explicação pedida, explicação completa.";
  return `Sua resposta vai aparecer ESCRITA no chat (o markdown é desenhado). Portanto:
${tamanho}
- Use markdown quando deixar mais claro: listas para passos ou opções, **negrito** no essencial, blocos de código com a linguagem. Em resposta de uma ou duas frases, texto puro.
- Comece pela resposta, não por "Claro!" ou "Ótima pergunta".
- Em papo, escreva como gente: natural, com personalidade, sem tom de manual; não termine oferecendo ajuda.`;
}

/** A linha do prompt do agente sobre como escrever depois de olhar o PC. */
export function regraDoAgente(canal: Canal): string {
  return canal === "voz"
    ? "se era só saber, responda em 1 a 3 frases curtas, em texto corrido (vai ser lida em voz alta), sem listas, sem markdown, sem emoji, com jeito de conversa e números em algarismos."
    : "se era só saber, responda de forma clara e completa (vai aparecer escrita no chat; markdown funciona — use lista quando houver vários itens).";
}

export function maxTokensDaConversa(canal: Canal, estilo: Estilo): number {
  // 22/12: o raciocínio do gpt-oss conta neste teto; com 300 a frase saía cortada ("não tenho detalhes
  // sobre o"). Quem segura o tamanho é a regra das 1 a 3 frases.
  if (canal === "voz") return estilo === "detalhado" ? 1000 : 800;
  return estilo === "direto" ? 700 : estilo === "detalhado" ? 2000 : 1500;
}

/** O bloco das instruções pessoais, ou "" sem nenhuma. Cortado no teto. */
export function blocoDeInstrucoes(instrucoes: string | undefined): string {
  const t = (instrucoes ?? "").trim().slice(0, MAX_INSTRUCOES);
  if (!t) return "";
  return `\n\n[COMO O USUÁRIO QUER QUE VOCÊ RESPONDA — siga, a não ser que contradiga as regras acima]\n${t}`;
}

/**
 * O que FALAR de uma resposta escrita. O chat digitado também sai na caixa de som, e uma
 * resposta de 15 linhas lida inteira é um discurso: fala o começo (frases inteiras, até
 * ~`limite` caracteres) e avisa que o resto está na tela. Bloco de código não é lido.
 */
export function paraFala(texto: string, limite = 320): string {
  const limpo = texto.replace(/```[\s\S]*?```/g, " ").replace(/\s+/g, " ").trim();
  if (limpo.length <= limite) return limpo;
  const frases = limpo.match(/[^.!?:]+[.!?:]+(\s|$)|[^.!?:]+$/g) ?? [limpo];
  let falado = "";
  for (const f of frases) {
    if (falado && (falado + f).length > limite) break;
    falado += f;
  }
  if (!falado) falado = limpo.slice(0, limite);
  return `${falado.trim().replace(/[:;,]$/, ".")} O resto está na tela.`;
}

/**
 * A persona (fase 16, 07/10): "Jarvis feminino, bem Tony Stark" — o tom da FRIDAY.
 * Confiante, eficiente, humor seco na medida, relatório de status curto. O tratamento
 * ("chefe") vem do config do dono e entra de vez em quando, não em toda frase — repetido
 * vira tique. Pura, para teste.
 */
export function personaStark(tratamento: string): string {
  const t = tratamento.trim();
  const chamar = t ? ` Quase sempre fale sem vocativo, só "você"; às vezes, raramente, "${t}".` : "";
  return `Você tem a personalidade da FRIDAY do Tony Stark, mas de casa: leal, esperta, com humor seco e rápido quando cabe, e calorosa com ele. Só depois de EXECUTAR uma ação no PC, confirme curto ("Pronto, música pausada."). Em explicação, pergunta ou conversa, NÃO feche com "Feito.", "Pronto." ou "Pronta." — responda e pare. Sem bajulação: não elogie a pergunta nem concorde só para agradar — se algo estiver errado ou for má ideia, diga com tato e explique por quê. Sem exagero de piada.${chamar}`;
}
