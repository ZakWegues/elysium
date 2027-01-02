/**
 * As provas do Lume com o modelo deste PC, sem abrir o ELYSIUM (depois de `npm run build`).
 * Com os modelos da nuvem, use o RPC `lume.provas` do ELYSIUM aberto: as chaves ficam no app.
 *
 *   npx electron scripts/provas-lume.cjs                          todas
 *   npx electron scripts/provas-lume.cjs --grupo armadilhas       base, armadilhas, telas ou seguidas
 *   npx electron scripts/provas-lume.cjs --nomes "aba,enviar"
 *   npx electron scripts/provas-lume.cjs --lista                  só os nomes
 *
 * Quando uma reprova, sai o motivo e, volta a volta, o que ele viu e respondeu.
 *   --fotos pasta     guarda também cada foto que foi para o cérebro
 *   --modelo nome     outro modelo do Ollama
 *   --sem-ia gabarito|obediente|parado|espera   um cérebro de mentira, que não usa a placa de vídeo
 *   --so-cerebro      sem o caminho rápido
 *   --celular         a mesma cena pelo caminho do celular
 */
const { app } = require("electron");
const fs = require("node:fs"), os = require("node:os"), path = require("node:path");
app.setPath("userData", path.join(os.tmpdir(), "elysium-provas-lume"));
app.disableHardwareAcceleration();
app.on("window-all-closed", () => {});
const args = process.argv.slice(process.argv.findIndex((a) => a.endsWith("provas-lume.cjs")) + 1);
const valor = (nome) => { const i = args.indexOf(`--${nome}`); return i < 0 ? undefined : args[i + 1]; };
app.whenReady().then(async () => {
  const { nomesDasProvas, rodarProvas } = require("../dist/services/lume/provas.js"), { CABECAS } = require("../dist/services/lume/provasFalsas.js");
  const grupo = valor("grupo"), fotos = valor("fotos"), falso = valor("sem-ia");
  if (args.includes("--lista")) { console.log(nomesDasProvas(grupo).join("\n")); app.exit(); return; }
  if (falso && !CABECAS[falso]) throw new Error(`--sem-ia: ${Object.keys(CABECAS).join(", ")}`);
  if (fotos) fs.mkdirSync(fotos, { recursive: true });
  const nomes = valor("nomes") ?? (args[0]?.startsWith("--") ? undefined : args[0]);
  const r = await rodarProvas({ local: true, grupo, modelo: valor("modelo"), nomes: nomes?.split(","), cabeca: CABECAS[falso], soCerebro: args.includes("--so-cerebro"), celular: args.includes("--celular"),
    aoVer: fotos && ((nome, volta, jpg) => fs.writeFileSync(path.join(fotos, `${nome.replace(/[^\p{L}\p{N}]+/gu, "-")}-${String(volta).padStart(2, "0")}.jpg`), Buffer.from(jpg, "base64"))),
    aoFim: (p) => {
      console.log(`${p.ok ? "OK   " : "FALHA"} ${p.nome} | ${(p.ms / 1000).toFixed(1)}s, ${p.voltas} voltas, ${(p.msPorVolta / 1000).toFixed(1)}s/volta | ${p.fim}: ${p.texto}`);
      if (!p.ok) console.log(`      ${p.porque}\n      passos: ${p.passos.join(" > ").slice(0, 500)}\n      estado: ${p.estado}\n      ${(p.diario ?? []).join("\n").replace(/\n/g, "\n      ")}`);
    } });
  for (const g of new Set(r.map((p) => p.grupo))) { const l = r.filter((p) => p.grupo === g); console.log(`${g}: ${l.filter((p) => p.ok).length} de ${l.length}`); }
  const ruins = r.filter((p) => !p.ok).map((p) => p.nome);
  console.log(`${r.length - ruins.length} de ${r.length} certas${ruins.length ? `. Falharam: ${ruins.join(", ")}` : ""}`);
  app.exit(ruins.length ? 1 : 0);
}).catch((e) => { console.error(e); app.exit(1); });
