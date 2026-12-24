import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { Stockfish } from "../src/services/lume/jogos/stockfish";
import { casaDe, deFen, fazer, INICIO, lances, paraFen, textoDoLance } from "../src/services/lume/jogos/xadrez";

// Um motor de mentira que fala a mesma língua e anota o que recebeu.
const pasta = fs.mkdtempSync(path.join(os.tmpdir(), "motor-")), anotado = path.join(pasta, "ouviu.txt");
const falso = (resposta: string) => {
  const f = path.join(pasta, `m${Math.random()}.cjs`);
  fs.writeFileSync(f, `require("readline").createInterface({input:process.stdin}).on("line",(l)=>{require("fs").appendFileSync(${JSON.stringify(anotado)},l+"\\n");if(l.startsWith("go")){${resposta}}});`);
  return new Stockfish(process.execPath, [f]);
};
const diz = (t: string) => `process.stdout.write(${JSON.stringify(t)});`;
afterAll(() => fs.rmSync(pasta, { recursive: true, force: true }));

describe("motor de xadrez de fora", () => {
  it.each([INICIO, "r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R b Kq - 4 1", "rnbqkbnr/ppp1pppp/8/8/3pP3/8/PPPP1PPP/RNBQKBNR b KQkq e3 0 1"])("escreve a posição: %s", (fen) => { expect(paraFen(deFen(fen))).toBe(fen); });

  it("lê o lance e a nota, e conta os lances já feitos", async () => {
    const m = falso(diz("info depth 9 score cp 31 nodes 1 pv e2e4\ninfo depth 12 seldepth 20 score mate 3 pv e2e4\nbestmove e2e4 ponder e7e5\n"));
    const p = deFen(INICIO), e = await m.lance(p, 50);
    expect(textoDoLance(e!.lance)).toBe("e2e4"); expect(e!.nota).toBe(99_997); expect(e!.fundo).toBe(12);
    const de = (q: typeof p, a: string, b: string) => fazer(q, lances(q).find((l) => l.de === casaDe(a) && l.para === casaDe(b))!);
    // Este motor só sabe dizer e2e4, que já não vale: null, e o motor próprio joga.
    expect(await m.lance(de(de(p, "e2", "e4"), "e7", "e5"), 50)).toBeNull();
    m.fechar(); expect(fs.readFileSync(anotado, "utf8")).toContain(`position fen ${INICIO} moves e2e4 e7e5`);
  });
  it("promoção que não é dama fica para o motor próprio", async () => { const m = falso(diz("bestmove a7a8n\n")); expect(await m.lance(deFen("8/P6k/8/8/8/8/8/K7 w - - 0 1"), 50)).toBeNull(); m.fechar(); });
  it("caiu no meio ou não existe: null, sem travar", async () => {
    const m = falso("process.exit(1);"); expect(await m.lance(deFen(INICIO), 50)).toBeNull(); expect(await m.lance(deFen(INICIO), 50)).toBeNull();
    expect(await new Stockfish(path.join(pasta, "nada.exe")).lance(deFen(INICIO), 50)).toBeNull();
  });
});
