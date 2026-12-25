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
