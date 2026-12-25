/**
 * Texto escrito para o olho → texto para o ouvido (fase 18, 08/10). Pura.
 *
 * A pesquisa sobre assistentes de voz foi unânime: números, datas e unidades por extenso,
 * sem símbolos que a voz lê errado. A voz neural lia "16h" como "dezesseis agá", "15/10" como
 * "quinze barra dez", "3×10–12" como "três vezes dez traço doze" e "R$ 12,50" quebrado. O
 * resumo do dia (com treino, calorias e horários) é exatamente esse tipo de texto.
 *
 * Os números continuam em algarismo: a voz pt-BR lê "16" e "2830" bem — o que ela erra é o
 * que vem colado neles.
 */

const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];

/** Hora é feminina: "às 2 e 30" a voz lia "às dois e trinta". */
const HORA_FEMININA: Record<number, string> = { 1: "uma", 2: "duas", 21: "vinte e uma", 22: "vinte e duas" };

function hora(h: number, m: number): string {
  if (h === 0) return m ? `meia-noite e ${m}` : "meia-noite";
  if (h === 12 && m === 0) return "meio-dia";
  return m ? `${HORA_FEMININA[h] ?? h} e ${m}` : h === 1 ? "1 hora" : `${h} horas`;
}
/** "às 12h" → "ao meio-dia", "das 0h" → "da meia-noite". */
const ARTIGO: Record<string, [string, string]> = { "às": ["ao", "à"], as: ["o", "a"], das: ["do", "da"], pelas: ["pelo", "pela"] };

/** Unidade → singular e plural. As de uma letra valem só como estão ("5 M" não é metro). */
const UNIDADES: Record<string, [string, string]> = {
  kcal: ["caloria", "calorias"], kg: ["quilo", "quilos"], g: ["grama", "gramas"], mg: ["miligrama", "miligramas"],
  "km/h": ["quilômetro por hora", "quilômetros por hora"], km: ["quilômetro", "quilômetros"], m: ["metro", "metros"],
  cm: ["centímetro", "centímetros"], mm: ["milímetro", "milímetros"],
  ml: ["mililitro", "mililitros"], l: ["litro", "litros"], L: ["litro", "litros"],
  min: ["minuto", "minutos"], s: ["segundo", "segundos"], ms: ["milissegundo", "milissegundos"],
  kb: ["kilobyte", "kilobytes"], mb: ["megabyte", "megabytes"], gb: ["gigabyte", "gigabytes"], tb: ["terabyte", "terabytes"],
  "mb/s": ["megabyte por segundo", "megabytes por segundo"], mbps: ["megabit por segundo", "megabits por segundo"], gbps: ["gigabit por segundo", "gigabits por segundo"],
  hz: ["hertz", "hertz"], khz: ["quilohertz", "quilohertz"], mhz: ["megahertz", "megahertz"], ghz: ["gigahertz", "gigahertz"],
  W: ["watt", "watts"], V: ["volt", "volts"], kwh: ["quilowatt-hora", "quilowatts-hora"], mah: ["miliampere-hora", "miliamperes-hora"],
};
const UNIDADE = new RegExp(`(?<![\\d.,])(\\d+(?:[.,]\\d+)*)\\s*(${Object.keys(UNIDADES).sort((a, b) => b.length - a.length).join("|")})(?![\\p{L}\\d/])`, "giu");

const MOEDAS: Record<string, [string, string]> = { "R$": ["real", "reais"], "US$": ["dólar", "dólares"], "€": ["euro", "euros"] };

const ORDINAIS = ["", "primeir", "segund", "terceir", "quart", "quint", "sext", "sétim", "oitav", "non", "décim"];
function ordinal(n: string, fim: "o" | "a"): string {
  return ORDINAIS[Number(n)] ? ORDINAIS[Number(n)] + fim : `${n}${fim === "o" ? "º" : "ª"}`;
}
/** "2° dia" (com o sinal de grau) é ordinal; "28° agora" é temperatura. */
const PEDE_ORDINAL = "(?=\\s+(?:lugar|dia|ano|andar|turno|colocad|semestre|bimestre|trimestre|tempo|round|passo|jogo|gol|treino|exercício|de (?:janeiro|fevereiro|março|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro)))";

const digitos = (...partes: string[]) => partes.map((p) => [...p].join(" ")).join(", ");

/** "2x1" é placar, "3x10" é treino, "1920x1080" é medida: decide pelo tamanho e pelo que veio antes. */
function porOuSeries(a: string, sinal: string, b: string, antes: string): string {
  if (Number(a) > 10) return `${a} por ${b}`;
  const treino = /s[ée]rie|treino|supino|agacha|rosca|remada|desenvolv|repeti|exerc/i.test(antes);
  const placar = /placar|ganh|venc|perd|empat|jogo|derrot|termin|virou|gol/i.test(antes);
  return !treino && (placar || (sinal === "x" && Number(b) <= 4)) ? `${a} a ${b}` : `${a} séries de ${b}`;
}

// ── matemática (fase 20, bloco 206) ────────────────────────────────────────────────

const SOBRESCRITO: Record<string, string> = { "⁰": "0", "¹": "1", "²": "2", "³": "3", "⁴": "4", "⁵": "5", "⁶": "6", "⁷": "7", "⁸": "8", "⁹": "9" };
const ORDINAL_DA_FRACAO: Record<number, [string, string]> = {
  2: ["meio", "meios"], 3: ["terço", "terços"], 4: ["quarto", "quartos"], 5: ["quinto", "quintos"],
  6: ["sexto", "sextos"], 7: ["sétimo", "sétimos"], 8: ["oitavo", "oitavos"], 9: ["nono", "nonos"], 10: ["décimo", "décimos"],
};

const FUNCAO: Record<string, string> = { sen: "seno", sin: "seno", cos: "cosseno", tg: "tangente", tan: "tangente", ln: "logaritmo natural", log: "log" };

function potencia(n: string): string {
  if (n === "2") return " ao quadrado";
  if (n === "3") return " ao cubo";
  return ` elevado a ${n}`;
}

function fracao(a: string, b: string): string {
  const den = Number(b);
  const nome = ORDINAL_DA_FRACAO[den];
  return nome ? `${a} ${Number(a) === 1 ? nome[0] : nome[1]}` : `${a} sobre ${b}`;
}

/**
 * Símbolos que a voz nunca lê direito, em qualquer conversa: "x²" saía "x dois", "√9"
 * sumia, "≠" ficava mudo. Seguros sempre — nenhum deles aparece em texto comum. Pura.
 */
export function simbolosParaOuvido(texto: string): string {
  return texto
    .replace(/([⁰¹²³⁴⁵⁶⁷⁸⁹]+)/g, (_m, s: string) => potencia([...s].map(c => SOBRESCRITO[c]).join("")))
    .replace(/√\s*\(([^)]{1,40})\)/g, " raiz quadrada de $1")
    .replace(/√\s*(\w+)/g, " raiz quadrada de $1")
    .replace(/∛\s*(\w+)/g, " raiz cúbica de $1")
    .replace(/π/g, " pi ")
    .replace(/≠/g, " diferente de ")
    .replace(/≥/g, " maior ou igual a ")
    .replace(/≤/g, " menor ou igual a ")
    .replace(/≈/g, " aproximadamente ")
    .replace(/±/g, " mais ou menos ")
    .replace(/∞/g, " infinito ")
    .replace(/Δ/g, " delta ")
    .replace(/÷/g, " dividido por ");
}

/**
 * Conta escrita → conta falada, só no modo matemática/ciências/estudo: lá "3/4" é fração
 * e "2*3" é vezes; fora dele, "3/4" é data e "3×10" é série de treino. Vem ANTES da
 * limpeza do markdown (que comia o "*" da multiplicação) e das regras de data. Pura.
 */
export function matematicaParaOuvido(texto: string): string {
  return simbolosParaOuvido(texto
    // LaTeX que o modelo às vezes manda: \frac{a}{b}, \sqrt{x}, x^{2}, \cdot, $…$.
    .replace(/\\[()[\]]/g, " ")
    .replace(/(?<!R)\$/g, " ")
    .replace(/\\d?frac\{([^{}]{1,30})\}\{([^{}]{1,30})\}/g, (_m, a: string, b: string) => /^\d+$/.test(a) && /^\d+$/.test(b) ? fracao(a, b) : `${a} sobre ${b}`)
    .replace(/\\sqrt\{([^{}]{1,40})\}/g, " raiz quadrada de $1")
    .replace(/\\(cdot|times)/g, " vezes ")
    .replace(/\\div/g, " dividido por ")
    .replace(/\\(pi)\b/g, " pi ")
    .replace(/\\(leq?|le)\b/g, " menor ou igual a ")
    .replace(/\\(geq?|ge)\b/g, " maior ou igual a ")
    .replace(/\\(neq?|ne)\b/g, " diferente de ")
    .replace(/\\(left|right)\b/g, "")
    .replace(/\^\{([^{}]{1,10})\}/g, (_m, n: string) => potencia(n.trim()))
    .replace(/\^\s*\(?(-?\w+)\)?/g, (_m, n: string) => potencia(n))
    // Funções: "sen(x)", "cos x", "log 100".
    // Só com parêntese ou com um argumento curto: "sentido" e "costa" não são função.
    .replace(/\b(sen|sin|cos|tg|tan|ln|log)\s*\(([^()]{1,30})\)/g, (_m, f: string, x: string) => `${FUNCAO[f]} de ${x}`)
    .replace(/\b(sen|sin|cos|tg|tan)\s+(x|y|θ|α|β|\d+°?)(?!\w)/g, (_m, f: string, x: string) => `${FUNCAO[f]} de ${x}`)
    // Fração simples "3/4" — mas não data: "3/4 às 14h", "dia 3/4", "3/4/2026".
    .replace(/(^|[^\w/])(\d{1,2})\/(\d{1,2})(?![\w/])(?!\s*(?:às|as|de 20\d\d)\b)/g, (m, antes: string, a: string, b: string, i: number, todo: string) =>
      /\bdia\s*$/i.test(todo.slice(0, i + antes.length)) || Number(b) === 0 ? m : `${antes}${fracao(a, b)}`)
    // Operadores.
    // Itálico de markdown ("o *x* é") antes do "vezes": sem isto virava "o vezes x* é".
    .replace(/(^|[^\w*])\*([^*\s][^*\n]*?)\*(?!\*)/g, "$1$2")
    .replace(/(\d|\))\s*[*×·]\s*(?=[\w(])|([a-z])\s*[×·]\s*(?=[\w(])/gi, (_m, a?: string, b?: string) => `${a ?? b} vezes `)
    .replace(/\s+\/\s+/g, " dividido por ")
    .replace(/\s*=\s*/g, " igual a ")
    .replace(/\s+\+\s+|(?<=\d)\+(?=\d)/g, " mais ")
    // Menos só ENTRE operandos: "- isole x" de uma lista e o travessão da prosa ficam.
    // Operando = número, ")", potência ou variável de UMA letra ("2x - 4", "x - 3"); "x - divida"
    // tem palavra do outro lado e fica como está.
    .replace(/(?<=(?:\d|\)|[²³]|(?<![a-zà-ú])[a-z]|ao quadrado|ao cubo))\s+[−-]\s+(?=(?:\d|\(|√|[a-z](?![a-zà-ú])))|(?<=\d)[−](?=\d)/gi, " menos ")
    .replace(/(^|[\s(=])[−-](?=\d)/g, "$1menos ")
    .replace(/[()]/g, " ")
    .replace(/\s{2,}/g, " "));
}

export function paraOuvido(texto: string): string {
  return simbolosParaOuvido(texto
    .replace(/(\d)\s*(km|cm|mm|m)([²³])/g, (_m, n: string, u: string, p: string) => `${n} ${UNIDADES[u][1]} ${p === "²" ? "quadrados" : "cúbicos"}`))
    // Siglas que a voz lê errado: soletra o que é palavra, ou lê "IA" como o verbo "ia".
    .replace(/\bIA(s?)\b/g, (_m, p: string) => `i-á${p}`)
    .replace(/\b(ETEC|FATEC|ENEM|RAM)(s?)\b/g, (_m, x: string, p: string) => x[0] + x.slice(1).toLowerCase() + p)
    .replace(/\s*&\s*/g, " e ")
    .replace(/\bn[º°]\s*(?=\d)/gi, "número ")
    // Telefone e CEP: algarismo por algarismo (antes de datas, faixas e milhares).
    .replace(/\((\d{2})\)\s?(9?\d{4})[-\s]?(\d{4})\b/g, (_m, d: string, a: string, b: string) => digitos(d, a, b))
    .replace(/\b(\d{2})\s(9\d{4})-?(\d{4})\b/g, (_m, d: string, a: string, b: string) => digitos(d, a, b))
    .replace(/\b(9\d{4})-(\d{4})\b|\b(\d{5})-(\d{3})\b/g, (_m, a?: string, b?: string, c?: string, d?: string) => digitos(a ?? c!, b ?? d!))
    .replace(/\b(0800)\s?(\d{3})\s?(\d{4})\b/g, (_m, a: string, b: string, c: string) => digitos(a, b, c))
    // Faixa de preço e de horário: "R$ 10-20" → "10 a 20 reais"; "8h-12h" → "8 horas ao meio-dia".
    .replace(/(R\$|US\$|€)\s?(\d+)\s*[-–]\s*(?=\d)/g, "$2 a $1 ")
    .replace(/(\d{1,2}h(?:\d{2})?)\s*[-–]\s*(?=\d{1,2}h)/g, "$1 às ")
    // Dinheiro: "R$ 1.234,50" → "1234 reais e 50 centavos"; "R$ 2,5 milhões" → "2,5 milhões de reais".
    // Milhar com ponto primeiro; senão o número inteiro (sem isso "R$ 12345" virava "123 reais45").
    .replace(/(US\$|R\$|€)\s?(\d{1,3}(?:\.\d{3})+|\d+)(?:,(\d{1,2}))?(?!\d)(?:\s*(mil(?:h(?:ão|ões))?|bilh(?:ão|ões))(?!\p{L}))?/gu, (_m, moeda: string, inteiro: string, cent?: string, escala?: string) => {
      const [um, varios] = MOEDAS[moeda], n = inteiro.replace(/\./g, "");
      if (escala) return `${n}${cent ? `,${cent}` : ""} ${escala} ${escala === "mil" ? "" : "de "}${varios}`;
      const c = Number((cent ?? "0").padEnd(2, "0")), centavos = `${c} centavo${c === 1 ? "" : "s"}`;
      if (n === "0" && c) return centavos;
      return `${n} ${n === "1" ? um : varios}${c ? ` e ${centavos}` : ""}`;
    })
    .replace(/(?<=real|reais|centavos?|dólar|dólares|euros?|\d)\/(mês|dia|semana|hora|ano|pessoa|noite|aula|kg)(?!\p{L})/gu, (_m, u: string) => ` por ${u === "kg" ? "quilo" : u}`)
    // Datas: "15/10/2026", "15/10/26", "2026-10-15" e "15/10". "8/10 questões" é nota, "24/7" é sempre.
    .replace(/\b(20\d{2})-(\d{2})-(\d{2})\b/g, "$3/$2/$1")
    .replace(/\b24\/7\b(?!\/)/g, "24 por 7")
    .replace(/\b(\d{1,2})\/(\d{1,2})(?:\/(\d{4}|\d{2}))?\b/g, (m, d: string, mes: string, ano: string | undefined, i: number, todo: string) => {
      const n = Number(mes);
      if (!ano && (/(?:nota|acert\p{L}*|fez|fiz|tir\p{L}+|errou|errei|etapa|parte|passo|aula)\s+$/iu.test(todo.slice(0, i))
        || /^\s*(?:quest|ponto|acerto|certa|pergunta|exerc|tarefa|ite[mn]|feit|conclu)/i.test(todo.slice(i + m.length)))) return `${d} de ${mes}`;
      if (n < 1 || n > 12 || Number(d) < 1 || Number(d) > 31) return m;
      return `${Number(d) === 1 ? "primeiro" : Number(d)} de ${MESES[n - 1]}${ano ? ` de ${ano.length === 2 ? `20${ano}` : ano}` : ""}`;
    })
    .replace(new RegExp(`(?<![\\d.,])0?1 (?=de (?:${MESES.join("|")})(?!\\p{L}))`, "gu"), "primeiro ")
    // Horas: "16:30", "16h30", "16h" → "16 e 30", "16 horas". Sem "às", "2h15" pode ser duração.
    .replace(/\b(\d{1,2})h(\d{2})\s?min\b/g, (_m, h: string, m: string) => `${Number(h)} hora${Number(h) === 1 ? "" : "s"} e ${Number(m)} minutos`)
    .replace(/(?<!\p{L})(às|as|das|pelas)\s+(0{1,2}|12)(?:h(?:00)?|:00)(?![\d\p{L}])/giu, (_m, art: string, h: string) => {
      const [dia, noite] = ARTIGO[art.toLowerCase()], novo = h === "12" ? `${dia} meio-dia` : `${noite} meia-noite`;
      return /^\p{Lu}/u.test(art) ? novo[0].toUpperCase() + novo.slice(1) : novo;
    })
    .replace(/\b([01]?\d|2[0-3]):([0-5]\d)\b/g, (_m, h: string, m: string) => hora(Number(h), Number(m)))
    .replace(/((?<!\p{L})(?:às|as|das|pelas|até)\s+)?\b([01]?\d|2[0-3])h([0-5]\d)?\b/giu, (_m, art: string | undefined, h: string, m?: string) => {
      const n = Number(h), min = Number(m ?? 0);
      return (art ?? "") + (!art && min && n > 0 && n < 13 ? `${n} hora${n === 1 ? "" : "s"} e ${min}` : hora(n, min));
    })
    // Medida: "10x15 cm" e "30 cm x 40 cm" → "por".
    .replace(/(\d(?:\s?(?:cm|mm|m))?)\s*[x×]\s*(?=\d+(?:,\d+)?\s?(?:cm|mm|m)(?!\p{L}))/gu, "$1 por ")
    // Séries de treino: "2 aquec. + 3×4–6" → "2 de aquecimento mais 3 séries de 4 a 6".
    .replace(/(\d+)\s*aquec\.?\s*\+\s*/g, "$1 de aquecimento mais ")
    .replace(/(\d+)\s*[×x]\s*(\d+)\s*[–-]\s*(\d+)/g, "$1 séries de $2 a $3")
    .replace(/(\d+)\s*([×x])\s*(\d+)\b/g, (_m, a: string, sinal: string, b: string, i: number, todo: string) => porOuSeries(a, sinal, b, todo.slice(Math.max(0, i - 40), i)))
    .replace(/(\d+)\s?x(?=\s+(?:de|sem|no|na|com|mais|menos|por|ao)\b|[.,;!?)]|$)/g, (_m, n: string) => `${n} ${n === "1" ? "vez" : "vezes"}`)
    .replace(/(?<=\p{L}) (?:x|vs\.?) (?=\p{Lu})/gu, " contra ")
    // Intervalo numérico: "4–6" e "10-15" → "4 a 6".
    .replace(/(\d)\s*[–—]\s*(\d)/g, "$1 a $2")
    .replace(/(?<![\d.,-])(\d{1,3}(?:,\d+)?)-(\d{1,3})(?![\d-])/g, "$1 a $2")
    .replace(/(^|[\s(])[-−](?=\d)/g, "$1menos ")
    .replace(/(^|[\s(])\+(?=\d)/g, "$1mais ")
    .replace(/~\s?(?=\d)/g, "cerca de ")
    // "2.500" → "2500"; versão ("2.116.0") e casa decimal ficam.
    .replace(/(?<![\d.,])(?<!vers[ãa]o )(?<!\bv)\d{1,3}(?:\.\d{3})+(?!\.?\d)/gi, (n) => n.replace(/\./g, ""))
    .replace(/(?<![\d.,])(\d+(?:,\d+)?)k\b(?: de(?= ))?/g, (m, n: string) => /^[248]$/.test(n) ? m : `${n} mil`)
    .replace(/(\d)\s?%/g, "$1 por cento")
    .replace(UNIDADE, (m, n: string, u: string) => {
      const nome = UNIDADES[u.length === 1 ? u : u.toLowerCase()];
      return nome ? `${n} ${nome[n === "1" ? 0 : 1]}` : m;
    })
    // Ordinais e graus.
    .replace(/\b([2-6])ª[- ]feira/g, (_m, n: string) => `${["segunda", "terça", "quarta", "quinta", "sexta"][Number(n) - 2]}-feira`)
    .replace(new RegExp(`\\b(\\d{1,3})\\s?[º°]${PEDE_ORDINAL}`, "g"), (_m, n: string) => ordinal(n, "o"))
    .replace(/\b(\d{1,2})([ºª])(?!\s?C)/g, (_m, n: string, g: string) => ordinal(n, g === "º" ? "o" : "a"))
    .replace(/(?<![\d.,])(\d+(?:,\d+)?)\s*[°º](?:\s?C\b)?/g, (m, n: string) => /º$/.test(m) ? m : `${n} grau${n === "1" ? "" : "s"}`)
    // Conta solta no meio da conversa.
    .replace(/(\d)\s*\+\s*(?=\d)/g, "$1 mais ")
    .replace(/(\d)\s*\*\s*(?=\d)/g, "$1 vezes ")
    .replace(/(\d)\s*=\s*(?=\d)/g, "$1 igual a ")
    // Separadores visuais viram pausa.
    .replace(/\s*·\s*/g, ", ")
    .replace(/\s*(?:→|[-=]>)\s*/g, ", ")
    .replace(/\s*<\s*(?=\d)/g, " menor que ")
    .replace(/\s*>\s*(?=\d)/g, " maior que ")
    .replace(/\s{2,}/g, " ");
}
