/**
 * As provas do Lume com o modelo deste PC, sem abrir o ELYSIUM (depois de `npm run build`).
 * Com os modelos da nuvem, use o RPC `lume.provas` do ELYSIUM aberto: as chaves ficam no app.
 *
 *   npx electron scripts/provas-lume.cjs [nomes separados por vírgula]
 */
const { app } = require("electron");
const os = require("node:os"), path = require("node:path");
app.setPath("userData", path.join(os.tmpdir(), "elysium-provas-lume"));
app.disableHardwareAcceleration();
app.on("window-all-closed", () => {});
app.whenReady().then(async () => {
  const { rodarProvas } = require("../dist/services/lume/provas.js");
  const nomes = process.argv.slice(process.argv.findIndex((a) => a.endsWith("provas-lume.cjs")) + 1)[0]?.split(",");
  const r = await rodarProvas({ local: true, nomes, aoFim: (p) => {
    console.log(`${p.ok ? "OK   " : "FALHA"} ${p.nome} | ${(p.ms / 1000).toFixed(1)}s, ${p.voltas} voltas, ${(p.msPorVolta / 1000).toFixed(1)}s/volta | ${p.fim}: ${p.texto}`);
    if (!p.ok) console.log(`      passos: ${p.passos.join(" > ").slice(0, 500)} | estado: ${p.estado}`);
  } });
  console.log(`${r.filter((p) => p.ok).length} de ${r.length} certas`);
  app.exit();
}).catch((e) => { console.error(e); app.exit(1); });
