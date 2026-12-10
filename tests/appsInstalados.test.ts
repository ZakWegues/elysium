import { describe, expect, it } from "vitest";
import { caminhoDoAppId, exeDoAppId, filtrarInstalados } from "../src/actions/appsInstalados";

const B = "\\";

describe("programas instalados de verdade (09/12)", () => {
  it("tira desinstalador, ajuda, site e console de gerenciamento; sem repetidos e em ordem", () => {
    const l = filtrarInstalados([
      { Name: "Steam", AppID: ["{7C5A40EF-A0FB-4BFC-874A-C0F2E0B9FA8E}", "Steam", "steam.exe"].join(B) },
      { Name: "Uninstall Steam", AppID: ["{7C5A40EF-A0FB-4BFC-874A-C0F2E0B9FA8E}", "Steam", "uninstall.exe"].join(B) },
      { Name: "7-Zip Help", AppID: ["{6D809377-6AF0-444B-8957-A3773F02200E}", "7-Zip", "7-zip.chm"].join(B) },
      { Name: "Gerenciamento de Impressão", AppID: ["{1AC14E77-02E7-4E5D-B744-2EB1AE5198B7}", "printmanagement.msc"].join(B) },
      { Name: "Calculadora", AppID: "Microsoft.WindowsCalculator_8wekyb3d8bbwe!App" },
      { Name: "calculadora", AppID: "outra" },
      { Name: "", AppID: "x" },
      { Name: "Site do Programa", AppID: "https://exemplo.com" },
    ]);
    expect(l.map((a) => a.nome)).toEqual(["Calculadora", "Steam"]);
    expect(l[1].exe).toBe("steam");
    expect(l[0].exe).toBeUndefined();
  });
  it("acha o executável e o caminho pela pasta conhecida", () => {
    expect(exeDoAppId(["C:", "Riot Games", "Riot Client", "RiotClientServices.exe"].join(B))).toBe("RiotClientServices");
    expect(exeDoAppId("Brave")).toBeUndefined();
    process.env.ProgramW6432 = ["C:", "Program Files"].join(B);
    expect(caminhoDoAppId(["{6D809377-6AF0-444B-8957-A3773F02200E}", "7-Zip", "7zFM.exe"].join(B))).toBe(["C:", "Program Files", "7-Zip", "7zFM.exe"].join(B));
    expect(caminhoDoAppId("Microsoft.WindowsCalculator_8wekyb3d8bbwe!App")).toBeNull();
    expect(caminhoDoAppId(["D:", "Jogos", "x.exe"].join(B))).toBe(["D:", "Jogos", "x.exe"].join(B));
  });
});
