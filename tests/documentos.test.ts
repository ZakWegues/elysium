import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import * as zlib from "node:zlib";
import { describe, expect, it } from "vitest";
import { contaCabe, fazerDocumento, formulaSegura, montarDocx, montarPagina, montarSlides, montarXlsx, nomeDoDocumento, numeroDaCelula, pedeDocumento } from "../src/services/documentos";

/** Lê o zip de volta pelo índice do fim, como o Word e o Excel fazem. */
function abrir(z: Buffer): Record<string, string> {
  const fim = z.lastIndexOf(Buffer.from("PK\x05\x06", "latin1")), saida: Record<string, string> = {};
  for (let i = 0, o = z.readUInt32LE(fim + 16); i < z.readUInt16LE(fim + 10); i++) {
    const tam = z.readUInt32LE(o + 20), n = z.readUInt16LE(o + 28), local = z.readUInt32LE(o + 42), nome = z.toString("utf8", o + 46, o + 46 + n);
    const dados = zlib.inflateRawSync(z.subarray(local + 30 + z.readUInt16LE(local + 26), local + 30 + z.readUInt16LE(local + 26) + tam));
    expect(zlib.crc32(dados)).toBe(z.readUInt32LE(o + 16));
    saida[nome] = dados.toString("utf8"); o += 46 + n;
  }
  return saida;
}

describe("o que é pedido de documento", () => {
  it("pega pedido de fazer e o tipo certo", () => {
    for (const [t, r] of [["Faz um documento com o resumo da Revolução Francesa", "docx"], ["cria uma planilha de gastos do mês", "xlsx"], ["monta uma apresentação sobre energia solar", "slides"],
      ["faz um site simples para a minha loja", "html"], ["me faz um relatório de vendas no excel", "xlsx"], ["passa isso para um documento do word", "docx"], ["monta meu currículo", "docx"], ["faz uma pesquisa completa sobre bolsas de estudo", "docx"]] as const) expect(pedeDocumento(t), t).toBe(r);
  });
  it("pergunta e coisa de todo dia não viram documento", () => {
    for (const t of ["como faço um site?", "o que é uma planilha", "abre o word", "abre a planilha de gastos", "faz uma rotina no word", "cria um lembrete", "toca uma música", "entra no site da escola"]) expect(pedeDocumento(t), t).toBeNull();
  });
});

describe("Word", () => {
  it("título, listas, tabela e negrito viram documento, com os sinais escapados", () => {
    const d = abrir(montarDocx("# Bom & <novo>\n\n## Parte\nTexto **forte** e *leve*.\n- um\n- dois\n\n| A | B |\n|---|---|\n| 1 | x < y |\n\n### Fim\n1. ok"))["word/document.xml"];
    expect(d).toContain("Bom &amp; &lt;novo&gt;"); expect(d).toContain('w:val="Title"'); expect(d).toContain('w:val="Heading1"');
    expect(d).toMatch(/<w:b\/><\/w:rPr><w:t xml:space="preserve">forte/); expect(d).toContain("x &lt; y");
    expect(d.match(/<w:tr>/g)).toHaveLength(2); expect(d).toContain("•"); expect(d).not.toContain("**");
    for (const tag of ["w:p", "w:r", "w:tbl", "w:tc"]) expect((d.match(new RegExp(`<${tag}>`, "g")) ?? []).length, tag).toBe((d.match(new RegExp(`</${tag}>`, "g")) ?? []).length);
  });
});

describe("Excel", () => {
  it("uma aba por tabela, número é número e fórmula é fórmula", () => {
    const z = abrir(montarXlsx("# Gastos\n## Mês: 1/2\n| Item | Valor |\n|---|---|\n| Luz | 120,50 |\n| Total | =SUM(B2:B2) |\n## Mês: 1/2\n| X |\n|---|\n| 12/05/2026 |")!);
    expect(z["xl/workbook.xml"]).toContain('name="Mês 1 2"'); expect(z["xl/workbook.xml"]).toContain('name="Mês 1 2 2"');
    expect(z["xl/worksheets/sheet1.xml"]).toContain('<c r="B2"><v>120.5</v></c>'); expect(z["xl/worksheets/sheet1.xml"]).toContain("<f>SUM(B2:B2)</f>");
    expect(z["xl/worksheets/sheet2.xml"]).toContain("12/05/2026");
    expect(montarXlsx("não veio tabela")).toBeNull();
  });
  it("fórmula que busca fora vira texto", () => {
    for (const f of ['=HYPERLINK("http://x")', "=WEBSERVICE(A1)", "=cmd|' /C calc'!A0", "=EXEC(A1)"]) expect(formulaSegura(f), f).toBeNull();
    for (const f of ["=SUM(B2:B9)", "=B2*C2", "=IF(B2>10,1,0)", "=(A1+B1)/2"]) expect(formulaSegura(f), f).not.toBeNull();
  });
  it("conta que aponta para fora da tabela ou para ela mesma não entra", () => {
    expect(["SUM(B2:B3)", "B2*C2"].map((f) => contaCabe(f, 4, 4, "D4"))).toEqual([true, true]);
    expect(["SUM(B2:B9)", "H2+B2", "B1*2", "D4+1", "SUM(D2:D4)", "1+1"].map((f) => contaCabe(f, 4, 4, "D4"))).toEqual([false, false, false, false, false, false]);
  });
  it("só vira número o que é número", () => {
    expect(["1.234,56", "R$ 90", "12.5", "-3", "007", "11 98888-7777", "12/05", "1.2.3"].map(numeroDaCelula)).toEqual([1234.56, 90, 12.5, -3, null, null, null, null]);
  });
});

describe("página e nome", () => {
  it("a página não alcança a internet", () => {
    const p = montarPagina("Aqui:\n```html\n<!DOCTYPE html><html><head><title>Oi</title></head><body>x</body></html>\n```")!;
    expect(p.startsWith("<!doctype html>")).toBe(true); expect(p.indexOf("Content-Security-Policy")).toBeLessThan(p.indexOf("<title>")); expect(p).toContain("default-src 'none'");
    expect(montarPagina("sem página")).toBeNull();
  });
  it("os slides viram telas que passam, com o texto escapado", () => {
    const p = montarSlides("# Sol & luz\nEnergia limpa\n\n## Slide 1: Por quê\n- **barata** <já>\n- limpa\n\n---\n## Como\n1. painel")!;
    expect(p.match(/<section/g)).toHaveLength(3); expect(p).toContain("<h2>Por quê</h2>"); expect(p).toContain("<b>barata</b> &lt;já&gt;"); expect(p).toContain("<li>painel</li>"); expect(p).toContain("default-src 'none'");
    expect(montarSlides("só um texto")).toBeNull();
  });
  it("nome de arquivo sempre aceito pelo Windows", () => {
    expect(nomeDoDocumento("# Vendas: 1/2 **ok**?", "")).toBe("Vendas 1 2 ok"); expect(nomeDoDocumento("# CON", "")).toBe("Documento"); expect(nomeDoDocumento("", "...")).toBe("Documento");
  });
});

describe("fazer do começo ao fim", () => {
  const op = (pasta: string, texto: string, extra = {}) => ({ pasta, conversa: "", etapa: () => {}, sinal: new AbortController().signal, pesquisar: async () => "dado", escrever: async () => texto, ...extra });
  it("não passa por cima do que já existe e só pesquisa assunto do mundo", async () => {
    const pasta = fs.mkdtempSync(path.join(os.tmpdir(), "ely-doc-")); let buscas = 0;
    const o = op(pasta, "# Sol\ntexto", { pesquisar: async () => { buscas++; return "dado"; } });
    const a = await fazerDocumento("faz um documento sobre o sol", o), b = await fazerDocumento("faz um documento sobre o sol", o);
    await fazerDocumento("monta meu currículo", o);
    expect(a.arquivos[0]).not.toBe(b.arquivos[0]); expect(buscas).toBe(2); expect(fs.readdirSync(pasta)).toHaveLength(3);
    fs.rmSync(pasta, { recursive: true });
  });
  it("planilha sem tabela falha em vez de salvar lixo; parado no meio não salva", async () => {
    const pasta = path.join(os.tmpdir(), "ely-doc-nao-existe"), c = new AbortController(); c.abort();
    await expect(fazerDocumento("cria uma planilha de gastos", op(pasta, "não sei"))).rejects.toThrow(/arquivo bom/);
    await expect(fazerDocumento("faz um documento sobre o sol", op(pasta, "# a", { sinal: c.signal }))).rejects.toThrow("parada");
    expect(fs.existsSync(pasta)).toBe(false);
  });
});
