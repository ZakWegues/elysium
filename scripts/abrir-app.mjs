/**
 * Abre o app inteiro fora da tela, com pasta de dados temporária e `--dev` (porta 4300), confere que o
 * painel carrega sem erro no console e fecha pelo "Sair" da bandeja. Duas vezes:
 *
 *   1. sem dado nenhum, como na primeira abertura;
 *   2. com todos os arquivos de dados estragados (cortado, vazio e com zeros, revezando).
 *
 * Não encosta no ELYSIUM instalado: outra pasta, outra porta, sem atalho de teclado, sem internet.
 *
 *   npm run build && node scripts/abrir-app.mjs
 *   ... --foto pasta     guarda uma foto do painel de cada abertura
 */
import { spawn, execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const raiz = path.resolve(import.meta.dirname, "..");
const electron = createRequire(import.meta.url)("electron");
const fotos = process.argv.includes("--foto") ? path.resolve(process.argv[process.argv.indexOf("--foto") + 1]) : "";
if (!fs.existsSync(path.join(raiz, "dist", "main", "entrada.js"))) { console.error("Falta compilar: npm run build"); process.exit(2); }
if (fotos) fs.mkdirSync(fotos, { recursive: true });

const saida = fs.mkdtempSync(path.join(os.tmpdir(), "elysium-abrir-"));
// O nome "elysium-dev" importa: com outro, o app copiaria para cá os dados do NEUROAXIS que houver neste PC.
const dados = path.join(saida, "elysium-dev");
fs.mkdirSync(dados);

/** Os processos que ainda são deste teste (o app, as telas dele e os PowerShell que ele abriu). */
function sobrando(pid) {
  const ps = `Get-CimInstance Win32_Process | Where-Object { $_.ProcessId -ne $PID -and ($_.ParentProcessId -eq ${pid} -or "$($_.CommandLine)".Contains($env:NX_PASTA)) } | ForEach-Object { "$($_.ProcessId) $($_.Name)" }`;
  return execFileSync("powershell.exe", ["-NoProfile", "-NonInteractive", "-Command", ps], { encoding: "utf8", windowsHide: true, env: { ...process.env, NX_PASTA: dados } }).trim();
}

async function abrir(nome) {
  const t0 = Date.now(), problemas = [];
  fs.rmSync(path.join(saida, "resultado.json"), { force: true });
  const env = { ...process.env, ELYSIUM_TESTE_SAIDA: saida, ELYSIUM_TESTE_FOTO: fotos && path.join(fotos, `${nome.replace(/ /g, "-")}.png`), GROQ_API_KEY: "" };
  delete env.ELECTRON_RUN_AS_NODE;
  const filho = spawn(electron, ["-r", path.join(raiz, "scripts", "abrir-app-dentro.cjs"), raiz, "--dev", `--user-data-dir=${dados}`, "--disable-features=CalculateNativeWinOcclusion", "--disable-backgrounding-occluded-windows"], { env, windowsHide: true, stdio: ["ignore", "pipe", "pipe"] });
  let log = "";
  for (const s of [filho.stdout, filho.stderr]) s.on("data", (d) => { log += d; });
  const relogio = setTimeout(() => { problemas.push("não fechou em 45 s"); filho.kill(); }, 45_000);
  const codigo = await new Promise((ok) => filho.once("exit", (c) => ok(c)));
  clearTimeout(relogio);

  let r = null;
  try { r = JSON.parse(fs.readFileSync(path.join(saida, "resultado.json"), "utf8")); } catch { problemas.push("o painel não chegou a abrir"); }
  if (codigo !== 0) problemas.push(`saiu com o código ${codigo}`);
  if (r) {
    problemas.push(...r.erros.map((e) => `erro na tela: ${e}`));
    if (!(r.painel?.botoes > 10 && r.painel.texto > 50)) problemas.push(`o painel abriu vazio: ${JSON.stringify(r.painel)}`);
  }
  problemas.push(...log.split(/\r?\n/).filter((l) => /erro não tratado|promessa rejeitada/.test(l)));
  await new Promise((ok) => setTimeout(ok, 500));
  const resto = sobrando(filho.pid);
  if (resto) problemas.push(`sobrou processo aberto: ${resto.replace(/\r?\n/g, ", ")}`);
  console.log(`${problemas.length ? "FALHA" : "OK   "} ${nome}: painel em ${((r?.carregouEm ?? 0) / 1000).toFixed(1)} s, tudo em ${((Date.now() - t0) / 1000).toFixed(1)} s`);
  for (const p of problemas) console.log(`      ${p}`);
  return { ok: !problemas.length, r, log };
}

const guardados = () => fs.readdirSync(dados).filter((n) => n.endsWith(".json")).sort();
let ok = true;
try {
  const vazio = await abrir("sem dados");
  ok &&= vazio.ok;
  if (!vazio.ok) console.log(vazio.log.slice(-3000));

  const nomes = guardados();
  const estragos = [(b) => b.subarray(0, Math.floor(b.length / 2)), () => Buffer.alloc(0), (b) => Buffer.alloc(b.length)];
  nomes.forEach((n, i) => { const a = path.join(dados, n); fs.writeFileSync(a, estragos[i % 3](fs.readFileSync(a))); });
  const ruim = await abrir(`${nomes.length} arquivos estragados`);
  ok &&= ruim.ok;
  const tortos = guardados().filter((n) => { try { JSON.parse(fs.readFileSync(path.join(dados, n), "utf8")); return false; } catch { return true; } });
  if (tortos.length) { ok = false; console.log(`      continuam estragados: ${tortos.join(", ")}`); }
  // Pelo registro, e não pela notificação: com um jogo aberto ela espera.
  if (!/\[dados\] aviso: /.test(ruim.log)) { ok = false; console.log("      não avisou que havia dados estragados"); }
  if (!ruim.ok) console.log(ruim.log.slice(-3000));
} finally {
  fs.rmSync(saida, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 });
}
process.exit(ok ? 0 : 1);
