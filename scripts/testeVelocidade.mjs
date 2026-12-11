/**
 * Bancada de velocidade de ponta a ponta (10/12): manda pedidos reais ao ELYSIUM que está
 * rodando (WebSocket da porta 4200, o mesmo caminho do celular) e mede, para cada um, o tempo até
 * a 1ª palavra, o tempo total, por onde passou (Hermes, via rápida, agente…) e se caiu na reserva.
 *
 * NADA ABRE NO PC: os pedidos só leem (hora, clima, disco, programas abertos, o que toca) ou
 * conversam. Nenhum lembrete é criado e nenhum programa é aberto.
 *
 * O token sai do `elysium-config.json` lendo SÓ o campo `serverToken`; ele nunca é impresso.
 *
 * USO
 *   node scripts/testeVelocidade.mjs [--rotulo antes] [--so 5] [--porta 4200] [--pausa 3000]
 * Resultado: tabela no terminal + JSON em scripts/bench-resultados/velocidade-<rotulo>-<data>.json
 */

import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const WebSocket = require("ws");
const raiz = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");

const args = process.argv.slice(2);
const opcao = (nome, padrao) => { const i = args.indexOf(`--${nome}`); return i >= 0 && args[i + 1] ? args[i + 1] : padrao; };
const rotulo = opcao("rotulo", "medida");
const porta = Number(opcao("porta", "4200"));
const so = Number(opcao("so", "0"));
/** Intervalo entre pedidos (ms): gente de verdade não manda 20 mensagens em 90 s. */
const pausa = Number(opcao("pausa", "3000"));

/** Pedidos variados, todos sem efeito no PC. `tipo` define a meta de tempo. */
const PEDIDOS = [
  { tipo: "conversa", texto: "oi, tudo bem?" },
  { tipo: "conhecimento", texto: "quem foi Alan Turing?" },
  { tipo: "contexto", texto: "e o que ele fez na guerra?" },
  { tipo: "conhecimento", texto: "qual a diferença entre vírus e bactéria, em duas frases?" },
  { tipo: "acao", texto: "quanto espaço livre tem no disco C?" },
  { tipo: "acao", texto: "quais programas estão abertos agora?" },
  { tipo: "acao", texto: "que horas são em Tóquio?" },
  { tipo: "acao", texto: "como está o clima hoje?" },
  { tipo: "acao", texto: "o que está tocando?" },
  { tipo: "conversa", texto: "me dá uma dica rápida pra focar nos estudos" },
  { tipo: "pesquisa", texto: "qual foi o resultado do último jogo do Flamengo?" },
  { tipo: "conhecimento", texto: "quanto é 15% de 240?" },
  { tipo: "acao", texto: "como está o PC, CPU e memória?" },
  { tipo: "conversa", texto: "conta uma curiosidade sobre o espaço" },
  { tipo: "pesquisa", texto: "quais as principais notícias de tecnologia de hoje?" },
  { tipo: "conhecimento", texto: "como se diz 'boa noite' em japonês?" },
  { tipo: "contexto", texto: "e em coreano?" },
  { tipo: "acao", texto: "quantos lembretes eu tenho?" },
  { tipo: "conversa", texto: "valeu, Ely" },
  { tipo: "conhecimento", texto: "explica em uma frase o que é uma API" },
];
const META_PRIMEIRA = { conversa: 1500, conhecimento: 1500, contexto: 1500, acao: 3000, pesquisa: 8000 };

function lerToken() {
  const arq = path.join(process.env.APPDATA ?? "", "elysium", "elysium-config.json");
  const t = JSON.parse(fs.readFileSync(arq, "utf8")).serverToken;
  if (typeof t !== "string" || !t) throw new Error("serverToken ausente — o ELYSIUM já foi aberto uma vez?");
  return t;
}

function conectar(token) {
  return new Promise((ok, falha) => {
    const ws = new WebSocket(`ws://127.0.0.1:${porta}/api/stream`, { headers: { Authorization: `Bearer ${token}` } });
    ws.once("open", () => ok(ws));
    ws.once("error", falha);
  });
}

function pedir(ws, texto) {
  return new Promise((ok) => {
    const id = crypto.randomUUID();
    const t0 = Date.now();
    let primeira = 0;
    const prazo = setTimeout(() => { ws.off("message", ouvir); ok({ texto, erro: "sem resposta em 90 s", msTotal: 90_000 }); }, 90_000);
    function ouvir(bruto) {
      let m;
      try { m = JSON.parse(String(bruto)); } catch { return; }
      if (m.id && m.id !== id) return;
      if (m.type === "chunk" && !primeira && m.text) primeira = Date.now();
      if (m.type === "reply" || m.type === "error") {
        clearTimeout(prazo);
        ws.off("message", ouvir);
        const fim = Date.now();
        ok({
          texto,
          msPrimeira: (primeira || fim) - t0,
          msTotal: fim - t0,
          reserva: m.local === true,
          caminho: m.medida?.caminho ?? "?",
          modelo: m.medida?.modelo ?? "",
          motivo: m.medida?.motivoReserva ?? "",
          resposta: String(m.reply ?? m.error ?? "").slice(0, 160),
          erro: m.type === "error" ? m.error : undefined,
        });
      }
    }
    ws.on("message", ouvir);
    ws.send(JSON.stringify({ type: "command", text: texto, canal: "texto", id }));
  });
}

const mediana = (xs) => { const o = [...xs].sort((a, b) => a - b); return o.length ? o[Math.floor(o.length / 2)] : 0; };

async function main() {
  const ws = await conectar(lerToken());
  const lista = so > 0 ? PEDIDOS.slice(0, so) : PEDIDOS;
  const resultados = [];
  for (const p of lista) {
    const r = { tipo: p.tipo, ...(await pedir(ws, p.texto)) };
    r.dentroDaMeta = !r.erro && r.msPrimeira <= META_PRIMEIRA[p.tipo];
    resultados.push(r);
    console.log(`${r.dentroDaMeta ? "✓" : "✗"} ${String(r.msPrimeira).padStart(6)} ms 1ª · ${String(r.msTotal).padStart(6)} ms total · ${r.reserva ? "RESERVA " : ""}${r.caminho}${r.motivo ? ` (${r.motivo})` : ""} ${r.modelo} · ${p.texto}`);
    if (r.erro) console.log(`    erro: ${r.erro}`);
    await new Promise((ok) => setTimeout(ok, pausa));
  }
  ws.close();

  const reservas = resultados.filter((r) => r.reserva).length;
  const porTipo = {};
  for (const r of resultados) (porTipo[r.tipo] ??= []).push(r.msPrimeira);
  console.log("\nResumo");
  console.log(`  reserva: ${reservas}/${resultados.length}`);
  console.log(`  dentro da meta: ${resultados.filter((r) => r.dentroDaMeta).length}/${resultados.length}`);
  for (const [tipo, xs] of Object.entries(porTipo)) console.log(`  ${tipo.padEnd(13)} mediana da 1ª palavra: ${mediana(xs)} ms (meta ${META_PRIMEIRA[tipo]} ms)`);

  const pasta = path.join(raiz, "scripts", "bench-resultados");
  fs.mkdirSync(pasta, { recursive: true });
  const arq = path.join(pasta, `velocidade-${rotulo}-${new Date().toISOString().slice(0, 16).replace(/[:T]/g, "-")}.json`);
  fs.writeFileSync(arq, JSON.stringify({ rotulo, quando: new Date().toISOString(), reservas, resultados }, null, 2));
  console.log(`\nSalvo em ${path.relative(raiz, arq)}`);
}

main().catch((e) => { console.error("falhou:", e instanceof Error ? e.message : e); process.exit(1); });
