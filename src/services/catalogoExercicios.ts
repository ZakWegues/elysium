import { semAcento } from "./texto";
import type { Musculo } from "./desenhoExercicio";

/**
 * 20/12 — o catálogo dos exercícios da Academia: passo a passo em português, músculos trabalhados e
 * os jeitos de escrever o nome (a ficha diz "Supino Sentado (Máquina)", a conversa diz "supino").
 * A imagem de cada um mora na pasta do app (ver imagensExercicios.ts); sem imagem, a tela mostra o
 * mapa dos músculos. Conteúdo genérico de academia, nada do dono. Puro.
 */

export interface ExercicioDoCatalogo {
  id: string;
  nome: string;
  /** Cada apelido é um conjunto de palavras: todas no nome do exercício = este. O mais longo ganha. */
  apelidos: string[];
  primarios: Musculo[];
  secundarios: Musculo[];
  passos: string[];
}

export const CATALOGO: ExercicioDoCatalogo[] = [
  {
    id: "supino-maquina", nome: "Supino sentado na máquina", apelidos: ["supino sentado", "supino maquina", "chest press", "supino"],
    primarios: ["peito"], secundarios: ["triceps", "ombros"],
    passos: ["Regule o banco para os pegadores ficarem na altura do meio do peito.", "Costas e cabeça apoiadas, pés firmes no chão.", "Empurre até quase estender os cotovelos, sem travar.", "Volte devagar até sentir o peito alongar."],
  },
  {
    id: "crucifixo-maquina", nome: "Crucifixo na máquina (voador)", apelidos: ["crucifixo", "voador", "peck deck", "pec deck", "fly"],
    primarios: ["peito"], secundarios: ["ombros"],
    passos: ["Banco com os pegadores na altura dos ombros.", "Cotovelos levemente dobrados e fixos o tempo todo.", "Feche os braços à frente do peito, apertando o peito no fim.", "Abra devagar, sem passar da linha dos ombros."],
  },
  {
    id: "rosca-direta-halter", nome: "Rosca direta com halteres", apelidos: ["rosca direta", "rosca halter", "rosca alternada", "rosca biceps"],
    primarios: ["biceps"], secundarios: ["antebraco"],
    passos: ["Em pé, halteres ao lado do corpo, palmas para a frente.", "Cotovelos colados no tronco.", "Suba os halteres sem balançar o corpo.", "Desça controlando até estender os braços."],
  },
  {
    id: "rosca-tras-cabo", nome: "Rosca por trás do corpo no cabo", apelidos: ["rosca por tras", "rosca tras do corpo", "bayesian", "rosca polia tras"],
    primarios: ["biceps"], secundarios: ["antebraco"],
    passos: ["De costas para a polia baixa, segure o pegador com um braço.", "Dê um passo à frente: o braço fica um pouco atrás do corpo.", "Dobre o cotovelo trazendo a mão até o ombro, sem mexer o braço.", "Volte devagar até alongar o bíceps."],
  },
  {
    id: "rosca-scott", nome: "Rosca Scott na máquina", apelidos: ["rosca scott", "scott", "preacher"],
    primarios: ["biceps"], secundarios: ["antebraco"],
    passos: ["Axilas encostadas no topo do apoio, braços sobre a almofada.", "Segure os pegadores com as palmas para cima.", "Suba até o bíceps contrair, sem tirar os braços do apoio.", "Desça devagar, sem travar o cotovelo no fim."],
  },
  {
    id: "leg-press", nome: "Leg press 45°", apelidos: ["leg press", "legpress"],
    primarios: ["quadriceps"], secundarios: ["gluteos", "posteriores", "adutores"],
    passos: ["Costas e quadril apoiados no banco, pés na largura dos ombros na plataforma.", "Destrave e desça dobrando os joelhos até uns 90°.", "Empurre com o pé inteiro, sem tirar o calcanhar.", "Não trave os joelhos lá em cima."],
  },
  {
    id: "cadeira-extensora", nome: "Cadeira extensora", apelidos: ["extensora", "cadeira extensora", "leg extension"],
    primarios: ["quadriceps"], secundarios: [],
    passos: ["Joelho alinhado com o eixo da máquina, rolo logo acima do tornozelo.", "Segure as alças e mantenha o quadril no banco.", "Estenda as pernas até quase reto e segure um instante.", "Desça devagar."],
  },
  {
    id: "cadeira-adutora", nome: "Cadeira adutora", apelidos: ["adutora", "cadeira adutora", "adutor"],
    primarios: ["adutores"], secundarios: [],
    passos: ["Sente com as costas apoiadas e as almofadas por dentro dos joelhos.", "Comece com as pernas abertas até onde for confortável.", "Feche as pernas apertando a parte de dentro da coxa.", "Abra devagar, controlando o peso."],
  },
  {
    id: "panturrilha-pe", nome: "Panturrilha em pé na máquina", apelidos: ["panturrilha em pe", "panturrilha pe", "gemeos em pe"],
    primarios: ["panturrilhas"], secundarios: [],
    passos: ["Ombros sob as almofadas, ponta dos pés no degrau.", "Desça o calcanhar até alongar bem a panturrilha.", "Suba na ponta dos pés o mais alto que der e segure.", "Joelhos quase retos o tempo todo."],
  },
  {
    id: "puxada-alta", nome: "Puxada alta no cabo", apelidos: ["puxada alta", "puxada frente", "puxada", "pulldown", "pulley"],
    primarios: ["costas"], secundarios: ["biceps", "ombros"],
    passos: ["Sente com as coxas presas sob o apoio e segure a barra aberta.", "Peito para cima, leve inclinação para trás.", "Puxe a barra até o alto do peito, levando os cotovelos para baixo.", "Suba devagar até esticar os braços."],
  },
  {
    id: "remada-maquina", nome: "Remada na máquina (iso-lateral)", apelidos: ["remada iso", "remada maquina", "remada articulada", "remada"],
    primarios: ["costas"], secundarios: ["biceps", "trapezio", "ombros"],
    passos: ["Peito apoiado na almofada, pegadores ao alcance com os braços esticados.", "Puxe levando os cotovelos para trás, junto ao corpo.", "No fim, junte as escápulas.", "Volte devagar até alongar as costas."],
  },
  {
    id: "desenvolvimento-halter", nome: "Desenvolvimento com halteres", apelidos: ["desenvolvimento", "desenvolvimento ombro", "shoulder press"],
    primarios: ["ombros"], secundarios: ["triceps", "trapezio"],
    passos: ["Sentado com as costas apoiadas, halteres na altura das orelhas.", "Palmas para a frente, cotovelos um pouco à frente do corpo.", "Empurre os halteres para cima sem bater um no outro.", "Desça até a altura das orelhas."],
  },
  {
    id: "triceps-corda", nome: "Tríceps na polia com corda", apelidos: ["triceps corda", "triceps polia", "triceps na polia", "pushdown"],
    primarios: ["triceps"], secundarios: [],
    passos: ["De frente para a polia alta, segure a corda.", "Cotovelos colados ao lado do corpo.", "Estenda os braços abrindo a corda no fim.", "Volte até os antebraços passarem da horizontal, sem mexer os cotovelos."],
  },
  {
    id: "elevacao-lateral", nome: "Elevação lateral com halteres", apelidos: ["elevacao lateral", "lateral"],
    primarios: ["ombros"], secundarios: ["trapezio"],
    passos: ["Em pé, halteres ao lado do corpo, cotovelos levemente dobrados.", "Suba os braços pelos lados até a altura dos ombros.", "Lidere com os cotovelos, sem encolher os ombros.", "Desça devagar."],
  },
  {
    id: "encolhimento", nome: "Encolhimento com halteres", apelidos: ["encolhimento", "shrug"],
    primarios: ["trapezio"], secundarios: ["antebraco"],
    passos: ["Em pé, halteres ao lado do corpo, braços esticados.", "Suba os ombros em direção às orelhas.", "Segure um instante lá em cima.", "Desça devagar, sem girar os ombros."],
  },
  {
    id: "esteira", nome: "Esteira", apelidos: ["esteira", "caminhada", "corrida esteira", "treadmill"],
    primarios: ["quadriceps", "panturrilhas"], secundarios: ["gluteos", "posteriores"],
    passos: ["Comece devagar e aumente aos poucos.", "Postura ereta, olhando para a frente.", "Evite apoiar o peso nas barras laterais.", "No fim, reduza a velocidade antes de parar."],
  },
  {
    id: "cadeira-flexora", nome: "Cadeira flexora", apelidos: ["flexora", "cadeira flexora", "mesa flexora", "leg curl"],
    primarios: ["posteriores"], secundarios: ["panturrilhas"],
    passos: ["Joelho alinhado com o eixo da máquina, rolo atrás do tornozelo.", "Trave as coxas com o apoio de cima.", "Puxe os calcanhares para baixo e para trás o máximo que der.", "Volte devagar, sem deixar o peso bater."],
  },
  {
    id: "elevacao-pelvica", nome: "Elevação pélvica", apelidos: ["elevacao pelvica", "hip thrust", "pelvica"],
    primarios: ["gluteos"], secundarios: ["posteriores", "lombar"],
    passos: ["Parte de cima das costas no apoio, pés firmes no chão.", "A carga ou o cinto da máquina sobre o quadril.", "Suba o quadril até o tronco ficar reto, apertando o glúteo.", "Desça devagar sem encostar o quadril no chão."],
  },
  {
    id: "panturrilha-sentado", nome: "Panturrilha sentado", apelidos: ["panturrilha sentado", "gemeos sentado", "soleo"],
    primarios: ["panturrilhas"], secundarios: [],
    passos: ["Sente com a almofada sobre os joelhos e a ponta dos pés no degrau.", "Desça o calcanhar até alongar.", "Suba na ponta dos pés e segure um instante.", "Volte devagar."],
  },
];

const norm = (s: string) => semAcento(s).toLowerCase().replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim();

/** O exercício do catálogo pelo nome da ficha ("Supino Sentado (Máquina)" → supino-maquina). Pura. */
export function exercicioDoCatalogo(nome: string): ExercicioDoCatalogo | null {
  const palavras = new Set(norm(nome).split(" "));
  let melhor: { e: ExercicioDoCatalogo; n: number } | null = null;
  for (const e of CATALOGO) {
    for (const a of e.apelidos) {
      const ps = a.split(" ");
      if (ps.every((p) => palavras.has(p)) && (!melhor || a.length > melhor.n)) melhor = { e, n: a.length };
    }
  }
  return melhor?.e ?? null;
}
