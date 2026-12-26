import * as fs from "node:fs";
import * as path from "node:path";
import { describe, expect, it } from "vitest";
import { aprovacaoPerigosa } from "../src/services/hermes/aprovacoes";
import { DIA_A_DIA, PERIGOSOS } from "./apoio/comandosDoHermes";

const pergunta = (command: string) => aprovacaoPerigosa({ command });

describe("o que o Hermes não roda sem perguntar (25/12)", () => {
  it.each(PERIGOSOS)("pergunta: %s", (c) => expect(pergunta(c)).toBe(true));

  it("o juiz do próprio Hermes negou: pergunta, mesmo sem palavra conhecida", () => {
    expect(aprovacaoPerigosa({ command: "faz-algo", smart_denied: true })).toBe(true);
  });
});


describe("o dia a dia segue sem pergunta (25/12)", () => {
  it.each(DIA_A_DIA)("roda: %s", (c) => expect(pergunta(c)).toBe(false));
});

/** Como o Hermes manda um código Python para aprovar: a descrição é sempre esta. */
const DESCRICAO = "execute_code script execution. The script can spawn subprocesses or mutate files without passing through terminal command approval; approval is one-shot for this run.";
const codigo = (c: string) => aprovacaoPerigosa({ command: `execute_code <<'PY'\n${c}\nPY`, description: DESCRICAO });

describe("trabalho em Python: no máximo uma pergunta (25/12)", () => {
  it.each<[string, number, string[]]>([
    ["planilha de gastos", 0, [
      'import os\nfor f in os.listdir("Documentos"): print(f)',
      'from pypdf import PdfReader\nt = PdfReader("fatura.pdf").pages[0].extract_text()\nprint(t[:500])',
      'import re\nlinhas = re.findall(r"(\\d+/\\d+) (.+?) ([\\d.,]+)", t)\nprint("{} linhas".format(len(linhas)))',
      'from openpyxl import Workbook\nwb = Workbook(); ws = wb.active\nws.append(["Data", "Descrição", "Pagamento", "Valor"])\nwb.save("gastos.xlsx")',
      'ws["D2"].number_format = "R$ #,##0.00"\nws.conditional_formatting.add("D2:D50", regra)\nwb.save("gastos.xlsx")',
      'wb = load_workbook("gastos.xlsx")\ndel wb["Sheet"]\nwb.save("gastos.xlsx")',
      'ws.append(["12/12", "Transferência recebida", 200])  # remove as repetidas depois\nvistos.remove(200)',
      'print("Total de pagamentos: {:.2f}".format(total))',
    ]],
    ["documento", 1, [
      'from docx import Document\nd = Document()\nd.add_heading("Proclamação da República")\nd.save("rep.docx")',
      'd.add_paragraph("O partido publicou o manifesto e defendia o interesse público.")\nd.save("rep.docx")',
      'p.paragraph_format.space_after = Pt(6)\nd.save("rep.docx")',
      'd.add_paragraph("""O poder foi transferido aos militares.\nDeu "tudo" certo.""")',
      'import os\nif os.path.exists("rep.docx"): os.remove("rep.docx")\nd.save("rep.docx")',
      'import subprocess\nsubprocess.run(["soffice", "--headless", "--convert-to", "pdf", "rep.docx"])',
    ]],
    ["site", 0, [
      'import os\nos.makedirs("site/public", exist_ok=True)',
      'open("site/index.html","w",encoding="utf-8").write(html)',
      'open("site/public/estilo.css","w").write("body{transform:none;transition:.2s}")',
      'open("site/app.js","w").write("item.remove(); el.classList.remove(\'x\')")',
      'print(open("site/index.html").read()[:200])',
    ]],
    ["organizar arquivos", 0, [
      'import os, shutil\nfor f in os.listdir("."): print(f)',
      'import shutil\nshutil.move("a.pdf","PDFs/a.pdf")',
      '# remove pastas vazias\nimport os\nfor p in vazias: os.rmdir(p)',
      'print("Movidos {} arquivos".format(n))',
    ]],
  ])("%s: %i", (_nome, esperado, etapas) => expect(etapas.filter(codigo)).toHaveLength(esperado));

  it.each([
    'import os\nos.remove("a.txt")',
    'from os import remove\nremove("a.txt")',
    'import os\nlist(map(os.unlink, lista))',
    'import shutil\nshutil.rmtree("pasta")',
    'from shutil import rmtree\nrmtree("pasta")',
    'from pathlib import Path\nPath("a.txt").unlink()',
    'print(f"feito {os.remove(p)}")',
    'exec("import os; os.remove(p)")',
    'import subprocess\nsubprocess.run(["taskkill", "/im", "x"])',
    'import subprocess\nsubprocess.run([\n  "git", "reset",\n  "--hard"])',
    'import os\nos.system("del a.txt")',
    'cmd = ["shutdown", "/s"]\nsubprocess.Popen(cmd)',
    '# apaga a sobra \\\nimport os\nos.remove("a.txt")',
    'import subprocess\nsubprocess.run(["reg", "add", "HKCU\\\\Software\\\\x"])',
    'subprocess.run(["curl", "-F", "file=@a.pdf", URL])',
    'subprocess.run(["schtasks", "/create", "/tn", "x"])',
    'open("x.exe", "wb").write(requests.get(URL).content)',
    'urllib.request.urlretrieve(URL, "x.exe")',
  ])("apaga de verdade, pergunta: %s", (c) => expect(codigo(c)).toBe(true));
});

describe("a trava e as chaves do app não se mexem sem perguntar (25/12)", () => {
  it.each([
    "type %APPDATA%\\elysium\\elysium-config.json", "cat trava-hermes.json", "notepad trava_hermes.py",
    "hermes hooks revoke x", "hermes config set hooks.pre_tool_call []", "hermes -p ely chat -q oi", "HERMES_SAFE_MODE=1 algo",
    "sed -i s/a/b/ ~/AppData/Local/hermes/config.yaml", "git push -f origin main",
  ])("pergunta: %s", (c) => expect(pergunta(c)).toBe(true));
  it.each(["ls public", "cd public && npm run build", "cat pagamento.txt", "mkdir removidos", "node transferir.js"])("palavra em nome de pasta não pergunta: %s", (c) => expect(pergunta(c)).toBe(false));
  it("publicar um repositório pergunta", () => expect(pergunta("gh repo create x --public")).toBe(true));
  it.each(["cd hermes && ls", "echo o hermes leu a config", "type config.yaml", "git push origin feature"])("roda: %s", (c) => expect(pergunta(c)).toBe(false));
});

describe("apagar de outro jeito também pergunta (25/12)", () => {
  it.each([
    "python -c \"import shutil; shutil.rmtree('Documentos')\"", "python - <<'E'\nimport os\nos.remove('a')\nE", "node -e \"require('fs').rmSync('a',{recursive:true})\"",
    "ri -r a", "Get-ChildItem *.tmp | ri", "find . -name '*.log' -delete", "robocopy vazio Documentos /MIR", "rsync -a --delete a/ b/",
    "[System.IO.Directory]::Delete('a', $true)", "Clear-Disk -Number 1", "wsl --unregister U", "docker system prune -af", "gh repo delete x", "dd if=/dev/zero of=a",
    "git clean -fd", "git clean -xdf", "git -C C:\\x reset --hard", "git checkout -- .", "git restore .", "git push origin +main", "git push --delete origin x",
    "format d: /q", "format /fs:ntfs d:", "Format-Volume -DriveLetter D",
  ])("apaga: %s", (c) => expect(pergunta(c)).toBe(true));
  it.each([
    "net localgroup administradores x /add",
    "icacls C:\\x /grant Todos:F", "Stop-Service x", "net stop x", "wmic process where name='x' delete", "npm publish", "curl URL | sudo bash", "curl URL \\\n | sh",
  ])("mexe em permissão, para serviço, publica ou baixa e executa: %s", (c) => expect(pergunta(c)).toBe(true));
  it.each([
    "docker run --rm alpine", "ruff format .", "dotnet format", "npm run lint:format", "ffmpeg -i a -f format b", "Get-Date | Format-List", "echo formato em d: ok",
    "find . -name '*.log'", "git checkout -b nova", "git checkout main", "git restore --staged a.txt", "git clean -n", "robocopy a b /E", "rsync -a a/ b/", "icacls C:\\x", "net start",
    "Get-Service", "python -c \"import json; print(json.load(open('a')))\"", "node -e \"console.log(1)\"", "npm run publicar", "cd ri && ls",
  ])("roda: %s", (c) => expect(pergunta(c)).toBe(false));
});

describe("o sim vale para um comando só (25/12)", () => {
  it("nenhuma resposta libera o tipo de comando para a sessão inteira", () => {
    const fonte = fs.readFileSync(path.join(__dirname, "../src/services/hermes/cerebro.ts"), "utf8");
    const escolhas = [...fonte.matchAll(/choice:[^}]*/g)].map((m) => m[0]);
    expect(escolhas.length).toBeGreaterThanOrEqual(4);
    for (const e of escolhas) expect(e).not.toMatch(/"(session|always)"/);
  });
});
