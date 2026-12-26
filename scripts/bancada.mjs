/**
 * Roda a bancada de 60 conversas da Ely (23/12) no ELYSIUM que está aberto (RPC `cerebro.bancada`):
 * nota de jeito (0 a 10), quantas terminam em pergunta e o tempo do meio. As chaves ficam no app.
 *
 * O token sai do `elysium-config.json` lendo SÓ o campo `serverToken`; ele nunca é impresso.
 *
 * USO
 *   node scripts/bancada.mjs            → a nota e o que tirou pontos
 *   node scripts/bancada.mjs --tudo     → também as respostas
 */

import fs from "node:fs";
import http from "node:http";
import path from "node:path";

const token = JSON.parse(fs.readFileSync(path.join(process.env.APPDATA ?? "", "elysium", "elysium-config.json"), "utf8")).serverToken;

function rpc(method, params = {}) {
  return new Promise((ok, falha) => {
    const corpo = JSON.stringify({ method, params });
    const req = http.request({ host: "127.0.0.1", port: 4200, path: "/api/rpc", method: "POST", timeout: 45 * 60_000, headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "Content-Length": Buffer.byteLength(corpo) } }, (res) => {
      let s = "";
      res.on("data", (d) => (s += d));
      res.on("end", () => { try { const j = JSON.parse(s); j.error ? falha(new Error(JSON.stringify(j.error))) : ok(j.result); } catch { falha(new Error(`HTTP ${res.statusCode}: ${s.slice(0, 200)}`)); } });
    });
    req.on("error", falha);
    req.end(corpo);
  });
}

const r = await rpc("cerebro.bancada");
for (const i of r.itens) {
  console.log(`${String(i.nota).padStart(2)}  ${i.ms === null ? "  falhou" : `${String(i.ms).padStart(5)} ms`}  ${i.fala}${i.motivos.length ? `  [${i.motivos.join("; ")}]` : ""}`);
  if (process.argv.includes("--tudo")) console.log(`      ${i.elo}: ${i.resposta.replace(/\s+/g, " ")}`);
}
for (const t of r.porTipo ?? []) console.log(`${t.tipo.padEnd(9)} ${t.nota}/10 · ${t.palavras} palavras · ${t.perguntas} em pergunta`);
console.log(`\nJeito ${r.nota}/10 · ${r.perguntas} de ${r.itens.length} terminam em pergunta · ${r.palavras ?? "?"} palavras em média · ${r.falhas} falharam · tempo do meio ${r.msMediana ?? "?"} ms`);
