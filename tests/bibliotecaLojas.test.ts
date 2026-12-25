import { afterAll, beforeAll, describe, expect, it } from "vitest";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { bibliotecasDaSteam, idDaPasta, lerJogoXbox, lerManifestoEpic, lerManifestoSteam, lerVdf, pastaDoGamingRoot, urlDaEpic, varrer, type Varreduras } from "../src/services/biblioteca/lojas";

let raiz = "";
const p = (...x: string[]): string => path.join(raiz, ...x);
/** Arquivo de mentira; o tamanho é só anunciado (o disco não grava os zeros). */
function arq(caminho: string, conteudo: string | number = ""): void {
  fs.mkdirSync(path.dirname(caminho), { recursive: true });
  fs.writeFileSync(caminho, typeof conteudo === "string" ? conteudo : "");
  if (typeof conteudo === "number") fs.truncateSync(caminho, conteudo);
}
const MB = 1024 * 1024;
const acf = (appid: number, name: string, dir: string, flags = 4, build = "1"): string =>
  `"AppState"\n{\n\t"appid"\t\t"${appid}"\n\t"name"\t\t"${name}"\n\t"StateFlags"\t\t"${flags}"\n\t"installdir"\t\t"${dir}"\n\t"LastPlayed"\t\t"1798148819"\n\t"SizeOnDisk"\t\t"7590932238"\n\t"buildid"\t\t"${build}"\n\t"InstalledDepots"\n\t{\n\t\t"1"\n\t\t{\n\t\t\t"size"\t\t"5"\n\t\t}\n\t}\n}\n`;
const item = (o: Record<string, unknown>): string => JSON.stringify({ bIsExecutable: true, bIsIncompleteInstall: false, AppCategories: ["games", "applications"], LaunchExecutable: "Jogo/Binaries/Win64/JogoBootstrapper.exe", DisplayName: "Jogo", AppName: "Jogo", CatalogNamespace: "ns", CatalogItemId: "abc", AppVersionString: "1", InstallSize: 10, MainGameAppName: "", ...o });

beforeAll(() => {
  raiz = fs.mkdtempSync(path.join(os.tmpdir(), "biblioteca-"));
  arq(p("Steam/steamapps/libraryfolders.vdf"), `"libraryfolders"\n{\n "0"\n {\n "path" "${p("Steam").replace(/\\/g, "\\\\")}"\n }\n "1"\n {\n "path" "${p("Lib2").replace(/\\/g, "\\\\")}"\n "apps"\n {\n "10" "5"\n }\n }\n}`);
  arq(p("Steam/steamapps/appmanifest_228980.acf"), acf(228980, "Steamworks Common Redistributables", "Steamworks Shared"));
  arq(p("Steam/steamapps/common/Steamworks Shared/VC_redist.x64.exe"), 200 * MB);
  // Unity: executável pequeno com a pasta de dados ao lado.
  arq(p("Lib2/steamapps/appmanifest_10.acf"), acf(10, "Mira", "Mira"));
  arq(p("Lib2/steamapps/common/Mira/Mira.exe"), 700_000);
  arq(p("Lib2/steamapps/common/Mira/Mira_Data/StreamingAssets/MiraLinksHandler.exe"), 23 * MB);
  arq(p("Lib2/steamapps/common/Mira/UnityCrashHandler64.exe"), 2 * MB);
  arq(p("Lib2/steamapps/appmanifest_431960.acf"), acf(431960, "Wallpaper Engine", "wallpaper_engine"));
  arq(p("Lib2/steamapps/common/wallpaper_engine/wallpaper64.exe"), 200 * MB);
  arq(p("Lib2/steamapps/appmanifest_20.acf"), acf(20, "Baixando Ainda", "Baixando", 1026));
  arq(p("Lib2/steamapps/common/Baixando/x.exe"), 200 * MB);
  // Sem manifesto: um de verdade, um que é só o executável esquecido, um só de configuração.
  arq(p("Lib2/steamapps/common/Solto/Game/Binaries/Win64/Solto-Win64-Shipping.exe"), 80 * MB);
  arq(p("Lib2/steamapps/common/Solto/Game/Content/Paks/a.pak"), 300 * MB);
  arq(p("Lib2/steamapps/common/Sobra com exe/Sobra.exe"), 17 * MB);
  arq(p("Lib2/steamapps/common/Sobra/saves/a.sav"), 400 * MB);
  arq(p("Lib2/steamapps/common/screenshots/foto.png"), 1);

  arq(p("Epic/Manifests/a.item"), item({ InstallLocation: p("Jogos/Jogo") }));
  arq(p("Epic/Manifests/b.item"), item({ DisplayName: "Conteúdo extra", AppName: "extra", LaunchExecutable: "", bIsExecutable: false, AppCategories: ["hidden"], MainGameAppName: "Jogo", InstallLocation: p("Jogos/Jogo") }));
  arq(p("Epic/Manifests/c.item"), item({ DisplayName: "Apagado na mão", AppName: "foi", InstallLocation: p("Jogos/NaoExiste") }));
  arq(p("Epic/Manifests/d.item"), "{ quebrado");
  arq(p("Jogos/Jogo/Jogo/Binaries/Win64/JogoBootstrapper.exe"), 3 * MB);
  arq(p("Jogos/Jogo/Jogo/Binaries/Win64/JogoCliente-Win64-Shipping.exe"), 400 * MB);
  arq(p("Jogos/Jogo/Engine/Binaries/Win64/CrashReportClient.exe"), 25 * MB);

  arq(p("Xbox/GameSave/wgs/a.dat"), 10);
  arq(p("Xbox/Corrida/Content/MicrosoftGame.config"), `<?xml version="1.0"?><Game><Identity Name="Fab.Corrida" Publisher="CN=X" Version="1.2.0.0"/><ExecutableList><Executable Name="Corrida.exe" Id="Game"/></ExecutableList><ShellVisuals DefaultDisplayName="Corrida Total"/></Game>`);
  arq(p("Xbox/Corrida/Content/gamelaunchhelper.exe"), 10);
  arq(p("Riot/Riot Client.old/RiotClientServices.exe.old.old"), 10);
});
afterAll(() => fs.rmSync(raiz, { recursive: true, force: true }));
const raizes = () => ({ steam: p("Steam"), epic: p("Epic"), riot: p("Riot"), xbox: [p("Xbox"), p("nao-existe")] });

describe("os arquivos das lojas", () => {
  it("vdf: blocos dentro de blocos e barra dobrada", () => {
    expect(lerVdf('"a" { "b" "C:\\\\x" "c" { "d" "1" } } "e" "f"')).toEqual({ a: { b: "C:\\x", c: { d: "1" } }, e: "f" });
    expect(bibliotecasDaSteam('"libraryfolders" { "0" { "path" "C:\\\\S" } "1" { "path" "D:\\\\L" } "contentid" "9" }')).toEqual(["C:\\S", "D:\\L"]);
    expect(lerVdf("lixo } } {")).toEqual({});
  });
  it("manifesto da Steam que aponta para fora da pasta não vale", () => {
    expect(lerManifestoSteam(acf(1, "X", "..\\\\..\\\\Windows"))).toBe(null);
    expect(lerManifestoSteam(acf(1, "X", ".."))).toBe(null);
    expect(lerManifestoSteam("")).toBe(null);
    expect(lerManifestoSteam(acf(1, "X", "X"))).toMatchObject({ appid: "1", jogo: true, pronto: true, ultimoUso: 1798148819000 });
  });
  it("ferramenta da Steam não é jogo", () => {
    for (const n of ["Proton 9.0", "Steam Linux Runtime 3.0", "ARK Dedicated Server", "SteamVR", "Halo Soundtrack"]) expect(lerManifestoSteam(acf(5, n, "x"))?.jogo, n).toBe(false);
    for (const n of ["Protonium", "Aimlabs", "ELDEN RING"]) expect(lerManifestoSteam(acf(5, n, "x"))?.jogo, n).toBe(true);
  });
  it("Epic: instalação pela metade e programa não entram; o endereço é o do atalho dela", () => {
    expect(lerManifestoEpic(item({ InstallLocation: "D:/x", bIsIncompleteInstall: true }))).toBe(null);
    expect(lerManifestoEpic(item({ InstallLocation: "D:/x", AppCategories: ["engines"] }))).toBe(null);
    expect(urlDaEpic({ app: "Jogo", espaco: "ns", item: "abc" })).toBe("com.epicgames.launcher://apps/ns%3Aabc%3AJogo?action=launch&silent=true");
  });
  it("Xbox: a pasta do disco e o arquivo do jogo", () => {
    const b = Buffer.concat([Buffer.from("RGBX"), Buffer.from([1, 0, 0, 0]), Buffer.from("pcgames\0", "utf16le")]);
    expect(pastaDoGamingRoot(b)).toBe("pcgames");
    expect(pastaDoGamingRoot(Buffer.from("nada disso aqui"))).toBe(null);
    expect(lerJogoXbox("<Game/>")).toBe(null);
  });
});

describe("varrer", () => {
  it("só jogo de verdade entra, com o processo certo", async () => {
    const r = await varrer(raizes());
    expect(r.jogos.map((j) => j.id).sort()).toEqual(["epic:Jogo", "steam:10", "xbox:Fab.Corrida"]);
    const mira = r.jogos.find((j) => j.id === "steam:10")!, jogo = r.jogos.find((j) => j.id === "epic:Jogo")!, corrida = r.jogos.find((j) => j.loja === "xbox")!;
    expect(mira.processos).toEqual(["mira"]);
    expect(mira.abrir).toEqual({ url: "steam://rungameid/10" });
    // O abridor fica de fora: aberto sem o jogo, contaria tempo à toa.
    expect(jogo.processos).toEqual(["jogocliente-win64-shipping"]);
    expect(corrida).toMatchObject({ nome: "Corrida Total", processos: ["corrida"] });
    expect(corrida.abrir).toEqual({ exe: p("Xbox/Corrida/Content/gamelaunchhelper.exe") });
  });
  it("pasta sem manifesto: só a que tem executável e peso de jogo", async () => {
    const r = await varrer(raizes());
    expect(r.achados.map((a) => a.nome)).toEqual(["Solto"]);
    expect(r.achados[0]).toMatchObject({ id: idDaPasta(p("Lib2/steamapps/common/Solto")), processos: ["solto-win64-shipping"] });
  });
  it("a segunda leitura usa a varredura guardada; versão nova varre de novo", async () => {
    const g: Varreduras = {};
    await varrer(raizes(), g);
    const pasta = p("Lib2/steamapps/common/Mira");
    g[pasta] = { ...g[pasta], exes: [{ arq: path.join(pasta, "Guardado.exe"), bytes: 1, unity: false }] };
    expect((await varrer(raizes(), g)).jogos.find((j) => j.id === "steam:10")!.processos).toEqual(["guardado"]);
    arq(p("Lib2/steamapps/appmanifest_10.acf"), acf(10, "Mira", "Mira", 4, "2"));
    expect((await varrer(raizes(), g)).jogos.find((j) => j.id === "steam:10")!.processos).toEqual(["mira"]);
  });
  it("PC sem loja nenhuma: lista vazia, sem erro", async () => {
    expect(await varrer({ steam: null, epic: p("x"), riot: p("y"), xbox: [] })).toEqual({ jogos: [], achados: [] });
  });
});
