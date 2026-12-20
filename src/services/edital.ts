/**
 * Edital do estudo para o vestibular (fase 2 do plano de 20/12): as matérias e os temas que
 * caem na Fuvest, no Enem e no Provão Paulista — a base comum do ensino médio, que as três
 * cobram. É o "TOPICS" do Rumo ao Estágio com o conteúdo trocado.
 *
 * `peso` (1 a 3) é o quanto a matéria pesa para quem mira Direito na USP: Português, Redação,
 * História e Geografia pesam mais (são as da 2ª fase da carreira); não é número oficial, é o que
 * o plano do dia usa para desempatar. Datas, leituras obrigatórias e pesos oficiais vêm de
 * pesquisa (`estudo.ts`), nunca daqui.
 */

export type ProvaId = "fuvest" | "enem" | "provao";
export const PROVAS: { id: ProvaId; nome: string }[] = [
  { id: "fuvest", nome: "Fuvest" },
  { id: "enem", nome: "Enem" },
  { id: "provao", nome: "Provão Paulista" },
];

export interface Materia { id: string; nome: string; peso: number }
export interface Tema { id: string; materia: string; nome: string }

export const MATERIAS: Materia[] = [
  { id: "port", nome: "Português", peso: 3 },
  { id: "lit", nome: "Literatura", peso: 2 },
  { id: "hist", nome: "História", peso: 3 },
  { id: "geo", nome: "Geografia", peso: 3 },
  { id: "filo", nome: "Filosofia e Sociologia", peso: 2 },
  { id: "mat", nome: "Matemática", peso: 2 },
  { id: "fis", nome: "Física", peso: 1 },
  { id: "qui", nome: "Química", peso: 1 },
  { id: "bio", nome: "Biologia", peso: 1 },
  { id: "ing", nome: "Inglês", peso: 1 },
];

const T: Record<string, string[]> = {
  port: ["Interpretação de texto", "Gêneros e tipos textuais", "Figuras de linguagem", "Variação linguística", "Sintaxe do período", "Concordância e regência", "Pontuação e crase", "Semântica e coesão"],
  lit: ["Trovadorismo ao Arcadismo", "Romantismo", "Realismo e Naturalismo", "Parnasianismo e Simbolismo", "Pré-Modernismo", "Modernismo", "Literatura contemporânea", "Leituras obrigatórias da Fuvest"],
  hist: ["Antiguidade clássica", "Idade Média", "Renascimento e Reformas", "Iluminismo e revoluções", "Brasil Colônia", "Brasil Império", "República Velha e Era Vargas", "Ditadura e redemocratização", "Guerras mundiais", "Guerra Fria"],
  geo: ["Cartografia", "Clima e vegetação", "Relevo e hidrografia", "População e urbanização", "Geopolítica e globalização", "Agropecuária e questão agrária", "Indústria e energia", "Meio ambiente e sustentabilidade"],
  filo: ["Filosofia antiga", "Filosofia moderna", "Ética e política", "Contratualistas", "Sociologia clássica", "Cidadania e direitos humanos", "Cultura, trabalho e desigualdade"],
  mat: ["Porcentagem e juros", "Razão, proporção e regra de três", "Funções do 1º e 2º grau", "Exponencial e logaritmo", "Progressões", "Geometria plana", "Geometria espacial", "Trigonometria", "Análise combinatória e probabilidade", "Estatística"],
  fis: ["Cinemática", "Leis de Newton", "Energia e trabalho", "Termologia", "Óptica", "Ondulatória", "Eletricidade"],
  qui: ["Atomística e tabela periódica", "Ligações químicas", "Estequiometria", "Soluções", "Termoquímica e cinética", "Equilíbrio químico", "Química orgânica", "Eletroquímica"],
  bio: ["Citologia", "Genética", "Evolução", "Ecologia", "Fisiologia humana", "Botânica", "Microbiologia e doenças"],
  ing: ["Interpretação de texto em inglês", "Vocabulário e falsos cognatos", "Gramática no contexto"],
};

function idDoTema(materia: string, nome: string): string {
  const base = nome.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  return `${materia}-${base}`.slice(0, 48);
}

export const TEMAS: Tema[] = MATERIAS.flatMap((m) => (T[m.id] ?? []).map((nome) => ({ id: idDoTema(m.id, nome), materia: m.id, nome })));

export const temaPorId = (id: string): Tema | undefined => TEMAS.find((t) => t.id === id);
export const materiaPorId = (id: string): Materia | undefined => MATERIAS.find((m) => m.id === id);
export const nomeDaProva = (id: string): string => PROVAS.find((p) => p.id === id)?.nome ?? "Fuvest";
