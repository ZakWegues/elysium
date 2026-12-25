/**
 * Quanto a Ely demora para começar a falar (25/12): tempo até o primeiro som de cada voz, em frase
 * curta, média e longa. NÃO TOCA NADA: pede ao ELYSIUM aberto (RPC `voz.medir`) que só sintetize.
 *
 * Vai pela porta de depuração, então não precisa do token. O app tem que estar aberto com ela:
 *   ELYSIUM.exe --remote-debugging-port=9333
 *
 * USO
 *   node scripts/medirVoz.mjs                → todas as vozes (gasta 3 falas da cota do Gemini)
 *   node scripts/medirVoz.mjs edge           → só as citadas (studio, gemini, edge)
 *   ELYSIUM_DEBUG_PORT=9222 node scripts/medirVoz.mjs
 */

const PORTA = Number(process.env.ELYSIUM_DEBUG_PORT || 9333);
const TODAS = ["studio", "gemini", "edge"];
const pedidas = process.argv.slice(2);
if (pedidas.some((v) => !TODAS.includes(v))) { console.error(`Vozes: ${TODAS.join(", ")}`); process.exit(1); }

const FRASES = {
  curta: "Pronto, abri o Spotify.",
  media: "Amanhã vai fazer 27 graus, com sol de manhã e chance de chuva no fim da tarde, então leve um casaco leve.",
  longa: "A Revolução Industrial começou na Inglaterra, no século dezoito, quando as máquinas a vapor passaram a fazer o trabalho que antes era manual. As fábricas cresceram, muita gente saiu do campo para a cidade, e a vida mudou de ritmo. Também vieram jornadas longas e bairros sem estrutura, o que levou aos primeiros sindicatos.",
};

const alvos = await fetch(`http://127.0.0.1:${PORTA}/json`).then((r) => r.json()).catch(() => null);
const alvo = alvos?.find((t) => t.type === "page" && /dashboard\.html/.test(t.url));
if (!alvo) { console.error(`Não achei o ELYSIUM na porta ${PORTA}. Abra o app com --remote-debugging-port=${PORTA} e deixe a janela aberta.`); process.exit(1); }

const ws = new WebSocket(alvo.webSocketDebuggerUrl);
await new Promise((ok, falha) => { ws.onopen = ok; ws.onerror = () => falha(new Error("a porta de depuração não atendeu")); });
let n = 0;
function rpc(metodo, params) {
  const id = ++n;
  return new Promise((ok, falha) => {
    ws.addEventListener("message", function ouvir(e) {
      const m = JSON.parse(e.data);
      if (m.id !== id) return;
      ws.removeEventListener("message", ouvir);
      const v = m.result?.result?.value;
      if (v?.result) ok(v.result); else falha(new Error(v?.error ?? m.result?.exceptionDetails?.text ?? "sem resposta"));
    });
    ws.send(JSON.stringify({ id, method: "Runtime.evaluate", params: { expression: `window.nx.rpc(${JSON.stringify(metodo)}, ${JSON.stringify(params)})`, awaitPromise: true, returnByValue: true } }));
  });
}

const s = (ms) => `${(ms / 1000).toFixed(2)} s`.padStart(8);
console.log("voz     frase   letras  1º som    tudo pronto  fala");
for (const voz of pedidas.length ? pedidas : TODAS) for (const [tamanho, frase] of Object.entries(FRASES)) {
  // Um número novo no fim: a mesma frase viria do cache e mediria zero.
  const r = await rpc("voz.medir", { voz, texto: `${frase} Medida ${Date.now() % 1000}.` }).catch((e) => ({ erro: e.message }));
  const linha = `${voz.padEnd(8)}${tamanho.padEnd(8)}`;
  if (r.erro) { console.log(`${linha}${r.erro}`); if (/unknown|método|exist/i.test(r.erro)) break; continue; }
  if (r.primeiroMs === null) { console.log(`${linha}não falou (${voz === "studio" ? "fechado, descansando ou não escolhido em Ajustes" : "sem cota ou sem rede"})`); break; }
  console.log(`${linha}${String(r.letras).padEnd(6)}${s(r.primeiroMs)}${s(r.totalMs).padStart(12)}${s(r.falaMs).padStart(10)}`);
}
ws.close();
