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
  // 21/12: os mais usados em academia, para a biblioteca da tela (sem imagem própria: aparece o mapa).
  {
    id: "supino-reto-barra", nome: "Supino reto com barra", apelidos: ["supino reto", "supino barra", "bench press"],
    primarios: ["peito"], secundarios: ["triceps", "ombros"],
    passos: ["Deitado, olhos embaixo da barra, pés firmes no chão.", "Pegada um pouco mais aberta que os ombros, escápulas juntas.", "Desça a barra até encostar de leve no meio do peito.", "Empurre até estender os braços."],
  },
  {
    id: "supino-inclinado", nome: "Supino inclinado com halteres", apelidos: ["supino inclinado"],
    primarios: ["peito"], secundarios: ["ombros", "triceps"],
    passos: ["Banco inclinado uns 30°, halteres ao lado do peito.", "Escápulas juntas e pés firmes no chão.", "Empurre para cima até quase juntar os halteres.", "Desça devagar até sentir o peito alongar."],
  },
  {
    id: "supino-halter", nome: "Supino reto com halteres", apelidos: ["supino reto halteres", "supino reto halter", "supino halteres", "supino halter"],
    primarios: ["peito"], secundarios: ["triceps", "ombros"],
    passos: ["Deitado, halteres ao lado do peito, punhos retos.", "Escápulas juntas e pés firmes no chão.", "Empurre para cima até quase juntar os halteres.", "Desça devagar, com os cotovelos um pouco para dentro."],
  },
  {
    id: "crossover", nome: "Crossover na polia", apelidos: ["crossover", "cross over", "crucifixo polia", "crucifixo cabo"],
    primarios: ["peito"], secundarios: ["ombros"],
    passos: ["De pé entre as polias altas, um pé à frente.", "Cotovelos levemente dobrados e fixos.", "Feche os braços à frente do corpo, apertando o peito.", "Volte devagar até abrir o peito."],
  },
  {
    id: "flexao", nome: "Flexão de braço", apelidos: ["flexao", "flexao braco", "push up"],
    primarios: ["peito"], secundarios: ["triceps", "ombros", "abdomen"],
    passos: ["Mãos no chão um pouco mais abertas que os ombros.", "Corpo reto da cabeça ao calcanhar.", "Desça até o peito quase tocar o chão.", "Empurre o chão até estender os braços."],
  },
  {
    id: "paralelas", nome: "Paralelas", apelidos: ["paralela", "paralelas", "mergulho", "dips"],
    primarios: ["peito", "triceps"], secundarios: ["ombros"],
    passos: ["Apoie nas barras com os braços estendidos.", "Incline o tronco um pouco à frente.", "Desça até o cotovelo chegar a uns 90°.", "Suba sem travar o cotovelo."],
  },
  {
    id: "barra-fixa", nome: "Barra fixa", apelidos: ["barra fixa", "pull up", "chin up"],
    primarios: ["costas"], secundarios: ["biceps", "antebraco"],
    passos: ["Segure a barra um pouco mais aberto que os ombros.", "Comece pendurado, com os ombros para baixo.", "Puxe até o queixo passar da barra.", "Desça devagar até esticar os braços."],
  },
  {
    id: "remada-baixa", nome: "Remada baixa no cabo", apelidos: ["remada baixa", "remada sentado", "remada cabo", "remada triangulo"],
    primarios: ["costas"], secundarios: ["biceps", "trapezio"],
    passos: ["Sentado, pés no apoio, joelhos levemente dobrados.", "Coluna reta e peito para cima.", "Puxe o pegador até a barriga, juntando as escápulas.", "Volte devagar, sem jogar o tronco."],
  },
  {
    id: "remada-curvada", nome: "Remada curvada com barra", apelidos: ["remada curvada"],
    primarios: ["costas"], secundarios: ["biceps", "trapezio", "lombar"],
    passos: ["Em pé, joelhos levemente dobrados, tronco inclinado à frente.", "Coluna reta e barriga firme.", "Puxe a barra em direção ao umbigo.", "Desça devagar, sem arredondar as costas."],
  },
  {
    id: "remada-serrote", nome: "Remada unilateral (serrote)", apelidos: ["serrote", "remada unilateral"],
    primarios: ["costas"], secundarios: ["biceps", "trapezio"],
    passos: ["Um joelho e uma mão apoiados no banco, coluna reta.", "Halter pendurado com o braço esticado.", "Puxe o cotovelo para trás, junto ao corpo.", "Desça devagar e troque de lado."],
  },
  {
    id: "pulldown-reto", nome: "Pulldown com braços retos", apelidos: ["pulldown reto", "pulldown bracos retos", "pullover polia", "pullover cabo", "pullover"],
    primarios: ["costas"], secundarios: ["triceps"],
    passos: ["De frente para a polia alta, braços esticados.", "Tronco levemente inclinado à frente.", "Leve a barra até as coxas sem dobrar os cotovelos.", "Volte devagar até a altura da cabeça."],
  },
  {
    id: "face-pull", nome: "Face pull", apelidos: ["face pull", "puxada rosto"],
    primarios: ["ombros"], secundarios: ["trapezio", "costas"],
    passos: ["Polia na altura do rosto, com a corda.", "Dê um passo para trás, braços esticados.", "Puxe a corda em direção ao rosto, abrindo os cotovelos.", "Volte devagar."],
  },
  {
    id: "crucifixo-inverso", nome: "Crucifixo inverso", apelidos: ["crucifixo inverso", "voador inverso", "peck deck inverso", "posterior ombro"],
    primarios: ["ombros"], secundarios: ["trapezio", "costas"],
    passos: ["Peito apoiado na máquina ou tronco inclinado com halteres.", "Cotovelos levemente dobrados e fixos.", "Abra os braços até a linha dos ombros.", "Volte devagar."],
  },
  {
    id: "elevacao-frontal", nome: "Elevação frontal", apelidos: ["elevacao frontal"],
    primarios: ["ombros"], secundarios: [],
    passos: ["Em pé, halteres à frente das coxas.", "Suba os braços à frente até a altura dos ombros.", "Não jogue o tronco para trás.", "Desça devagar."],
  },
  {
    id: "rosca-martelo", nome: "Rosca martelo", apelidos: ["rosca martelo", "martelo"],
    primarios: ["biceps"], secundarios: ["antebraco"],
    passos: ["Em pé, halteres ao lado do corpo, palmas viradas para dentro.", "Cotovelos colados no tronco.", "Suba sem girar o punho.", "Desça controlando."],
  },
  {
    id: "rosca-barra", nome: "Rosca direta com barra", apelidos: ["rosca direta barra", "rosca barra", "rosca w"],
    primarios: ["biceps"], secundarios: ["antebraco"],
    passos: ["Em pé, barra com a pegada na largura dos ombros.", "Cotovelos colados no tronco.", "Suba sem balançar o corpo.", "Desça até estender os braços."],
  },
  {
    id: "triceps-testa", nome: "Tríceps testa", apelidos: ["triceps testa", "skull crusher"],
    primarios: ["triceps"], secundarios: [],
    passos: ["Deitado, barra acima do peito com os braços esticados.", "Cotovelos parados, apontando para cima.", "Desça a barra em direção à testa.", "Estenda os braços até o fim."],
  },
  {
    id: "triceps-frances", nome: "Tríceps francês", apelidos: ["triceps frances", "triceps acima cabeca", "triceps overhead"],
    primarios: ["triceps"], secundarios: [],
    passos: ["Halter ou corda atrás da cabeça, cotovelos para cima.", "Mantenha os cotovelos perto da cabeça.", "Estenda os braços para cima.", "Desça devagar até alongar o tríceps."],
  },
  {
    id: "agachamento", nome: "Agachamento livre", apelidos: ["agachamento", "agachamento livre", "squat"],
    primarios: ["quadriceps", "gluteos"], secundarios: ["posteriores", "lombar", "adutores"],
    passos: ["Barra no alto das costas, pés na largura dos ombros.", "Barriga firme e peito para cima.", "Desça como se fosse sentar, até as coxas ficarem paralelas ao chão.", "Suba empurrando o chão com o pé inteiro."],
  },
  {
    id: "agachamento-hack", nome: "Agachamento hack", apelidos: ["hack", "agachamento hack"],
    primarios: ["quadriceps"], secundarios: ["gluteos"],
    passos: ["Costas e ombros apoiados na máquina.", "Pés no meio da plataforma, na largura dos ombros.", "Desça até uns 90° ou um pouco mais.", "Suba sem travar os joelhos."],
  },
  {
    id: "agachamento-bulgaro", nome: "Agachamento búlgaro", apelidos: ["bulgaro", "agachamento bulgaro"],
    primarios: ["quadriceps", "gluteos"], secundarios: ["posteriores", "adutores"],
    passos: ["Peito do pé de trás apoiado no banco.", "Pé da frente longe o bastante para o joelho não passar muito.", "Desça reto até o joelho de trás quase tocar o chão.", "Suba pela perna da frente."],
  },
  {
    id: "afundo", nome: "Afundo", apelidos: ["afundo", "passada", "avanco", "lunge"],
    primarios: ["quadriceps", "gluteos"], secundarios: ["posteriores"],
    passos: ["Dê um passo à frente, tronco reto.", "Desça até o joelho de trás quase tocar o chão.", "Empurre com o calcanhar da frente para subir.", "Alterne as pernas."],
  },
  {
    id: "stiff", nome: "Stiff", apelidos: ["stiff", "terra romeno", "levantamento romeno"],
    primarios: ["posteriores"], secundarios: ["gluteos", "lombar"],
    passos: ["Em pé, barra ou halteres junto às coxas.", "Joelhos levemente dobrados e fixos.", "Leve o quadril para trás descendo o peso rente às pernas.", "Suba apertando o glúteo, com a coluna reta."],
  },
  {
    id: "levantamento-terra", nome: "Levantamento terra", apelidos: ["levantamento terra", "terra", "deadlift"],
    primarios: ["posteriores", "gluteos"], secundarios: ["lombar", "trapezio", "quadriceps"],
    passos: ["Barra sobre o meio dos pés, pegada na largura dos ombros.", "Coluna reta, peito para cima, barriga firme.", "Empurre o chão e suba a barra rente às pernas.", "Desça do mesmo jeito, sem arredondar as costas."],
  },
  {
    id: "cadeira-abdutora", nome: "Cadeira abdutora", apelidos: ["abdutora", "cadeira abdutora", "abdutor"],
    primarios: ["gluteos"], secundarios: [],
    passos: ["Sente com as almofadas por fora dos joelhos.", "Costas apoiadas.", "Abra as pernas até onde der e segure um instante.", "Volte devagar."],
  },
  {
    id: "abdominal", nome: "Abdominal supra", apelidos: ["abdominal", "abdominais", "crunch", "supra"],
    primarios: ["abdomen"], secundarios: [],
    passos: ["Deitado, joelhos dobrados, mãos atrás da cabeça.", "Suba só os ombros, enrolando o tronco.", "Solte o ar na subida.", "Desça devagar, sem puxar o pescoço."],
  },
  {
    id: "elevacao-pernas", nome: "Elevação de pernas", apelidos: ["elevacao pernas", "abdominal infra", "infra"],
    primarios: ["abdomen"], secundarios: [],
    passos: ["Deitado ou pendurado na barra, pernas juntas.", "Suba as pernas enrolando o quadril.", "Não balance o corpo.", "Desça devagar."],
  },
  {
    id: "prancha", nome: "Prancha", apelidos: ["prancha", "plank"],
    primarios: ["abdomen"], secundarios: ["lombar"],
    passos: ["Antebraços no chão, cotovelos embaixo dos ombros.", "Corpo reto da cabeça ao calcanhar.", "Aperte a barriga e o glúteo.", "Segure o tempo combinado, respirando."],
  },
  {
    id: "extensao-lombar", nome: "Extensão lombar", apelidos: ["extensao lombar", "hiperextensao", "lombar"],
    primarios: ["lombar"], secundarios: ["gluteos", "posteriores"],
    passos: ["Quadril apoiado no banco, pés travados.", "Desça o tronco com a coluna reta.", "Suba até o corpo ficar em linha.", "Não passe da linha do corpo."],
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
