import { contaDe, continuaConta } from "../src/services/lume/conta";
import { describe, expect, it } from "vitest";
import { dividir } from "../src/services/lume/partes";
import { entender } from "../src/services/lume/rapido";
import { acharPrograma } from "../src/services/lume/programas";

const partes = (t: string) => dividir(t, ["Google Chrome", "Discord", "Paint", "Word"]).partes;
describe("pedido falado, sem vírgula", () => {
  it.each([
    ["abre o chrome entra no gmail e vê se chegou algo", ["abre o chrome", "entra no gmail", "vê se chegou algo"]],
    ["abre o drive baixa o último arquivo e abre ele", ["abre o drive", "baixa o último arquivo", "abre ele"]],
    ["abre o insta o whats e o tiktok", ["abre o insta", "abre o whats", "abre o tiktok"]],
    ["abre o youtube pesquisa gol do flamengo e abre o primeiro", ["abre o youtube", "pesquisa gol do flamengo", "clica no primeiro vídeo dos resultados"]],
    ["bota o chrome na esquerda e o word na direita", ["bota o chrome na esquerda", "bota o word na direita"]],
    ["abre o instagram e curte a primeira foto", ["abre o instagram", "curte a primeira foto"]],
  ])("%s", (t, r) => { expect(partes(t)).toEqual(r); });
  it("\"não envia\" no fim, sem vírgula, vale para tudo", () => {
    expect(dividir("abre o whatsapp e manda oi pro joão não envia")).toEqual({ partes: ["abre o whatsapp", "manda oi pro joão"], restricao: "não envia" });
  });
  it("não corta nome de duas palavras nem texto ditado", () => {
    expect(partes("abre o youtube music")).toEqual(["abre o youtube music"]);
    expect(partes("abre a pasta de fotos do word")).toHaveLength(1);
    expect(partes("escreve que ele não envia")).toEqual(["escreve que ele não envia"]);
    expect(partes('escreve "abre o chrome entra no gmail"')).toHaveLength(1);
  });
  it("\"só o Chrome\" é o Chrome; \"o primeiro\" não é nome de programa; apelidos valem", () => {
    expect(entender("abre só o chrome")?.alvo).toBe("chrome"); expect(entender("abre o primeiro")).toBeNull();
    expect(acharPrograma("zap", [{ nome: "WhatsApp" } as never])?.nome).toBe("WhatsApp");
  });
});
describe("mudou de ideia na própria fala, e outros jeitos de pedir", () => {
  it.each([
    ["abre o youtube, não, abre a twitch", ["abre a twitch"]],
    ["abre o discord, quer dizer, o whatsapp e manda oi pra ana", ["abre o whatsapp", "manda oi pra ana"]],
    ["abre o steam e abre o discord, aliás, o spotify", ["abre o steam", "abre o spotify"]],
    ["abre a calculadora e o bloco de notas, quer dizer, o paint", ["abre a calculadora", "abre o paint"]],
    ["fecha o discord, o spotify e o chrome, não, o edge e abre o paint", ["fecha o discord", "fecha o spotify", "fecha o edge", "abre o paint"]],
    ["abre o bloco de notas e escreve digo sim e fecha", ["abre o bloco de notas", "escreve digo sim", "fecha o bloco de notas"]],
    ["fecha o discord o spotify e o edge", ["fecha o discord", "fecha o spotify", "fecha o edge"]],
    ["escreve pão e leite, quer dizer, suco", ["escreve pão e leite, quer dizer, suco"]],
    ["manda pro joão que não, quer dizer, talvez eu vá", ["manda pro joão que não, quer dizer, talvez eu vá"]],
    ["escreve não, obrigado", ["escreve não, obrigado"]],
    ["pesquisa quanto custa um ps5 no google e me fala", ["pesquisa quanto custa um ps5 no google", "lê a página e me fala: quanto custa um ps5"]],
    ["manda feliz natal pra ana, pedro e joão no whatsapp", ["manda feliz natal para ana no whatsapp", "manda feliz natal para pedro no whatsapp", "manda feliz natal para joão no whatsapp"]],
    ["manda oi pra ana, tudo bem pro pedro e tchau pro joão", ["manda oi pra ana, tudo bem pro pedro e tchau pro joão"]],
    ["manda oi pra ana pro pedro e pra minha mãe", ["manda oi para ana", "manda oi para pedro", "manda oi para minha mãe"]],
    ["manda oi pra ana e fecha o whatsapp", ["manda oi pra ana", "fecha o whatsapp"]],
    ["abre duas janelas do chrome uma no youtube e outra no gmail", ["abre o youtube", "abre o gmail"]],
    ["abre o youtube em uma aba e o gmail em outra", ["abre o youtube", "abre o gmail"]],
    ["abre o spotify e deixa em segundo plano", ["abre o spotify", "minimiza o spotify"]],
    ["abre o discord e o spotify, espera 3 segundos e minimiza os dois", ["abre o discord", "abre o spotify", "espera 3 segundos", "minimiza o discord", "minimiza o spotify"]],
    ["abre o paint, a calculadora e o steam e fecha as duas", ["abre o paint", "abre a calculadora", "abre o steam", "fecha a calculadora", "fecha o steam"]],
    ["minimiza os dois", ["minimiza os dois"]],
    ["abre os três: discord, spotify e steam", ["abre discord", "abre spotify", "abre steam"]],
    ["abre o chrome em uma aba anônima", ["abre o chrome", "abre uma aba anônima"]],
    ["abre o discord, se não tiver aberto", ["abre o discord"]],
    ["abre o tiktok, passa 3 vídeos e volta", ["abre o tiktok", "passa o reels", "passa o reels", "passa o reels", "volta"]],
    ["abre o chrome e rola a tela 2 vezes", ["abre o chrome", "rola a tela", "rola a tela"]],
    ["liga a lanterna por 10 segundos", ["liga a lanterna", "espera 10 segundos", "desliga a lanterna"]],
    ["abaixa o brilho e bloqueia a tela", ["abaixa o brilho", "bloqueia a tela"]],
    ["liga o modo avião e me avisa", ["liga o modo avião"]],
    ["manda pra ana que eu fui e me avisa", ["manda pra ana que eu fui e me avisa"]],
    ["fecha a aba e volta pra anterior", ["fecha a aba", "vai pra aba anterior"]],
  ])("%s", (t, r) => { expect(partes(t)).toEqual(r); });
});
describe("conta em sequência na Calculadora", () => {
  it.each([
    ["faz 15% de 240, depois multiplica por 3", "108", "15/100*240*3"],
    ["faz 12 vezes 8, soma 10 e divide por 2", "53", "12*8+10/2"],
    ["quanto é 100 mais 50 e tira 30", "120", "100+50-30"],
    ["10 dividido por 4 e soma 1,5", "4", "10/4+1,5"],
  ])("%s", (t, valor, digitar) => { const c = contaDe(t); expect(c?.valor).toBe(valor); expect(c?.digitar).toBe(digitar); });
  it("não vira conta o que não é", () => {
    for (const t of ["soma 10", "abre o paint e soma 10", "divide por 2", "escreve 12 vezes 8 e soma 10 no word"]) expect(contaDe(t), t).toBeNull();
    expect(continuaConta("soma 10 e divide por 2")).toBe(true); expect(continuaConta("tira um print")).toBe(false); expect(continuaConta("abre o paint")).toBe(false);
  });
  it("fica junta no pedido, e \"me fala\" não pensa de novo", () => {
    expect(partes("abre a calculadora, faz 15% de 240, depois multiplica por 3 e me fala")).toEqual(["abre a calculadora", "faz 15% de 240, depois multiplica por 3"]);
    expect(partes("faz 12 vezes 8, soma 10 e divide por 2")).toEqual(["faz 12 vezes 8, soma 10 e divide por 2"]);
    expect(partes("abre a calculadora, faz 25 vezes 4 e me fala o resultado")).toEqual(["abre a calculadora", "faz 25 vezes 4"]);
  });
});
