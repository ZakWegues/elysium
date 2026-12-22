// GERADO por scripts/copiar-do-celular.mjs a partir de elysium-m/src/lib. Não editar aqui.
var NxTreino = (() => {
  var __defProp = Object.defineProperty;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __export = (target, all) => {
    for (var name in all)
      __defProp(target, name, { get: all[name], enumerable: !0 });
  }, __copyProps = (to, from, except, desc) => {
    if (from && typeof from == "object" || typeof from == "function")
      for (let key of __getOwnPropNames(from))
        !__hasOwnProp.call(to, key) && key !== except && __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
    return to;
  };
  var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: !0 }), mod);

  // <stdin>
  var stdin_exports = {};
  __export(stdin_exports, {
    ESQUECIDO_MS: () => ESQUECIDO_MS,
    adicionarExercicio: () => adicionarExercicio,
    adicionarSerie: () => adicionarSerie,
    ajustarDescanso: () => ajustarDescanso,
    alternarFeita: () => alternarFeita,
    anteriorDe: () => anteriorDe,
    anteriorDoExercicio: () => anteriorDoExercicio,
    ativoDoHistorico: () => ativoDoHistorico,
    copiaComTreino: () => copiaComTreino,
    copiarAnterior: () => copiarAnterior,
    editarSerie: () => editarSerie,
    esquecido: () => esquecido,
    fichaComMudancas: () => fichaComMudancas,
    lerNumero: () => lerNumero,
    marcadas: () => marcadas,
    marcarTodas: () => marcarTodas,
    montarAtivo: () => montarAtivo,
    mostrarNumero: () => mostrarNumero,
    moverExercicio: () => moverExercicio,
    mudarDescansoDoExercicio: () => mudarDescansoDoExercicio,
    mudarNota: () => mudarNota,
    mudouAFicha: () => mudouAFicha,
    naoMarcadas: () => naoMarcadas,
    norm: () => norm,
    novoIdTreino: () => novoIdTreino,
    paraEnviar: () => paraEnviar,
    passar: () => passar,
    proximoTipo: () => proximoTipo,
    relogio: () => relogio,
    removerExercicio: () => removerExercicio,
    removerSerie: () => removerSerie,
    resumoLocal: () => resumoLocal,
    totais: () => totais,
    trocarExercicio: () => trocarExercicio,
    trocarTipo: () => trocarTipo
  });

  // ../elysium-m/src/lib/treinoAtivo.ts
  var ESQUECIDO_MS = 108e5, ORDEM_TIPO = ["normal", "aquecimento", "falha", "drop"], norm = (t) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim(), novoIdTreino = (agora = Date.now()) => `t-${agora.toString(36)}${Math.random().toString(36).slice(2, 8)}`;
  function relogio(ms) {
    let s = Math.max(0, Math.floor(ms / 1e3)), h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60);
    return `${h ? `${h}:${String(m).padStart(2, "0")}` : m}:${String(s % 60).padStart(2, "0")}`;
  }
  var descansoPadrao = (e) => e?.tipo === "composto" ? 120 : 90, ehComposto = (nome) => /supino|puxada|remada|leg ?press|agachamento|terra|stiff|desenvolvimento|barra fixa|paralela|afundo|hack|levantamento/i.test(nome);
  function montarAtivo(treino, copia, agora, id = novoIdTreino(agora)) {
    return {
      id,
      treinoId: treino.id,
      nome: treino.nome,
      inicio: agora,
      ultimaSerieEm: null,
      descansoAte: null,
      descansoTotal: 0,
      exercicios: treino.exercicios.map((e) => ({
        nome: e.nome,
        descansoS: copia?.exercicios[e.nome]?.descansoS ?? e.descanso ?? descansoPadrao(e),
        series: [
          ...Array.from({ length: Math.min(e.aquecimento, 5) }, () => serieVazia("aquecimento")),
          ...Array.from({ length: Math.max(1, Math.min(e.series, 10)) }, () => serieVazia("normal"))
        ]
      }))
    };
  }
  var serieVazia = (tipo) => ({ tipo, kg: null, reps: null, feita: !1 });
  function anteriorDoExercicio(copia, nome) {
    if (!copia) return [];
    let direto = copia.exercicios[nome]?.anterior;
    if (direto?.length) return direto;
    let n = norm(nome);
    for (let t of copia.historico) {
      let e = t.exercicios.find((x) => norm(x.nome) === n);
      if (e?.series.length) return e.series;
    }
    return [];
  }
  function anteriorDe(copia, nome, i) {
    return anteriorDoExercicio(copia, nome)[i] ?? null;
  }
  var mudarEx = (a, ex, f) => ({ ...a, exercicios: a.exercicios.map((e, k) => k === ex ? f(e) : e) }), mudarSerie = (a, ex, i, f) => mudarEx(a, ex, (e) => ({ ...e, series: e.series.map((s, k) => k === i ? f(s) : s) }));
  function editarSerie(a, ex, i, campo, valor) {
    return mudarSerie(a, ex, i, (s) => ({ ...s, [campo]: valor === null ? null : campo === "kg" ? Math.min(500, Math.max(0, valor)) : Math.min(100, Math.max(0, Math.round(valor))) }));
  }
  function copiarAnterior(a, ex, i, ant) {
    return ant ? mudarSerie(a, ex, i, (s) => ({ ...s, kg: ant.kg ?? s.kg, reps: ant.reps })) : a;
  }
  function alternarFeita(a, ex, i, ant, agora) {
    let s = a.exercicios[ex]?.series[i];
    if (!s) return a;
    if (s.feita) return mudarSerie(a, ex, i, (x) => ({ ...x, feita: !1 }));
    let reps = s.reps ?? ant?.reps ?? null;
    if (!reps) return null;
    let kg = s.kg ?? ant?.kg ?? null, marcado = mudarSerie(a, ex, i, (x) => ({ ...x, reps, kg, feita: !0 }));
    if (s.tipo === "drop") return { ...marcado, ultimaSerieEm: agora };
    let desc = s.tipo === "aquecimento" ? Math.min(60, a.exercicios[ex].descansoS) : a.exercicios[ex].descansoS;
    return { ...marcado, ultimaSerieEm: agora, descansoAte: agora + desc * 1e3, descansoTotal: desc };
  }
  function proximoTipo(t) {
    return ORDEM_TIPO[(ORDEM_TIPO.indexOf(t) + 1) % ORDEM_TIPO.length];
  }
  function trocarTipo(a, ex, i) {
    return mudarSerie(a, ex, i, (s) => ({ ...s, tipo: proximoTipo(s.tipo) }));
  }
  function adicionarSerie(a, ex) {
    return mudarEx(a, ex, (e) => {
      let ult = e.series.at(-1);
      return { ...e, series: [...e.series, { tipo: ult?.tipo === "aquecimento" ? "normal" : ult?.tipo ?? "normal", kg: ult?.kg ?? null, reps: ult?.reps ?? null, feita: !1 }].slice(0, 20) };
    });
  }
  function removerSerie(a, ex, i) {
    return mudarEx(a, ex, (e) => ({ ...e, series: e.series.filter((_, k) => k !== i) }));
  }
  function adicionarExercicio(a, nome, copia) {
    let n = nome.trim().slice(0, 80);
    if (!n) return a;
    let daFicha = copia?.treinos.flatMap((t) => t.exercicios).find((e) => norm(e.nome) === norm(n)), series = daFicha ? [...Array.from({ length: Math.min(daFicha.aquecimento, 5) }, () => serieVazia("aquecimento")), ...Array.from({ length: Math.max(1, daFicha.series) }, () => serieVazia("normal"))] : Array.from({ length: 3 }, () => serieVazia("normal")), descansoS = copia?.exercicios[daFicha?.nome ?? n]?.descansoS ?? daFicha?.descanso ?? (ehComposto(n) ? 120 : 90);
    return { ...a, exercicios: [...a.exercicios, { nome: daFicha?.nome ?? n, descansoS, series }].slice(0, 30) };
  }
  function removerExercicio(a, ex) {
    return { ...a, exercicios: a.exercicios.filter((_, k) => k !== ex) };
  }
  function trocarExercicio(a, ex, nome, copia) {
    let n = nome.trim().slice(0, 80);
    if (!n) return a;
    let daFicha = copia?.treinos.flatMap((t) => t.exercicios).find((e) => norm(e.nome) === norm(n));
    return mudarEx(a, ex, (e) => ({ ...e, nome: daFicha?.nome ?? n, descansoS: copia?.exercicios[daFicha?.nome ?? n]?.descansoS ?? e.descansoS, series: e.series.map((s) => s.feita ? s : { ...s, kg: null, reps: null }) }));
  }
  function moverExercicio(a, ex, dir) {
    let j = ex + dir;
    if (j < 0 || j >= a.exercicios.length) return a;
    let xs = [...a.exercicios];
    return [xs[ex], xs[j]] = [xs[j], xs[ex]], { ...a, exercicios: xs };
  }
  function mudarNota(a, ex, nota) {
    return mudarEx(a, ex, (e) => {
      let n = { ...e };
      return nota.trim() ? n.nota = nota.trim().slice(0, 200) : delete n.nota, n;
    });
  }
  function mudarDescansoDoExercicio(a, ex, s) {
    return mudarEx(a, ex, (e) => ({ ...e, descansoS: Math.max(15, Math.min(600, Math.round(s))) }));
  }
  function ajustarDescanso(a, delta, agora) {
    if (delta === "pular" || !a.descansoAte) return { ...a, descansoAte: null, descansoTotal: 0 };
    let ate = Math.max(agora, a.descansoAte + delta * 1e3);
    return ate <= agora ? { ...a, descansoAte: null, descansoTotal: 0 } : { ...a, descansoAte: ate, descansoTotal: Math.max(a.descansoTotal + delta, 1) };
  }
  function totais(a) {
    let series = 0, volume = 0;
    for (let e of a.exercicios) for (let s of e.series)
      !s.feita || s.tipo === "aquecimento" || (series++, volume += (s.reps ?? 0) * (s.kg ?? 0));
    return { series, volume: Math.round(volume) };
  }
  var naoMarcadas = (a) => a.exercicios.reduce((n, e) => n + e.series.filter((s) => !s.feita).length, 0), marcadas = (a) => a.exercicios.reduce((n, e) => n + e.series.filter((s) => s.feita).length, 0);
  function marcarTodas(a, copia) {
    return {
      ...a,
      exercicios: a.exercicios.map((e) => ({
        ...e,
        series: e.series.map((s, i) => {
          if (s.feita) return s;
          let ant = anteriorDe(copia, e.nome, i), reps = s.reps ?? ant?.reps ?? null;
          return reps ? { ...s, reps, kg: s.kg ?? ant?.kg ?? null, feita: !0 } : s;
        })
      }))
    };
  }
  function paraEnviar(a, inicio, fim) {
    return {
      id: a.id,
      ...a.treinoId ? { treinoId: a.treinoId } : {},
      nome: a.nome,
      inicio,
      fim: Math.min(Math.max(fim, inicio), inicio + 12 * 36e5),
      exercicios: a.exercicios.map((e) => ({
        nome: e.nome,
        ...e.nota ? { nota: e.nota } : {},
        series: e.series.filter((s) => s.feita && s.reps).map((s) => ({ tipo: s.tipo, reps: s.reps, ...s.kg !== null ? { kg: s.kg } : {} }))
      })).filter((e) => e.series.length)
    };
  }
  function ativoDoHistorico(t, copia) {
    return {
      id: t.id,
      ...t.treinoId ? { treinoId: t.treinoId } : {},
      nome: t.nome,
      inicio: t.inicio,
      ultimaSerieEm: t.fim,
      descansoAte: null,
      descansoTotal: 0,
      exercicios: t.exercicios.map((e) => ({
        nome: e.nome,
        ...e.nota ? { nota: e.nota } : {},
        descansoS: copia?.exercicios[e.nome]?.descansoS ?? 90,
        series: e.series.map((s) => ({ tipo: s.tipo ?? "normal", kg: s.kg ?? null, reps: s.reps, feita: !0 }))
      }))
    };
  }
  function esquecido(a, agora) {
    let ref = a.ultimaSerieEm ?? a.inicio;
    if (!(agora - ref < 108e5))
      return { fim: a.ultimaSerieEm };
  }
  function resumoLocal(a, copia) {
    let melhores = [], recordes = [];
    for (let e of a.exercicios) {
      let validas = e.series.filter((s) => s.feita && s.reps && s.tipo !== "aquecimento");
      if (!validas.length) continue;
      let m = validas.reduce((x, s) => (s.kg ?? -1) > (x.kg ?? -1) || (s.kg ?? -1) === (x.kg ?? -1) && s.reps > x.reps ? s : x);
      melhores.push({ exercicio: e.nome, kg: m.kg, reps: m.reps });
      let antes = copia?.exercicios[e.nome]?.recorde;
      m.kg !== null && antes !== null && antes !== void 0 && m.kg > antes && recordes.push({ exercicio: e.nome, kg: m.kg });
    }
    return { melhores, recordes };
  }
  function mudouAFicha(a, treino) {
    if (!treino) return !1;
    let assin = (xs) => xs.map((x) => `${norm(x.nome)}:${x.n}`).join("|");
    return assin(a.exercicios.map((e) => ({ nome: e.nome, n: e.series.filter((s) => s.tipo !== "aquecimento").length }))) !== assin(treino.exercicios.map((e) => ({ nome: e.nome, n: e.series })));
  }
  function fichaComMudancas(treinos, a) {
    return treinos.map((t) => t.id !== a.treinoId ? t : {
      ...t,
      exercicios: a.exercicios.map((e) => {
        let ja = t.exercicios.find((x) => norm(x.nome) === norm(e.nome)), series = Math.max(1, e.series.filter((s) => s.tipo !== "aquecimento").length), aquecimento = e.series.filter((s) => s.tipo === "aquecimento").length;
        return ja ? { ...ja, series, aquecimento, descanso: e.descansoS } : { nome: e.nome, tipo: ehComposto(e.nome) ? "composto" : "isolador", aquecimento, series, reps: ehComposto(e.nome) ? "8–10" : "10–12", descanso: e.descansoS };
      })
    });
  }
  function copiaComTreino(c, t) {
    if ("apagar" in t) return { ...c, historico: c.historico.filter((h) => h.id !== t.apagar) };
    let { series, volume } = totais({ exercicios: t.exercicios.map((e) => ({ nome: e.nome, descansoS: 0, series: e.series.map((s) => ({ tipo: s.tipo ?? "normal", kg: s.kg ?? null, reps: s.reps, feita: !0 })) })) }), exercicios = { ...c.exercicios };
    for (let e of t.exercicios) {
      let ja = exercicios[e.nome];
      if (!ja || c.historico.some((h) => h.id !== t.id && h.inicio > t.inicio && h.exercicios.some((x) => norm(x.nome) === norm(e.nome)))) continue;
      let kgs = e.series.filter((s) => s.tipo !== "aquecimento" && s.kg !== void 0).map((s) => s.kg);
      exercicios[e.nome] = { ...ja, anterior: e.series, recorde: kgs.length ? Math.max(ja.recorde ?? 0, ...kgs) : ja.recorde };
    }
    let historico = [{ ...t, series, volume }, ...c.historico.filter((h) => h.id !== t.id)].sort((x, y) => y.inicio - x.inicio).slice(0, 60);
    return { ...c, exercicios, historico };
  }

  // ../elysium-m/src/lib/numeros.ts
  function lerNumero(t) {
    let n = Number(t.trim().replace(",", "."));
    return t.trim() && Number.isFinite(n) ? n : null;
  }
  function mostrarNumero(n) {
    return String(Math.round(n * 100) / 100).replace(".", ",");
  }
  function passar(atual, passo, min = 0, max = 9999) {
    let n = lerNumero(atual) ?? 0;
    return mostrarNumero(Math.min(max, Math.max(min, Math.round((n + passo) * 100) / 100)));
  }
  return __toCommonJS(stdin_exports);
})();
