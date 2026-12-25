import { execFileSync } from "node:child_process";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { afterAll, beforeEach, expect, it, vi } from "vitest";
vi.mock("electron", () => ({ app: { getPath: () => "." }, shell: {} }));
import { pedidoDeArquivo } from "../src/services/lume/arquivos";
import { enxugar } from "../src/services/lume/fala";
import { acharPasta, fazerArquivo } from "../src/services/lume/fazerArquivo";

const raiz = fs.mkdtempSync(path.join(os.tmpdir(), "lume-arquivos-")); let n = 0, casa = "";
const pastas = (q: string) => { const p = path.join(casa, q); fs.mkdirSync(p, { recursive: true }); return p; };
const em = (...p: string[]) => path.join(casa, ...p), faz = async (t: string) => (await fazerArquivo(pedidoDeArquivo(t)!, pastas)).fim;
beforeEach(() => { casa = path.join(raiz, String(++n)); for (const q of ["desktop", "documents", "downloads"]) pastas(q); });
afterAll(() => { fs.rmSync(raiz, { recursive: true, force: true }); });

it("cria, uma dentro da outra, e o que já existe fica como estava", async () => {
  expect(await faz("cria uma pasta chamada Prova de História")).toBe("Criei a pasta Prova de História na Área de Trabalho."); expect(fs.existsSync(em("desktop", "Prova de História"))).toBe(true);
  expect(await faz("cria uma pasta chamada mapas na pasta prova de história")).toContain("Criei a pasta mapas"); expect(fs.existsSync(em("desktop", "Prova de História", "mapas"))).toBe(true);
  fs.writeFileSync(em("documents", "lista.txt"), "leite"); expect(await faz("cria um arquivo chamado lista.txt nos documentos")).toContain("já existia"); expect(fs.readFileSync(em("documents", "lista.txt"), "utf8")).toBe("leite");
  expect(acharPasta("prova de historia", pastas)).toBe(em("desktop", "Prova de História")); expect(acharPasta("nada", pastas)).toBeNull();
});
it("o nome nunca sai da pasta", async () => { await faz("cria uma pasta chamada ..\\..\\fora"); expect(fs.readdirSync(em("desktop"))).toHaveLength(1); expect(fs.readdirSync(raiz)).toEqual([...Array(n)].map((_, i) => String(i + 1)).filter((x) => fs.existsSync(path.join(raiz, x)))); });
it("renomeia e move sem perder a extensão nem passar por cima de outro", async () => {
  fs.writeFileSync(em("desktop", "prova.pdf"), "a"); fs.mkdirSync(em("desktop", "Escola"));
  expect(await faz("renomeia o arquivo prova.pdf pra prova final")).toBe("Mudei o nome de prova.pdf para prova final.pdf.");
  expect(await faz("move o arquivo prova final.pdf pra pasta escola")).toContain("Movi prova final.pdf"); expect(fs.existsSync(em("desktop", "Escola", "prova final.pdf"))).toBe(true);
  fs.writeFileSync(em("desktop", "prova final.pdf"), "b"); expect(await faz("move o arquivo prova final.pdf pra pasta escola")).toContain("já existe");
  expect(fs.readFileSync(em("desktop", "prova final.pdf"), "utf8")).toBe("b"); expect(fs.readFileSync(em("desktop", "Escola", "prova final.pdf"), "utf8")).toBe("a");
  expect(await faz("move a pasta escola pra pasta escola")).toContain("dentro dela mesma");
});
it("Downloads só quando ele cita; dois com o mesmo nome, pergunta", async () => {
  fs.writeFileSync(em("downloads", "jogo.txt"), "x"); expect(await faz("move o arquivo jogo.txt pra documentos")).toContain("Não achei"); expect(await faz("move o arquivo jogo.txt dos downloads pra documentos")).toContain("Movi");
  fs.writeFileSync(em("desktop", "jogo.txt"), "y"); expect(await faz("renomeia o arquivo jogo.txt pra outro")).toContain("achei 2"); expect(fs.existsSync(em("desktop", "jogo.txt"))).toBe(true);
});
it.runIf(process.platform === "win32")("extrai o .zip numa pasta nova, e diz quando não dá", async () => {
  fs.writeFileSync(em("nota.txt"), "oi"); execFileSync(path.join(process.env.SystemRoot!, "System32", "tar.exe"), ["-a", "-cf", em("desktop", "trabalho.zip"), "-C", casa, "nota.txt"]);
  fs.mkdirSync(em("desktop", "trabalho")); expect(await faz("extrai o arquivo trabalho.zip")).toContain("Extraí trabalho.zip");
  expect(fs.readdirSync(em("desktop", "trabalho"))).toEqual([]); const nova = fs.readdirSync(em("desktop")).find((x) => /^trabalho.+(?<!zip)$/.test(x))!; expect(fs.readFileSync(em("desktop", nova, "nota.txt"), "utf8")).toBe("oi");
  fs.writeFileSync(em("desktop", "ruim.zip"), "não é zip"); expect(await faz("descompacta o ruim.zip")).toContain("Não consegui abrir");
}, 20_000);
it("só pedido claro: apagar, \"tudo\" e frase solta não são daqui", () => {
  for (const t of ["apaga a pasta escola", "move tudo dos downloads pra documentos", "cria uma pasta", "move ele pra direita", "cria uma pasta pra cada matéria e organiza", "passa o discord pra outra tela", "cria um arquivo com o resumo da aula"]) expect(pedidoDeArquivo(t), t).toBeNull();
});
it("tira o jeito de falar sem tocar no que ele dita", () => {
  const p = ["Discord", "Paint"];
  for (const [t, r] of [["mano abre o discord ai", "abre o discord"], ["tem como abrir o Paint?", "abrir o Paint?"], ["mata o discord", "fecha o discord"], ["joga no google quem inventou a roda", "pesquisa quem inventou a roda no google"], ["escreve abre o discord aí mano", "escreve abre o discord aí mano"], ["manda pro João: tem como vir aí?", "manda pro João: tem como vir aí?"], ["mata o chefe da fase", "mata o chefe da fase"], ["quero ficar rico", "quero ficar rico"]]) expect(enxugar(t, p), t).toBe(r);
});
