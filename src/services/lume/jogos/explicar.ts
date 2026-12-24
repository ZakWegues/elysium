import { fazerDamas, forcaDaMao, lancesDeDamas, carta, type Cor, type Damas, type LanceDeDamas } from "./cabecas";
import { atacada, B, C, chaveDaPosicao, D, emXeque, fazer, lances, MATE, nomeDaCasa, P, R, T, type Escolha, type Lance, type Posicao } from "./xadrez";

/** Por que o Lume jogou assim (24/12). Tudo sai da conta do jogo, nada é inventado pela IA. Puro. */

const maiuscula = (t: string) => t[0].toUpperCase() + t.slice(1);
const plural = (n: number, um: string, varios: string) => (n === 1 ? um : `${n} ${varios}`);

// ---------- xadrez ----------
const NOME = ["", "peão", "cavalo", "bispo", "torre", "dama", "rei"], VALE = [0, 1, 3, 3, 5, 9, 99];
const fem = (q: number) => q === T || q === D;
const a = (q: number) => `${fem(q) ? "a" : "o"} ${NOME[q]}`, minha = (q: number) => `${fem(q) ? "minha" : "meu"} ${NOME[q]}`;
/** A peça mais valiosa que a de `casa` passa a ameaçar de verdade: vale mais que ela ou está sem defesa. */
function ameaca(p: Posicao, casa: number): number {
  const b = p.casas, q = b[casa], brancas = q > 0; let melhor = 0;
  // Os lances dela, como se fosse a vez dela; o rei atacado já é dito como xeque.
  for (const l of lances({ ...p, brancas, passante: -1 })) {
    const v = Math.abs(b[l.para]); if (l.de !== casa || !v || v === R || VALE[v] <= VALE[melhor]) continue;
    if (VALE[v] > VALE[Math.abs(q)] || !atacada(b, l.para, !brancas)) melhor = v;
  }
  return melhor;
}
function situacao(nota: number): string {
  if (nota > MATE - 200) return `É mate em ${Math.ceil((MATE - nota) / 2)}.`;
  if (nota < 200 - MATE) return "Daqui eu levo mate, se o outro lado acertar tudo.";
  return nota > 800 ? "A partida está quase ganha." : nota > 300 ? "Estou bem na frente." : nota > 90 ? "Estou um pouco melhor." : nota > -90 ? "Está equilibrado." : nota > -300 ? "Estou um pouco pior." : "Estou atrás, preciso de um erro do outro lado.";
}
/** O motivo do lance, dito por quem joga. */
function motivo(p: Posicao, l: Lance, n: Posicao, retomo: boolean): string {
  const b = p.casas, q = Math.abs(b[l.de]), alvo = Math.abs(b[l.para]), casa = nomeDaCasa(l.para), xeque = emXeque(n);
  if (q === R && Math.abs(l.para - l.de) === 2) return `Faço o roque e protejo o rei${xeque ? ", já com xeque" : ""}.`;
  if (l.promo) return `Meu peão chega ao fim e vira dama${xeque ? ", com xeque" : ""}.`;
  if (alvo) return `${retomo ? "Tomo de volta" : `Tomo ${a(alvo)}`} com ${a(q)}, em ${casa}${xeque ? ", e dou xeque" : ""}.`;
  if (xeque) return `Dou xeque com ${a(q)} em ${casa}.`;
  if (q !== P && atacada(b, l.de, !p.brancas)) return `Tiro ${a(q)} do ataque e levo para ${casa}.`;
  if ((q === C || q === B) && l.de >> 3 === (p.brancas ? 7 : 0)) return `Trago ${a(q)} para o jogo, em ${casa}.`;
  if ([27, 28, 35, 36].includes(l.para)) return `Ponho ${a(q)} em ${casa}, para mandar no centro.`;
  return q === P ? `Avanço o peão para ${casa} e ganho espaço.` : `Levo ${a(q)} para ${casa}, onde ${fem(q) ? "ela" : "ele"} trabalha melhor.`;
}
/** `antes`: como ficou depois do meu último lance, e a nota que eu dava. */
export function explicarXadrez(pos: Posicao, e: Escolha, antes: { pos: Posicao; nota: number } | null): string {
  const dito: string[] = [], l = e.lance, q = Math.abs(pos.casas[l.de]), n = fazer(pos, l), k = chaveDaPosicao(pos);
  const dele = antes && lances(antes.pos).find((x) => chaveDaPosicao(fazer(antes.pos, x)) === k); let retomo = false;
  if (dele && antes) {
    const x = Math.abs(antes.pos.casas[dele.de]), levou = Math.abs(antes.pos.casas[dele.para]), alvo = ameaca(pos, dele.para);
    retomo = levou > 0 && l.para === dele.para;
    dito.push(levou ? `O outro lado tomou ${minha(levou)} com ${a(x)}.` : emXeque(pos) ? `O outro lado deu xeque com ${a(x)}.` : x === R && Math.abs(dele.para - dele.de) === 2 ? "O outro lado fez o roque."
      : `O outro lado pôs ${a(x)} em ${nomeDaCasa(dele.para)}${alvo ? ` e ameaça ${minha(alvo)}` : ""}.`);
    const mudou = e.nota - antes.nota;
    if (Math.abs(antes.nota) < 900) { if (mudou >= 150) dito.push("Foi um erro."); else if (mudou <= -150) dito.push("Foi um bom lance."); }
  }
  if (!lances(n).length && emXeque(n)) { dito.push(`${maiuscula(NOME[q])} em ${nomeDaCasa(l.para)}: xeque-mate.`); return dito.join(" "); }
  const alvo = ameaca(n, l.para);
  dito.push(motivo(pos, l, n, retomo));
  if (alvo) dito.push(`Agora ameaço ${a(alvo)}.`);
  else if (!pos.casas[l.para] && e.seguida && e.seguida.length > 2) {
    const [, r, s] = e.seguida, m = fazer(n, r), come = Math.abs(m.casas[s.para]);
    if (come) dito.push(`Se vier ${a(Math.abs(n.casas[r.de]))} em ${nomeDaCasa(r.para)}, eu tomo ${a(come)}.`);
  }
  const agora = situacao(e.nota); if (!antes || agora !== situacao(antes.nota)) dito.push(agora);
  return dito.join(" ");
}

// ---------- damas ----------
export function explicarDamas(b: Damas, l: LanceDeDamas, perdi = 0): string {
  const dito: string[] = [], n = fazerDamas(b, l), de = l.caminho[0], para = l.caminho[l.caminho.length - 1], volta = lancesDeDamas(n, -1), come = volta[0]?.comidas.length ?? 0;
  if (perdi) dito.push(`Perdi ${plural(perdi, "uma peça", "peças")}.`);
  if (l.comidas.length) dito.push(`Capturar é obrigatório: como ${plural(l.comidas.length, "uma peça", "peças")}${l.comidas.length > 1 ? " de uma vez" : ""}.`);
  else if (lancesDeDamas(b, 1).length === 1) dito.push("É o único lance que tenho.");
  if (b[de] === 1 && n[para] === 2) dito.push("Cheguei ao fim do tabuleiro e virei dama, que anda quantas casas quiser.");
  if (come) {
    const troco = Math.min(...volta.map((r) => lancesDeDamas(fazerDamas(n, r), 1)[0]?.comidas.length ?? 0));
    dito.push(troco > come ? `É uma isca: se comer ${plural(come, "uma", "minhas")}, eu como ${troco}.` : troco === come ? "Aqui a gente troca peça por peça." : `Vou perder ${plural(come, "uma", "peças")}, mas as outras saídas eram piores.`);
  } else if (!l.comidas.length && n[para] !== 2) dito.push("Avanço para uma casa em que ninguém me captura.");
  return dito.join(" ") || "Ando com a dama sem me expor.";
}

// ---------- jogo da velha ----------
const LINHAS = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
export function explicarVelha(t: readonly string[], casa: number, eu: "X" | "O"): string {
  const outro = eu === "X" ? "O" : "X", quase = (b: readonly string[], q: string) => LINHAS.filter((l) => l.filter((i) => b[i] === q).length === 2 && l.some((i) => !b[i]));
  if (quase(t, eu).some((l) => l.includes(casa))) return "Fecho a linha de três e ganho.";
  if (quase(t, outro).some((l) => l.includes(casa))) return "Bloqueio aqui, senão o outro lado fecha a linha.";
  const n = [...t]; n[casa] = eu; const x = quase(n, eu).length;
  if (x > 1) return "Agora ameaço ganhar em duas linhas, e só dá para bloquear uma.";
  if (x) return "Faço dois em linha e obrigo o outro lado a bloquear.";
  return casa === 4 ? "O centro participa de quatro linhas, é a melhor casa." : [0, 2, 6, 8].includes(casa) ? "O canto participa de três linhas, melhor que o lado." : "É a casa que não deixa armadilha.";
}

// ---------- 2048 ----------
export function explicar2048(t: readonly number[], depois: readonly number[]): string {
  const m = Math.max(...t), n = Math.max(...depois); if (n > m) return `Juntei dois ${m} e fiz ${n}.`;
  return [0, 3, 12, 15].some((i) => depois[i] === n) ? `Mantenho o ${n} no canto, para os menores se juntarem do lado dele.` : `Quero levar o ${n} de volta para o canto, para não travar o meio.`;
}

// ---------- sudoku ----------
/** Os números na ordem em que dá para ter certeza de cada um, com o motivo. */
export function passosDoSudoku(t: readonly number[], certo: readonly number[]): { casa: number; porque: string }[] {
  const b = [...t], sai: { casa: number; porque: string }[] = [], lin = (i: number) => Math.floor(i / 9), col = (i: number) => i % 9, qua = (i: number) => Math.floor(lin(i) / 3) * 3 + Math.floor(col(i) / 3);
  const cabe = (i: number, v: number) => !b[i] && !b.some((x, j) => x === v && (lin(i) === lin(j) || col(i) === col(j) || qua(i) === qua(j)));
  for (let vagas = b.flatMap((x, i) => (x ? [] : [i])); vagas.length; vagas = vagas.filter((i) => !b[i])) {
    let achei: { casa: number; porque: string } | null = null;
    for (const i of vagas) if ([1, 2, 3, 4, 5, 6, 7, 8, 9].filter((v) => cabe(i, v)).length === 1) { achei = { casa: i, porque: "os outros números já estão na linha, na coluna ou no quadrado" }; break; }
    if (!achei) for (const i of vagas) {
      const v = certo[i], so = (onde: (x: number) => number) => !vagas.some((j) => j !== i && onde(j) === onde(i) && cabe(j, v)), nome = so(lin) ? "nesta linha" : so(col) ? "nesta coluna" : so(qua) ? "neste quadrado" : "";
      if (nome) { achei = { casa: i, porque: `${nome}, ele só cabe aqui` }; break; }
    }
    achei ??= { casa: vagas[0], porque: "testei os outros até o fim, e só ele fecha o jogo" };
    b[achei.casa] = certo[achei.casa]; sai.push(achei);
  }
  return sai;
}

// ---------- campo minado ----------
export function explicarMinado(t: readonly number[], largura: number, casa: number, minas: readonly number[], risco: number): string {
  if (risco) return `Não dá para ter certeza. Aqui é a casa menos arriscada: ${Math.round(risco * 100)}% de chance de mina.`;
  if (t.every((x) => x < 0)) return "Começo pelo meio, que costuma abrir mais espaço.";
  const viz = (i: number) => { const s: number[] = []; for (let l = -1; l < 2; l++) for (let c = -1; c < 2; c++) { const y = Math.floor(i / largura) + l, x = (i % largura) + c; if ((l || c) && x >= 0 && x < largura && y >= 0 && y * largura + x < t.length) s.push(y * largura + x); } return s; };
  const n = viz(casa).find((i) => t[i] > 0 && viz(i).filter((x) => minas.includes(x)).length === t[i]);
  return n === undefined ? "Juntando os números em volta, a mina não cabe aqui." : `O ${t[n]} ao lado já tem ${t[n] === 1 ? "a mina dele" : `as ${t[n]} minas dele`}, então aqui é seguro.`;
}

// ---------- Termo ----------
const lista = (v: string[]) => (v.length < 2 ? v.join("") : `${v.slice(0, -1).join(", ")} e ${v[v.length - 1]}`);
export function explicarTermo(palavra: string, cores: readonly Cor[], restam: number): string {
  const de = (c: Cor) => [...new Set([...palavra.toUpperCase()].filter((_, i) => cores[i] === c))], certas = de("certa"), lugar = de("lugar"), dito: string[] = [];
  if (certas.length) dito.push(`${lista(certas)} no lugar certo.`);
  if (lugar.length) dito.push(`${lista(lugar)} em outro lugar.`);
  if (!dito.length) dito.push("Nenhuma letra serviu, mas já risquei cinco.");
  if (restam) dito.push(restam === 1 ? "Só sobrou uma palavra." : `Ainda cabem ${restam} palavras.`);
  return dito.join(" ");
}

// ---------- pôquer ----------
const MAOS = ["só carta alta", "um par", "dois pares", "uma trinca", "uma sequência", "um flush", "um full house", "uma quadra", "um straight flush"];
export function explicarPoker(m: { minhas: string[]; mesa: string[]; pote: number; pagar: number }, j: { acao: string; chance: number }): string {
  const cs = [...m.minhas, ...m.mesa].map(carta), tenho = m.mesa.length ? MAOS[Math.floor(forcaDaMao(cs) / 13 ** 5)] : cs[0] >> 2 === cs[1] >> 2 ? "um par na mão" : (cs[0] & 3) === (cs[1] & 3) ? "duas cartas do mesmo naipe" : "";
  const p = Math.round(j.chance * 100), preco = Math.round((m.pagar / (m.pote + m.pagar || 1)) * 100);
  const fim: Record<string, string> = { aumentar: "Mão forte: aumento para o pote crescer.", passar: "Como é de graça, só passo e vejo a próxima.", pagar: `Pagar pede ${preco}%, então compensa.`, desistir: `Pagar pede ${preco}%, não compensa. Saio.` };
  return `${tenho ? `Tenho ${tenho}. ` : ""}Ganho umas ${p} em cada 100 vezes. ${fim[j.acao]}`;
}
