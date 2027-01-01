// dashboard/js/lume-vivo.js — o Lume ao vivo (24/12): ele conversa e o Lume vai fazendo. Usa a mesma
// sessão do ao vivo da Ely (aoVivo.js), com a voz e as ferramentas do Lume. Carregado SÓ pelo lume.html;
// a janela do Lume liga e desliga por aqui, e por isso a conversa não cai quando ela sai da frente.
(() => {
  if (!window.ely?.vivo || !window.capsula) return;
  const { vivo } = window.ely;
  window.nx = { aoVivoConfig: vivo.config, aoVivoEsquecerModelo: vivo.esquecer, aoVivoFerramenta: vivo.ferramenta, aoVivoResposta: vivo.resposta, alternarLive: () => vivo.estado(false, true) };
  let caiu = false;
  window.addBubble = (quem, texto) => {
    if (quem === "user") { window.capsula.ouviu(texto); vivo.fala(true, texto); }
    else if (quem === "reply") { window.capsula.disse(texto); vivo.fala(false, texto); }
    else if (quem === "error") caiu = true;
  };
  aoVivo.aoMudar = (ligado) => { if (!ligado) porOlho(false); vivo.estado(ligado, !ligado && caiu); };
  // O olho (01/01): a tela dele vai para a conversa, um quadro por mudança. Nunca liga sozinho.
  let olho = false, vez = 0;
  function porOlho(sim) {
    if (sim === olho) return;
    olho = sim; vivo.olho(sim);
    if (sim) void olhar(++vez); else if (aoVivo.ligado) avisarAoVivo("[ele fechou o olho: você não vê mais a tela] Diga só que parou de olhar.");
  }
  async function olhar(minha) {
    let primeira = true;
    while (olho && minha === vez) {
      const q = await vivo.olhar().catch(() => ({}));
      if (!olho || minha !== vez) return;
      if (q?.jpg && aoVivo.pronto && aoVivo.ws?.readyState === 1) {
        aoVivo.ws.send(JSON.stringify({ realtimeInput: { video: { data: q.jpg, mimeType: "image/jpeg" } } }));
        if (primeira) { primeira = false; avisarAoVivo("[ele abriu o olho: daqui em diante você vê a tela dele ao vivo] Diga em poucas palavras que está vendo."); }
      } else if (q) await new Promise((ok) => setTimeout(ok, 1000));
    }
  }
  window.ely.ao("lume:olho-ligar", (sim) => { if (aoVivo.ligado) porOlho(sim === true); });
  aoVivo.aoNivel = (som) => { let s = 0; for (const v of som) s += v * v; window.capsula.nivel(Math.sqrt(s / som.length)); };
  window.ely.ao("lume:aovivo-ligar", async (sim) => {
    if (!sim) { desligarAoVivo(); return; }
    if (aoVivo.ligado) return;
    caiu = false;
    if (!(await ligarAoVivo())) vivo.estado(false, true);
  });
  window.ely.ao("lume:aovivo-aviso", (texto, dele) => { if (dele) window.addBubble("user", texto); avisarAoVivo(String(texto)); });
})();
