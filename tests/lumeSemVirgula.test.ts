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
    ["fecha a aba e volta pra anterior", ["fecha a aba", "vai pra aba anterior"]],
  ])("%s", (t, r) => { expect(partes(t)).toEqual(r); });
});
