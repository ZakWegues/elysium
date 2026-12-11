/**
 * Mede a velocidade de cada modelo da cadeia (10/12) pedindo ao ELYSIUM que está rodando
 * (RPC `cerebro.medir`): as chaves ficam dentro do app, este script nunca as vê.
 *
 * O token sai do `elysium-config.json` lendo SÓ o campo `serverToken`; ele nunca é impresso.
 *
 * USO
 *   node scripts/medirProvedores.mjs            → Groq, Gemini, Mistral
 *   node scripts/medirProvedores.mjs --openrouter → também todos os `:free` do OpenRouter
 *   node scripts/medirProvedores.mjs --status   → só o que respondeu hoje e o ranking guardado
 */

import fs from "node:fs";
import http from "node:http";
import path from "node:path";

const args = process.argv.slice(2);
const token = JSON.parse(fs.readFileSync(path.join(process.env.APPDATA ?? "", "elysium", "elysium-config.json"), "utf8")).serverToken;

function rpc(method, params = {}) {
  return new Promise((ok, falha) => {
    const corpo = JSON.stringify({ method, params });
    const req = http.request({ host: "127.0.0.1", port: 4200, path: "/api/rpc", method: "POST", timeout: 15 * 60_000, headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "Content-Length": Buffer.byteLength(corpo) } }, (res) => {
      let s = "";
      res.on("data", (d) => (s += d));
      res.on("end", () => { try { const j = JSON.parse(s); j.error ? falha(new Error(JSON.stringify(j.error))) : ok(j.result); } catch { falha(new Error(`HTTP ${res.statusCode}: ${s.slice(0, 200)}`)); } });
    });
    req.on("error", falha);
    req.end(corpo);
  });
}

if (args.includes("--aovivo")) {
  console.log(JSON.stringify(await rpc("aoVivo.testar"), null, 2));
} else if (args.includes("--modelos")) {
  console.log(JSON.stringify(await rpc("groq.modelos"), null, 2));
} else if (args.includes("--status")) {
  console.log(JSON.stringify(await rpc("cerebro.status"), null, 2));
} else {
  const { medidas } = await rpc("cerebro.medir", { openrouter: args.includes("--openrouter") });
  const ordem = [...medidas].sort((a, b) => (a.ms ?? 1e9) - (b.ms ?? 1e9));
  for (const m of ordem) console.log(`${m.ms === null ? "   —  " : `${String(m.ms).padStart(5)} ms`}  ${m.ferramentas ? "ferramentas ✓" : "ferramentas ✗"}  ${m.elo}${m.erro ? `  (${m.erro})` : ""}`);
}
