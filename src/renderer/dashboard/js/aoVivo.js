// 10/12: voz ao vivo com o Gemini Live (services/liveGemini.ts dá a chave, o modelo e a persona).
// Microfone a 16 kHz com cancelamento de eco → WebSocket do Gemini → alto-falante a 24 kHz. Ele
// pode falar por cima: o Gemini manda `interrupted` e a fila do alto-falante é descartada.
// Sem chave/modelo ou se cair na largada, o botão volta ao live antigo (window.nx.alternarLive).
const aoVivo = { ws: null, mic: null, ctxIn: null, ctxOut: null, proc: null, fila: [], fimDaFila: 0, ouvido: "", dito: "", ultimoOuvido: "", esperandoSim: false, pronto: false, ligado: false, retomar: "", avisos: [], ouviuEm: 0,
  // O Lume usa esta mesma sessão na cápsula dele (lume.js): muda só quem fala e o que aparece.
  bemVindo: "Ao vivo com a Ely — pode falar, inclusive por cima. Clique no botão de novo para sair.", aoMudar: null, aoNivel: null };

function b64DeInt16(f32) {
  const i16 = new Int16Array(f32.length);
  for (let i = 0; i < f32.length; i++) i16[i] = Math.max(-1, Math.min(1, f32[i])) * 0x7fff;
  let bin = ""; const u8 = new Uint8Array(i16.buffer);
  for (let i = 0; i < u8.length; i++) bin += String.fromCharCode(u8[i]);
  return btoa(bin);
}

function tocarPcm24(b64) {
  const bin = atob(b64), n = bin.length >> 1, f32 = new Float32Array(n);
  for (let i = 0; i < n; i++) { const v = bin.charCodeAt(2 * i) | (bin.charCodeAt(2 * i + 1) << 8); f32[i] = (v >= 0x8000 ? v - 0x10000 : v) / 0x8000; }
  const ctx = aoVivo.ctxOut, buf = ctx.createBuffer(1, n, 24000);
  buf.copyToChannel(f32, 0);
  const src = ctx.createBufferSource();
  src.buffer = buf; src.connect(ctx.destination);
  const quando = Math.max(ctx.currentTime + 0.02, aoVivo.fimDaFila);
  src.start(quando);
  aoVivo.fimDaFila = quando + buf.duration;
  aoVivo.fila.push(src);
  src.onended = () => { aoVivo.fila = aoVivo.fila.filter((s) => s !== src); };
}

function calarAoVivo() {
  for (const s of aoVivo.fila) { try { s.stop(); } catch { /* já parou */ } }
  aoVivo.fila = []; aoVivo.fimDaFila = 0;
}

function marcarAoVivo(ligado) {
  aoVivo.ligado = ligado;
  const b = document.getElementById("live-btn");
  b?.classList.toggle("active", ligado);
  b?.setAttribute("aria-pressed", String(ligado));
  aoVivo.aoMudar?.(ligado);
  if (b) b.title = ligado ? "Sair do ao vivo" : "Modo live: conversa contínua (diga “tchau” para sair)";
}

function desligarAoVivo() {
  if (!aoVivo.ligado) return;
  marcarAoVivo(false);
  try { aoVivo.ws?.close(1000); } catch { /* */ }
  aoVivo.proc?.disconnect();
  aoVivo.mic?.getTracks().forEach((t) => t.stop());
  calarAoVivo();
  void aoVivo.ctxIn?.close(); void aoVivo.ctxOut?.close();
  Object.assign(aoVivo, { ws: null, mic: null, ctxIn: null, ctxOut: null, proc: null, ouvido: "", dito: "", ultimoOuvido: "", esperandoSim: false, retomar: "", avisos: [] });
}

/** O que ele falou neste turno; ainda não veio nada novo, vale o turno anterior. */
const ouvidoAgora = () => aoVivo.ouvido.trim() || aoVivo.ultimoOuvido;

function mostrarOuvido() {
  const t = aoVivo.ouvido.trim();
  if (!t) return;
  addBubble("user", t);
  aoVivo.ultimoOuvido = t; aoVivo.ouvido = "";
  void contarOSim(aoVivo.ws);
}

/**
 * 21/12: a Ely mexe no PC durante o ao vivo. As ferramentas rodam no processo principal, com as
 * mesmas confirmações do chat; daqui só sai o pedido e volta o resultado.
 */
async function usarFerramentas(ws, chamadas) {
  const ouvido = ouvidoAgora();
  // Ele acabou de dizer "sim" e o modelo pediu a mesma coisa de novo: vale a resposta dele, uma vez só.
  const t = aoVivo.ouvido.trim();
  if (t && aoVivo.esperandoSim) {
    addBubble("user", t);
    aoVivo.ultimoOuvido = t; aoVivo.ouvido = "";
    const r = await conferirSim();
    if (r && aoVivo.ws === ws && ws.readyState === 1) { ws.send(JSON.stringify({ toolResponse: { functionResponses: chamadas.map((c) => ({ id: c.id, name: c.name, response: { result: r } })) } })); return; }
  }
  mostrarOuvido();
  const functionResponses = await Promise.all(chamadas.map(async (c) => {
    const linha = addBubble("system", `${String(c.name).replace(/_/g, " ")}…`);
    const r = await window.nx.aoVivoFerramenta(c.name, c.args ?? {}, ouvido).catch(() => null);
    linha?.remove?.();
    if (r?.pergunta) aoVivo.esperandoSim = true;
    return { id: c.id, name: c.name, response: { result: r?.resultado ?? "Não consegui." } };
  }));
  if (aoVivo.ws === ws && ws.readyState === 1) ws.send(JSON.stringify({ toolResponse: { functionResponses } }));
}

/** "Sim" falado depois de uma pergunta: quem executa é a fala dele, nunca o modelo. */
async function conferirSim() {
  if (!aoVivo.esperandoSim) return null;
  aoVivo.esperandoSim = false;
  const r = await window.nx.aoVivoResposta(aoVivo.ultimoOuvido).catch(() => null);
  if (r) addBubble("system", r);
  return r;
}
async function contarOSim(ws) {
  const r = await conferirSim();
  if (r && aoVivo.ws === ws && ws.readyState === 1) ws.send(JSON.stringify({ clientContent: { turns: [{ role: "user", parts: [{ text: `[resultado no PC: ${r}] Conte em uma frase curta.` }] }], turnComplete: true } }));
}

async function ligarAoVivo(tentativa = 1) {
  const cfg = await window.nx.aoVivoConfig?.();
  if (!cfg) return false;
  let mic;
  try { mic = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 } }); }
  catch { return false; }
  marcarAoVivo(true);
  aoVivo.mic = mic;
  aoVivo.ctxIn = new AudioContext({ sampleRate: 16000 });
  aoVivo.ctxOut = new AudioContext({ sampleRate: 24000 });
  abrirSessaoAoVivo(cfg, tentativa);
  return true;
}

function abrirSessaoAoVivo(cfg, tentativa) {
  const ws = new WebSocket(`wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent?key=${encodeURIComponent(cfg.chave)}`);
  aoVivo.ws = ws;
  aoVivo.pronto = false;
  ws.onopen = () => ws.send(JSON.stringify({ setup: {
    model: `models/${cfg.modelo}`,
    generationConfig: { responseModalities: ["AUDIO"], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: cfg.voz } } } },
    systemInstruction: { parts: [{ text: cfg.sistema }] },
    tools: [{ functionDeclarations: cfg.ferramentas }],
    inputAudioTranscription: {}, outputAudioTranscription: {},
    // A conexão dura ~10 min: com o `handle`, a próxima continua a mesma conversa.
    sessionResumption: aoVivo.retomar ? { handle: aoVivo.retomar } : {}, contextWindowCompression: { slidingWindow: {} },
  } }));
  ws.onmessage = async (ev) => {
    let j; try { j = JSON.parse(typeof ev.data === "string" ? ev.data : await ev.data.text()); } catch { return; }
    if (aoVivo.ws !== ws) return;
    if (j.setupComplete) { aoVivo.pronto = true; if (!aoVivo.proc) { comecarMicAoVivo(); addBubble("system", aoVivo.bemVindo); } contarAvisos(); return; }
    if (j.sessionResumptionUpdate?.newHandle) aoVivo.retomar = j.sessionResumptionUpdate.newHandle;
    if (j.goAway) { if (aoVivo.retomar) { abrirSessaoAoVivo(cfg, tentativa); ws.close(1000); } else desligarAoVivo(); return; }
    if (j.toolCall?.functionCalls?.length) { void usarFerramentas(ws, j.toolCall.functionCalls); return; }
    const sc = j.serverContent; if (!sc) return;
    if (sc.inputTranscription?.text) { aoVivo.ouvido += sc.inputTranscription.text; aoVivo.ouviuEm = Date.now(); }
    if (sc.outputTranscription?.text) aoVivo.dito += sc.outputTranscription.text;
    if (sc.interrupted) calarAoVivo();
    for (const p of sc.modelTurn?.parts ?? []) {
      mostrarOuvido();
      if (p.inlineData?.data) tocarPcm24(p.inlineData.data);
    }
    if (sc.turnComplete) {
      mostrarOuvido();
      if (aoVivo.dito.trim()) { addBubble("reply", aoVivo.dito.trim()); aoVivo.dito = ""; }
      contarAvisos();
    }
  };
  ws.onclose = async (ev) => {
    if (aoVivo.ws !== ws) return;
    if (aoVivo.ligado && ev.code !== 1000) {
      // Caiu no meio: uma conexão nova continua de onde estava.
      if (aoVivo.pronto && aoVivo.retomar && tentativa < 4) { abrirSessaoAoVivo(cfg, tentativa + 1); return; }
      // Caiu antes de começar (sem cota, nome antigo): tenta o próximo modelo, sem incomodar.
      if (!aoVivo.pronto) {
        await window.nx.aoVivoEsquecerModelo?.(cfg.modelo);
        desligarAoVivo();
        if (tentativa < 3 && await ligarAoVivo(tentativa + 1)) return;
        addBubble("error", "O ao vivo do Gemini não abriu agora. Vai o modo live comum.");
        window.nx.alternarLive?.();
        return;
      }
      addBubble("error", `O ao vivo caiu${ev.reason ? `: ${ev.reason.slice(0, 120)}` : "."}`);
    }
    desligarAoVivo();
  };
}

/** Um recado de fora da conversa (o que o Lume fez, ou o que ele escreveu): vai quando ninguém está falando. */
function avisarAoVivo(texto) { aoVivo.avisos.push(texto); contarAvisos(); }
let relogioDosAvisos = 0;
function contarAvisos() {
  clearTimeout(relogioDosAvisos);
  if (!aoVivo.avisos.length || !aoVivo.ligado) return;
  if (!aoVivo.pronto || aoVivo.ws?.readyState !== 1 || aoVivo.fila.length || (aoVivo.ouvido.trim() && Date.now() - aoVivo.ouviuEm < 2_500)) { relogioDosAvisos = setTimeout(contarAvisos, 250); return; }
  // Juntou várias explicações enquanto ela falava: só a mais nova interessa.
  const l = aoVivo.avisos.splice(0), narra = (t) => t.startsWith("[explicação"), texto = l.filter((t, i) => !narra(t) || !l.slice(i + 1).some(narra)).join("\n");
  aoVivo.ws.send(JSON.stringify({ clientContent: { turns: [{ role: "user", parts: [{ text: texto }] }], turnComplete: true } }));
}

function comecarMicAoVivo() {
  const fonte = aoVivo.ctxIn.createMediaStreamSource(aoVivo.mic);
  // 1600 amostras = 100 ms a 16 kHz (ScriptProcessor pede potência de 2: 2048 ≈ 128 ms).
  const proc = aoVivo.ctxIn.createScriptProcessor(2048, 1, 1);
  proc.onaudioprocess = (e) => {
    aoVivo.aoNivel?.(e.inputBuffer.getChannelData(0));
    if (aoVivo.ws?.readyState !== 1 || !aoVivo.pronto) return;
    aoVivo.ws.send(JSON.stringify({ realtimeInput: { audio: { data: b64DeInt16(e.inputBuffer.getChannelData(0)), mimeType: "audio/pcm;rate=16000" } } }));
  };
  fonte.connect(proc); proc.connect(aoVivo.ctxIn.destination);
  aoVivo.proc = proc;
}

// O botão de live: ao vivo do Gemini primeiro; sem ele, o live de turnos de sempre.
document.getElementById("live-btn")?.addEventListener("click", async (e) => {
  e.stopImmediatePropagation();
  if (aoVivo.ligado) { desligarAoVivo(); return; }
  if (document.getElementById("live-btn")?.classList.contains("active")) { window.nx.alternarLive?.(); return; }
  if (!(await ligarAoVivo())) window.nx.alternarLive?.();
}, { capture: true });
