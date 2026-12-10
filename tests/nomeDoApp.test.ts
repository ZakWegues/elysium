import { describe, expect, it } from "vitest";
import { listaDeRam, nomeDoApp, porApp, tamanho } from "../src/services/nomeDoApp";

describe("o nome de verdade do programa (07/12)", () => {
  it("troca o nome cru do Windows pelo que uma pessoa reconhece", () => {
    expect(nomeDoApp("MsMpEng#2")).toBe("Antivírus do Windows (Defender)");
    expect(nomeDoApp("chrome#14")).toBe("Google Chrome");
    expect(nomeDoApp("Memory Compression")).toBe("Compressão de memória do Windows");
    expect(nomeDoApp("vmmemWSL")).toBe("Máquina virtual (WSL/Docker)");
    expect(nomeDoApp("WmiPrvSE#2")).toBe("Instrumentação do Windows (WMI)");
    expect(nomeDoApp("StartMenuExperienceHost")).toBe("Menu Iniciar");
    expect(nomeDoApp("FortniteClient-Win64-Shipping")).toBe("Fortnite");
  });
  it("sem tabela, usa a descrição do executável; sem ela, o nome limpo", () => {
    expect(nomeDoApp("xyzapp", "Meu Programa Bacana")).toBe("Meu Programa Bacana");
    expect(nomeDoApp("xyzapp#3")).toBe("Xyzapp");
  });
  it("soma as partes do mesmo programa e ordena pela memória", () => {
    const a = porApp([
      { name: "chrome#1", ramMB: 900 }, { name: "chrome#2", ramMB: 700 },
      { name: "MsMpEng", ramMB: 400 }, { name: "claude", ramMB: 1200 },
    ]);
    expect(a.map((x) => [x.app, x.ramMB, x.partes])).toEqual([
      ["Google Chrome", 1600, 2], ["Claude", 1200, 1], ["Antivírus do Windows (Defender)", 400, 1],
    ]);
    expect(listaDeRam(a)).toBe("Google Chrome (1,6 GB), Claude (1,2 GB) e Antivírus do Windows (Defender) (400 MB)");
    expect(tamanho(640)).toBe("640 MB");
  });
});
