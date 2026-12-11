// 10/12: voz ao vivo com o Gemini Live (services/liveGemini.ts dá a chave, o modelo e a persona).
// Microfone a 16 kHz com cancelamento de eco → WebSocket do Gemini → alto-falante a 24 kHz. Ele
// pode falar por cima: o Gemini manda `interrupted` e a fila do alto-falante é descartada.
// Sem chave/modelo ou se cair na largada, o botão volta ao live antigo (window.nx.alternarLive).
const aoVivo = { ws: null, mic: null, ctxIn: null, ctxOut: null, proc: null, fila: [], fimDaFila: 0, ouvido: "", dito: "", ligado: false };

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
  Object.assign(aoVivo, { ws: null, mic: null, ctxIn: null, ctxOut: null, proc: null, ouvido: "", dito: "" });
}

async function ligarAoVivo() {
  const cfg = await window.nx.aoVivoConfig?.();
  if (!cfg) return false;
  let mic;
  try { mic = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 } }); }
  catch { return false; }
  marcarAoVivo(true);
  aoVivo.mic = mic;
  aoVivo.ctxIn = new AudioContext({ sampleRate: 16000 });
  aoVivo.ctxOut = new AudioContext({ sampleRate: 24000 });
  const ws = new WebSocket(`wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent?key=${encodeURIComponent(cfg.chave)}`);
  aoVivo.ws = ws;
  ws.onopen = () => ws.send(JSON.stringify({ setup: {
    model: `models/${cfg.modelo}`,
    generationConfig: { responseModalities: ["AUDIO"], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: cfg.voz } } } },
    systemInstruction: { parts: [{ text: cfg.sistema }] },
    tools: [{ googleSearch: {} }],
    inputAudioTranscription: {}, outputAudioTranscription: {},
  } }));
  ws.onmessage = async (ev) => {
    let j; try { j = JSON.parse(typeof ev.data === "string" ? ev.data : await ev.data.text()); } catch { return; }
    if (j.setupComplete) { comecarMicAoVivo(); addBubble("system", "Ao vivo com a Ely — pode falar, inclusive por cima. Clique no botão de novo para sair."); return; }
    if (j.goAway) { desligarAoVivo(); return; }
    const sc = j.serverContent; if (!sc) return;
    if (sc.inputTranscription?.text) aoVivo.ouvido += sc.inputTranscription.text;
    if (sc.outputTranscription?.text) aoVivo.dito += sc.outputTranscription.text;
    if (sc.interrupted) calarAoVivo();
    for (const p of sc.modelTurn?.parts ?? []) {
      if (aoVivo.ouvido.trim()) { addBubble("user", aoVivo.ouvido.trim()); aoVivo.ouvido = ""; }
      if (p.inlineData?.data) tocarPcm24(p.inlineData.data);
    }
    if (sc.turnComplete) {
      if (aoVivo.ouvido.trim()) { addBubble("user", aoVivo.ouvido.trim()); aoVivo.ouvido = ""; }
      if (aoVivo.dito.trim()) { addBubble("reply", aoVivo.dito.trim()); aoVivo.dito = ""; }
    }
  };
  ws.onclose = (ev) => {
    if (aoVivo.ligado && ev.code !== 1000) {
      if (/not found|404/i.test(ev.reason)) void window.nx.aoVivoEsquecerModelo?.();
      addBubble("error", `O ao vivo caiu${ev.reason ? `: ${ev.reason.slice(0, 120)}` : "."}`);
    }
    desligarAoVivo();
  };
  return true;
}

function comecarMicAoVivo() {
  const fonte = aoVivo.ctxIn.createMediaStreamSource(aoVivo.mic);
  // 1600 amostras = 100 ms a 16 kHz (ScriptProcessor pede potência de 2: 2048 ≈ 128 ms).
  const proc = aoVivo.ctxIn.createScriptProcessor(2048, 1, 1);
  proc.onaudioprocess = (e) => {
    if (aoVivo.ws?.readyState !== 1) return;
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
