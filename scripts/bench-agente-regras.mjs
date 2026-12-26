/**
 * As regras da bancada do agente, sem modelo e sem PC: ler o que o caso espera, dar a nota e
 * conferir os casos com a lista real de ferramentas. O teste usa as mesmas (tests/benchAgente.test.ts).
 */
const sem = (t) => String(t ?? "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

/** "?a|b(x=um|dois, y)" → { opcional, nomes: [a, b], args: { x: ["um","dois"], y: [] } } */
export function lerEsperado(item) {
  const m = /^(\?)?([a-z_|]+)(?:\((.+)\))?$/.exec(item);
  if (!m) throw new Error(`não entendi "${item}"`);
  const args = Object.fromEntries((m[3] ?? "").split(/,\s*(?=[a-z_]+\s*(?:=|,|$))/).filter(Boolean).map((x) => { const i = x.indexOf("="); return i < 0 ? [x.trim(), []] : [x.slice(0, i).trim(), x.slice(i + 1).split("|")]; }));
  return { opcional: !!m[1], nomes: m[2].split("|"), args };
}

const veio = (valor) => valor !== undefined && valor !== null && valor !== "";
function bate(esperado, chamada) {
  return esperado.nomes.includes(chamada.name) && Object.entries(esperado.args).every(([k, trechos]) => {
    const v = chamada.args?.[k];
    return veio(v) && (!trechos.length || trechos.some((t) => sem(typeof v === "string" ? v : JSON.stringify(v)).includes(sem(t))));
  });
}
const comoTexto = (e) => `${e.nomes.join("|")}${Object.keys(e.args).length ? `(${Object.entries(e.args).map(([k, v]) => (v.length ? `${k}=${v.join("|")}` : k)).join(", ")})` : ""}`;

/** Os erros de uma resposta ([] = acertou). `leitura` = as ferramentas que só olham, as da produção. */
export function avaliar(caso, { chamadas, texto }, leitura) {
  const acoes = chamadas.filter((c) => !leitura.has(c.name)), leituras = chamadas.filter((c) => leitura.has(c.name));
  const erros = [];
  if (caso.esperado === "CHAT") {
    // Como na produção (agente.ts, bloco 130): texto sem nenhuma ferramenta É conversa — a
    // resposta de verdade vem da composeChatReply, com a persona e o canal. Só falha se agiu.
    const conversa = /^\W*chat\b/i.test(texto) || /^\s*\{[^}]*"chat"/i.test(texto) || (!chamadas.length && texto.length > 0);
    if (!conversa) erros.push(`esperava CHAT, veio ${acoes.length ? acoes.map((a) => a.name).join("+") : JSON.stringify(texto.slice(0, 50))}`);
    if (acoes.length) erros.push("agiu numa conversa");
    return erros;
  }
  const sobra = [...acoes];
  // Com `a|b` de tipos diferentes, a que só olha não aparece em `sobra`: procura nas duas listas.
  for (const e of caso.esperado.map(lerEsperado)) {
    const i = sobra.findIndex((c) => bate(e, c));
    if (i >= 0) sobra.splice(i, 1);
    else if (!e.opcional) erros.push(`faltou ${comoTexto(e)}`);
  }
  for (const a of sobra) erros.push(`sobrou ${a.name}(${JSON.stringify(a.args ?? {}).slice(0, 60)})`);
  for (const l of (caso.leituras ?? []).map(lerEsperado)) if (!leituras.some((c) => bate(l, c))) erros.push(`não olhou ${comoTexto(l)}`);
  if (!acoes.length && caso.esperado.length === 0 && !texto && !leituras.length) erros.push("não respondeu nada");
  return erros;
}

/** O que está errado nos casos contra a lista real: ferramenta, parâmetro ou opção que não existe. */
export function conferirCasos(casos, definicoes, leitura) {
  const porNome = new Map(definicoes.map((d) => [d.name, d]));
  const erros = [];
  const conferir = (caso, item, soOlha) => {
    let e;
    try { e = lerEsperado(item); } catch (x) { erros.push(`${caso.texto}: ${x.message}`); return; }
    for (const nome of e.nomes) {
      const d = porNome.get(nome);
      if (!d) { erros.push(`${caso.texto}: não existe a ferramenta ${nome}`); continue; }
      if (leitura.has(nome) !== soOlha) erros.push(`${caso.texto}: ${nome} ${soOlha ? "age, vai em esperado" : "só olha, vai em leituras"}`);
      for (const [k, trechos] of Object.entries(e.args)) {
        const p = d.parameters.properties?.[k];
        if (!p) { erros.push(`${caso.texto}: ${nome} não tem o parâmetro ${k}`); continue; }
        if (p.enum) for (const t of trechos) if (!p.enum.includes(t)) erros.push(`${caso.texto}: ${nome}.${k} não aceita "${t}"`);
        if ((p.type === "integer" || p.type === "number") && trechos.some((t) => !Number.isFinite(Number(t)))) erros.push(`${caso.texto}: ${nome}.${k} é número`);
        if (p.type === "boolean" && trechos.some((t) => t !== "true" && t !== "false")) erros.push(`${caso.texto}: ${nome}.${k} é sim ou não`);
      }
    }
  };
  const vistos = new Set();
  for (const c of casos) {
    const chave = `${sem(c.texto)}|${c.anterior ?? ""}|${JSON.stringify(c.cenario ?? {})}`;
    if (vistos.has(chave)) erros.push(`${c.texto}: repetido`);
    vistos.add(chave);
    if (c.esperado !== "CHAT" && !Array.isArray(c.esperado)) { erros.push(`${c.texto}: sem o esperado`); continue; }
    if (c.esperado !== "CHAT") for (const i of c.esperado) conferir(c, i, false);
    for (const i of c.leituras ?? []) conferir(c, i, true);
    for (const n of Object.keys(c.cenario ?? {})) if (!porNome.has(n)) erros.push(`${c.texto}: cenário de ferramenta que não existe (${n})`);
  }
  return erros;
}

/** As frases de exemplo ('…') que aparecem em mais de uma descrição: o modelo não tem como escolher. */
export function exemplosRepetidos(definicoes) {
  const donos = new Map();
  for (const d of definicoes) for (const m of d.description.matchAll(/'([^']{4,})'/g)) {
    const f = sem(m[1]).replace(/[^a-z0-9 ]/g, "").trim();
    donos.set(f, new Set([...(donos.get(f) ?? []), d.name]));
  }
  return [...donos].filter(([, n]) => n.size > 1).map(([f, n]) => `${f}: ${[...n].join(", ")}`);
}
