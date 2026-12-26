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
    DESCANSOS: () => DESCANSOS,
    ESQUECIDO_MS: () => ESQUECIDO_MS,
    FAIXAS_DE_REPS: () => FAIXAS_DE_REPS,
    PARTES: () => PARTES,
    PLACAS: () => PLACAS,
    PREFERENCIAS_PADRAO: () => PREFERENCIAS_PADRAO,
    SEMANA_LEVE_MS: () => SEMANA_LEVE_MS,
    VISUAL_DA_ANILHA: () => VISUAL_DA_ANILHA,
    acharNaBiblioteca: () => acharNaBiblioteca,
    adicionarExercicio: () => adicionarExercicio,
    adicionarSerie: () => adicionarSerie,
    ajustarDescanso: () => ajustarDescanso,
    ajustarSerie: () => ajustarSerie,
    alternarFeita: () => alternarFeita,
    alvoPadrao: () => alvoPadrao,
    andamentoDoPalco: () => andamentoDoPalco,
    anteriorDe: () => anteriorDe,
    anteriorDoExercicio: () => anteriorDoExercicio,
    antesNoHistorico: () => antesNoHistorico,
    apagarDaFicha: () => apagarDaFicha,
    ativoDoHistorico: () => ativoDoHistorico,
    barraDe: () => barraDe,
    comecarSemanaLeve: () => comecarSemanaLeve,
    compararComAntes: () => compararComAntes,
    copiaComTreino: () => copiaComTreino,
    copiarAnterior: () => copiarAnterior,
    daParaDesfazerLeve: () => daParaDesfazerLeve,
    duplicarTreino: () => duplicarTreino,
    editarSerie: () => editarSerie,
    ehComposto: () => ehComposto,
    esquecido: () => esquecido,
    exerciciosParados: () => exerciciosParados,
    feitasDoExercicio: () => feitasDoExercicio,
    fichaComMudancas: () => fichaComMudancas,
    fraseDaSemanaLeve: () => fraseDaSemanaLeve,
    fraseDoMes: () => fraseDoMes,
    fraseDoQueFalta: () => fraseDoQueFalta,
    guiaDe: () => guiaDe,
    inicioDaSemana: () => inicioDaSemana,
    juntarAtivos: () => juntarAtivos,
    juntarFeitos: () => juntarFeitos,
    lerNumero: () => lerNumero,
    limparPreferencias: () => limparPreferencias,
    marcadas: () => marcadas,
    marcarNaInicio: () => marcarNaInicio,
    marcarTodas: () => marcarTodas,
    montarAnilhas: () => montarAnilhas,
    montarAtivo: () => montarAtivo,
    mostrarNumero: () => mostrarNumero,
    moverExercicio: () => moverExercicio,
    moverNaFicha: () => moverNaFicha,
    moverNaLista: () => moverNaLista,
    mudarDescansoDoExercicio: () => mudarDescansoDoExercicio,
    mudarDupla: () => mudarDupla,
    mudarNaFicha: () => mudarNaFicha,
    mudarNota: () => mudarNota,
    mudouAFicha: () => mudouAFicha,
    musculoCurto: () => musculoCurto,
    musculoDe: () => musculoDe,
    musculosDaBiblioteca: () => musculosDaBiblioteca,
    naSemanaLeve: () => naSemanaLeve,
    naoMarcadas: () => naoMarcadas,
    norm: () => norm,
    novoIdTreino: () => novoIdTreino,
    opcoesDeExercicio: () => opcoesDeExercicio,
    painelDoTreino: () => painelDoTreino,
    parDe: () => parDe,
    paraEnviar: () => paraEnviar,
    parteDoExercicio: () => parteDoExercicio,
    parteDoTexto: () => parteDoTexto,
    parteDoTreino: () => parteDoTreino,
    passar: () => passar,
    porNaFicha: () => porNaFicha,
    problemaDaFicha: () => problemaDaFicha,
    proximaSerie: () => proximaSerie,
    proximoTipo: () => proximoTipo,
    relogio: () => relogio,
    removerExercicio: () => removerExercicio,
    removerSerie: () => removerSerie,
    renomearTreino: () => renomearTreino,
    resumoDoExercicio: () => resumoDoExercicio,
    resumoDoMes: () => resumoDoMes,
    resumoLocal: () => resumoLocal,
    semSeVer: () => semSeVer,
    seriesDaFicha: () => seriesDaFicha,
    seriesDaSemana: () => seriesDaSemana,
    subirVersao: () => subirVersao,
    sugerirSemanaLeve: () => sugerirSemanaLeve,
    tirarDaFicha: () => tirarDaFicha,
    totais: () => totais,
    treinoNovo: () => treinoNovo,
    trocarExercicio: () => trocarExercicio,
    trocarNaFicha: () => trocarNaFicha,
    trocarTipo: () => trocarTipo,
    usaAnilhas: () => usaAnilhas,
    valorDaVez: () => valorDaVez,
    versaoDe: () => versaoDe
  });

  // ../elysium-m/src/lib/treinoAtivo.ts
  var versaoDe = (a) => a?.vc && a.vc.c + a.vc.p === (a.rev ?? 0) ? a.vc : void 0, semSeVer = (a, b) => !!a && !!b && a.c > b.c != a.p > b.p && a.c !== b.c && a.p !== b.p;
  function subirVersao(a, lado) {
    let rev = (a.rev ?? 0) + 1, { vc: _v, ...resto } = a, antes = versaoDe(a) ?? (a.rev ? void 0 : { c: 0, p: 0 });
    return { ...resto, rev, ...antes ? { vc: { ...antes, [lado]: antes[lado] + 1 } } : {} };
  }
  function juntarAtivos(a, b) {
    let [novo, outro] = (b.ultimaSerieEm ?? 0) >= (a.ultimaSerieEm ?? 0) ? [b, a] : [a, b], sobra = [...outro.exercicios], tirar = (nome) => {
      let i = sobra.findIndex((e) => norm(e.nome) === norm(nome));
      return i < 0 ? void 0 : sobra.splice(i, 1)[0];
    }, exercicios = novo.exercicios.map((e) => {
      let o = tirar(e.nome);
      if (!o) return e;
      let series = e.series.map((s, i) => !s.feita && o.series[i]?.feita ? o.series[i] : s);
      return { ...e, ...e.nota ?? o.nota ? { nota: e.nota ?? o.nota } : {}, series: [...series, ...o.series.slice(series.length).filter((s) => s.feita)] };
    }), va = versaoDe(a) ?? { c: 0, p: 0 }, vb = versaoDe(b) ?? { c: 0, p: 0 }, vc = { c: Math.max(va.c, vb.c), p: Math.max(va.p, vb.p) };
    return {
      ...novo,
      exercicios: [...exercicios, ...sobra.filter((e) => e.series.some((s) => s.feita))],
      ultimaSerieEm: Math.max(a.ultimaSerieEm ?? 0, b.ultimaSerieEm ?? 0) || null,
      rev: vc.c + vc.p,
      vc
    };
  }
  function juntarFeitos(novo, outro) {
    let sobra = [...outro.exercicios], exercicios = novo.exercicios.map((e) => {
      let i = sobra.findIndex((x) => norm(x.nome) === norm(e.nome)), o = i < 0 ? void 0 : sobra.splice(i, 1)[0];
      return o && o.series.length > e.series.length ? { ...e, series: o.series } : e;
    });
    return { ...novo, exercicios: [...exercicios, ...sobra.filter((e) => e.series.length)] };
  }
  var SEMANA_LEVE_MS = 7 * 864e5, naSemanaLeve = (p, quando) => !!p?.leve && quando >= p.leve && quando < p.leve + SEMANA_LEVE_MS, leve = (kg) => Math.max(2.5, Math.round(kg * 0.6 / 2.5) * 2.5);
  function parDe(a, ex) {
    let xs = a.exercicios;
    return xs[ex]?.dupla && xs[ex + 1] ? ex + 1 : xs[ex - 1]?.dupla && xs[ex] ? ex - 1 : -1;
  }
  var soltar = (xs, ex) => xs.map((e, k) => {
    if (!e.dupla || k !== ex && k !== ex - 1) return e;
    let { dupla: _d, ...n } = e;
    return n;
  });
  function mudarDupla(a, ex, ligar) {
    let exercicios = soltar(soltar(a.exercicios, ex), ex + (ligar ? 1 : 0));
    return { ...a, exercicios: ligar && exercicios[ex + 1] ? exercicios.map((e, k) => k === ex ? { ...e, dupla: !0 } : e) : exercicios };
  }
  var AQUECE = { 1: [[0.5, 10]], 2: [[0.5, 10], [0.7, 6]], 3: [[0.4, 10], [0.6, 6], [0.8, 3]] };
  function valorDaVez(a, copia, ex, i) {
    let e = a.exercicios[ex], s = e?.series[i];
    if (!e || !s) return null;
    let ant = anteriorDe(copia, e.nome, i), eLeve = naSemanaLeve(copia?.preferencias, a.inicio);
    if (s.tipo !== "aquecimento") return ant?.kg && eLeve ? { ...ant, kg: leve(ant.kg) } : ant;
    let antes = Math.max(0, ...anteriorDoExercicio(copia, e.nome).filter((x) => x.tipo !== "aquecimento").map((x) => x.kg ?? 0)), carga = e.series.find((x) => x.tipo !== "aquecimento" && x.kg)?.kg ?? (eLeve && antes ? leve(antes) : antes);
    if (!carga) return ant;
    let n = e.series.filter((x) => x.tipo === "aquecimento").length, k = e.series.slice(0, i).filter((x) => x.tipo === "aquecimento").length, [parte, reps] = AQUECE[Math.min(3, n)][Math.min(2, k)];
    return { tipo: "aquecimento", kg: Math.min(carga, Math.max(copia?.preferencias?.barras[e.nome] ?? 0, Math.round(carga * parte / 2.5) * 2.5)), reps };
  }
  var ESQUECIDO_MS = 3 * 36e5, ORDEM_TIPO = ["normal", "aquecimento", "falha", "drop"], norm = (t) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim(), novoIdTreino = (agora = Date.now()) => `t-${agora.toString(36)}${Math.random().toString(36).slice(2, 8)}`;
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
        ...e.dupla ? { dupla: !0 } : {},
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
      if (naSemanaLeve(copia.preferencias, t.inicio)) continue;
      let e = t.exercicios.find((x) => norm(x.nome) === n);
      if (e?.series.length) return e.series;
    }
    return [];
  }
  function anteriorDe(copia, nome, i) {
    return anteriorDoExercicio(copia, nome)[i] ?? null;
  }
  var mudarEx = (a, ex, f) => ({ ...a, exercicios: a.exercicios.map((e, k) => k === ex ? f(e) : e) }), mudarSerie = (a, ex, i, f) => mudarEx(a, ex, (e) => ({ ...e, series: e.series.map((s, k) => k === i ? f(s) : s) })), feitasDe = (e) => e.series.filter((s) => s.feita).length;
  function proximaSerie(a, de = 0) {
    let n = a.exercicios.length, par = parDe(a, de), inicio = par >= 0 && par < de ? par : de, falta = (ex) => a.exercicios[ex].series.findIndex((s) => !s.feita);
    for (let k = 0; k < n; k++) {
      let ex = (inicio + k) % n, i = falta(ex), p = parDe(a, ex);
      if (p > ex && falta(p) >= 0 && (i < 0 || feitasDe(a.exercicios[p]) < feitasDe(a.exercicios[ex]))) return { ex: p, i: falta(p) };
      if (i >= 0) return { ex, i };
    }
    return null;
  }
  function andamentoDoPalco(a, copia) {
    let p = proximaSerie(a);
    if (!p) return null;
    let e = a.exercicios[p.ex], ant = anteriorDe(copia, e.nome, p.i), kg = ant?.kg === void 0 || ant.kg === null ? "" : `${String(ant.kg).replace(".", ",")} kg × `;
    return { nome: a.nome, exercicio: e.nome, serie: p.i + 1, series: e.series.length, descansoAte: a.descansoAte ?? null, descansoTotal: a.descansoTotal, anterior: ant ? `${kg}${ant.reps}` : null };
  }
  function marcarNaInicio(a, copia, ex, i, agora) {
    let s = painelDoTreino(a, copia, ex)?.series[i];
    return alternarFeita(a, ex, i, s?.reps ? { tipo: s.tipo, kg: s.kg ?? void 0, reps: s.reps } : null, agora);
  }
  function painelDoTreino(a, copia, ex) {
    if (!a.exercicios.length) return null;
    let k = Math.min(a.exercicios.length - 1, Math.max(0, ex ?? proximaSerie(a)?.ex ?? a.exercicios.length - 1)), e = a.exercicios[k], vez = e.series.findIndex((s) => !s.feita), i = vez < 0 ? null : vez, series = e.series.map((s, j) => {
      let ant = s.feita ? null : valorDaVez(a, copia, k, j) ?? e.series.slice(0, j).reverse().find((x) => x.feita && x.tipo !== "aquecimento");
      return { tipo: s.tipo, kg: s.kg ?? ant?.kg ?? null, reps: s.reps ?? ant?.reps ?? null, feita: s.feita, atual: j === i };
    }), depois = a.exercicios.find((x, j) => j > k && x.series.some((s) => !s.feita));
    return {
      ex: k,
      i,
      exercicio: e.nome,
      nExercicios: a.exercicios.length,
      series,
      kg: i === null ? null : series[i].kg,
      reps: i === null ? null : series[i].reps,
      feitas: marcadas(a),
      total: marcadas(a) + naoMarcadas(a),
      proximo: depois?.nome ?? null
    };
  }
  function ajustarSerie(a, copia, ex, campo, dir) {
    let p = painelDoTreino(a, copia, ex);
    return !p || p.i === null ? a : editarSerie(a, p.ex, p.i, campo, campo === "kg" ? (p.kg ?? 0) + dir * 2.5 : Math.max(1, (p.reps ?? (dir > 0 ? 9 : 11)) + dir));
  }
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
    let kg = s.kg ?? ant?.kg ?? null, marcado = mudarSerie(a, ex, i, (x) => ({ ...x, reps, kg, feita: !0 })), par = marcado.exercicios[parDe(marcado, ex)];
    if (s.tipo === "drop" || par && feitasDe(par) < feitasDe(marcado.exercicios[ex]) && par.series.some((x) => !x.feita)) return { ...marcado, ultimaSerieEm: agora };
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
    return { ...a, exercicios: soltar(a.exercicios, ex).filter((_, k) => k !== ex) };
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
    let xs = soltar(soltar(a.exercicios, ex), j);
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
      exercicios: a.exercicios.map((e, ex) => ({
        ...e,
        series: e.series.map((s, i) => {
          if (s.feita) return s;
          let ant = valorDaVez(a, copia, ex, i), reps = s.reps ?? ant?.reps ?? null;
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
    if (!(agora - ref < ESQUECIDO_MS))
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
  function compararComAntes(hoje, antes) {
    let valem = (xs) => xs.filter((s) => s.tipo !== "aquecimento" && s.reps), a = valem(hoje), b = valem(antes), n = Math.min(a.length, b.length);
    if (!n) return null;
    let peso = (xs) => Math.max(0, ...xs.slice(0, n).map((s) => s.kg ?? 0)), reps = (xs) => xs.slice(0, n).reduce((s, x) => s + x.reps, 0), kg = Math.round((peso(a) - peso(b)) * 100) / 100, r = reps(a) - reps(b), d = kg || r;
    return d ? { texto: `${kg ? `${String(Math.abs(kg)).replace(".", ",")} kg` : `${Math.abs(r)} ${Math.abs(r) === 1 ? "repetição" : "repetições"}`} a ${d > 0 ? "mais" : "menos"} que da última vez`, sinal: d > 0 ? 1 : -1 } : { texto: "Igual à última vez", sinal: 0 };
  }
  var feitasDoExercicio = (e) => e.series.filter((s) => s.feita && s.reps).map((s) => ({ tipo: s.tipo, reps: s.reps, ...s.kg !== null ? { kg: s.kg } : {} }));
  function antesNoHistorico(copia, inicio, nome) {
    return (copia?.historico ?? []).filter((h) => h.inicio < inicio && !naSemanaLeve(copia?.preferencias, h.inicio)).sort((x, y) => y.inicio - x.inicio).find((h) => h.exercicios.some((e) => norm(e.nome) === norm(nome)))?.exercicios.find((e) => norm(e.nome) === norm(nome))?.series ?? [];
  }
  function mudouAFicha(a, treino) {
    if (!treino) return !1;
    let assin = (xs) => xs.map((x) => `${norm(x.nome)}:${x.n}${x.dupla ? "+" : ""}`).join("|");
    return assin(a.exercicios.map((e) => ({ nome: e.nome, n: e.series.filter((s) => s.tipo !== "aquecimento").length, dupla: e.dupla }))) !== assin(treino.exercicios.map((e) => ({ nome: e.nome, n: e.series, dupla: e.dupla })));
  }
  function fichaComMudancas(treinos, a) {
    return treinos.map((t) => t.id !== a.treinoId ? t : {
      ...t,
      exercicios: a.exercicios.map((e) => {
        let ja = t.exercicios.find((x) => norm(x.nome) === norm(e.nome)), series = Math.max(1, e.series.filter((s) => s.tipo !== "aquecimento").length), aquecimento = e.series.filter((s) => s.tipo === "aquecimento").length, { dupla: _d, ...antes } = ja ?? {}, dupla = e.dupla ? { dupla: !0 } : {};
        return ja ? { ...antes, series, aquecimento, descanso: e.descansoS, ...dupla } : { ...dupla, nome: e.nome, tipo: ehComposto(e.nome) ? "composto" : "isolador", aquecimento, series, reps: ehComposto(e.nome) ? "8–10" : "10–12", descanso: e.descansoS };
      })
    });
  }
  function copiaComTreino(c, t) {
    if ("apagar" in t) return { ...c, historico: c.historico.filter((h) => h.id !== t.apagar) };
    let { series, volume } = totais({ exercicios: t.exercicios.map((e) => ({ nome: e.nome, descansoS: 0, series: e.series.map((s) => ({ tipo: s.tipo ?? "normal", kg: s.kg ?? null, reps: s.reps, feita: !0 })) })) }), exercicios = { ...c.exercicios };
    for (let e of t.exercicios) {
      let ja = exercicios[e.nome];
      if (!ja || naSemanaLeve(c.preferencias, t.inicio) || c.historico.some((h) => h.id !== t.id && h.inicio > t.inicio && h.exercicios.some((x) => norm(x.nome) === norm(e.nome)))) continue;
      let kgs = e.series.filter((s) => s.tipo !== "aquecimento" && s.kg !== void 0).map((s) => s.kg);
      exercicios[e.nome] = { ...ja, anterior: e.series, recorde: kgs.length ? Math.max(ja.recorde ?? 0, ...kgs) : ja.recorde };
    }
    let historico = [{ ...t, series, volume }, ...c.historico.filter((h) => h.id !== t.id)].sort((x, y) => y.inicio - x.inicio).slice(0, 60);
    return { ...c, exercicios, historico };
  }

  // ../elysium-m/src/lib/academiaExtras.ts
  var PLACAS = [25, 20, 15, 10, 5, 2.5, 2, 1.25, 1, 0.5], PREFERENCIAS_PADRAO = { placas: [20, 15, 10, 5, 2.5, 1.25], barras: {}, alvos: {} };
  function limparPreferencias(x) {
    let o = x ?? {}, placas = Array.isArray(o.placas) ? PLACAS.filter((p) => o.placas.includes(p)) : [], barras = {};
    for (let [n, v] of Object.entries(o.barras ?? {}).slice(0, 80)) typeof v == "number" && v >= 0 && v <= 60 && (barras[n.slice(0, 80)] = v);
    let alvos = {};
    for (let [m, v] of Object.entries(o.alvos ?? {}).slice(0, 20)) {
      let [a, b] = Array.isArray(v) ? v.map((n) => Math.round(Number(n))) : [];
      a >= 0 && b <= 40 && a <= b && b > 0 && (alvos[m.slice(0, 40)] = [a, b]);
    }
    let ms = (k) => typeof o[k] == "number" && o[k] > 0 && o[k] < 864e13 ? { [k]: o[k] } : {};
    return { placas: placas.length ? placas : PREFERENCIAS_PADRAO.placas, barras, alvos, ...ms("leve"), ...ms("leveNao") };
  }
  function acharNaBiblioteca(lista, nome) {
    let palavras = new Set(norm(nome).split(" ")), melhor = null;
    for (let e of lista) for (let a of e.apelidos) (!melhor || a.length > melhor.n) && a.split(" ").every((p) => palavras.has(p)) && (melhor = { e, n: a.length });
    return melhor?.e ?? null;
  }
  function guiaDe(copia, nome) {
    return copia?.exercicios[nome]?.guia ?? acharNaBiblioteca(copia?.biblioteca ?? [], nome);
  }
  function opcoesDeExercicio(copia, texto = "", musculo = "", fora = []) {
    let meus = /* @__PURE__ */ new Map();
    for (let e of [...copia?.treinos ?? [], ...copia?.historico ?? []].flatMap((t) => t.exercicios)) meus.has(norm(e.nome)) || meus.set(norm(e.nome), e.nome);
    let lista = [...meus.values()].map((nome) => {
      let guia = guiaDe(copia, nome);
      return { nome, guia, meu: !0 };
    }), ja = new Set(lista.map((o) => o.guia?.id));
    for (let { apelidos: _a, ...guia } of copia?.biblioteca ?? []) ja.has(guia.id) || lista.push({ nome: guia.nome, guia, meu: !1 });
    let apelidos = new Map((copia?.biblioteca ?? []).map((e) => [e.id, e.apelidos.join(" ")])), ps = norm(texto).split(" ").filter(Boolean), tirar = new Set(fora.map(norm)), principal = (o) => o.guia?.primarios[0] ?? "";
    return lista.filter((o) => !tirar.has(norm(o.nome)) && (!musculo || musculoCurto(principal(o)) === musculo) && ps.every((p) => norm([o.nome, apelidos.get(o.guia?.id ?? "") ?? "", ...o.guia?.primarios ?? []].join(" ")).includes(p))).sort((a, b) => Number(b.meu) - Number(a.meu) || ordemDo(principal(a)) - ordemDo(principal(b)) || a.nome.localeCompare(b.nome));
  }
  var musculosDaBiblioteca = (copia) => [...new Set((copia?.biblioteca ?? []).map((e) => musculoCurto(e.primarios[0] ?? "")))].filter(Boolean).sort((a, b) => ordemDo(a) - ordemDo(b)), musculoDe = (copia, nome) => {
    let m = musculoCurto(guiaDe(copia, nome)?.primarios[0] ?? "");
    return musculosDaBiblioteca(copia).includes(m) ? m : "";
  }, novoIdDaFicha = () => Array.from({ length: 10 }, () => Math.floor(Math.random() * 16).toString(16)).join(""), FAIXAS_DE_REPS = ["4–6", "6–8", "8–10", "8–12", "10–12", "12–15", "15–20"], DESCANSOS = [45, 60, 90, 120, 150, 180, 240];
  function moverNaLista(xs, de, para) {
    let r = [...xs], [x] = r.splice(de, 1);
    return x !== void 0 && r.splice(Math.max(0, Math.min(r.length, para)), 0, x), r;
  }
  var noTreino = (ts, id, f) => ts.map((t) => t.id === id ? f(t) : t), moverNaFicha = (ts, id, de, para) => noTreino(ts, id, (t) => ({ ...t, exercicios: moverNaLista(t.exercicios, de, para) })), tirarDaFicha = (ts, id, i) => noTreino(ts, id, (t) => ({ ...t, exercicios: t.exercicios.filter((_, k) => k !== i) }));
  function mudarNaFicha(ts, id, i, campos) {
    return noTreino(ts, id, (t) => ({ ...t, exercicios: t.exercicios.map((e, k) => {
      if (k !== i) return e;
      let n = { ...e, ...campos };
      return n.series = Math.max(1, Math.min(10, Math.round(n.series))), n.aquecimento = Math.max(0, Math.min(5, Math.round(n.aquecimento))), n.reps = (n.reps.trim() || e.reps).replace(/\s*-\s*/g, "–").slice(0, 12), n.descanso !== void 0 && (n.descanso = Math.max(15, Math.min(600, Math.round(n.descanso)))), n;
    }) }));
  }
  function porNaFicha(ts, id, nome) {
    let n = nome.trim().slice(0, 80);
    if (!n) return ts;
    let ja = ts.flatMap((t) => t.exercicios).find((e) => norm(e.nome) === norm(n)), composto = ehComposto(n), novo = ja ? { ...ja } : { nome: n, tipo: composto ? "composto" : "isolador", aquecimento: composto ? 2 : 0, series: 3, reps: composto ? "8–10" : "10–12", descanso: composto ? 120 : 90 };
    return noTreino(ts, id, (t) => t.exercicios.length >= 30 ? t : { ...t, exercicios: [...t.exercicios, novo] });
  }
  function trocarNaFicha(ts, id, i, nome) {
    let n = nome.trim().slice(0, 80);
    return n ? noTreino(ts, id, (t) => ({ ...t, exercicios: t.exercicios.map((e, k) => {
      if (k !== i) return e;
      let { carga: _c, obs: _o, ...resto } = e;
      return { ...resto, nome: n, tipo: ehComposto(n) ? "composto" : "isolador" };
    }) })) : ts;
  }
  var nomeLivre = (ts, base) => {
    let n = base, k = 2;
    for (; ts.some((t) => norm(t.nome) === norm(n)); ) n = `${base} ${k++}`;
    return n.slice(0, 40);
  };
  function treinoNovo(ts, id = novoIdDaFicha()) {
    let letra = "ABCDEFGHIJKLMN"[ts.length] ?? String(ts.length + 1);
    return { id, treinos: [...ts, { id, nome: nomeLivre(ts, `Treino ${letra}`), exercicios: [], ordem: ts.length }] };
  }
  function duplicarTreino(ts, de, id = novoIdDaFicha()) {
    let i = ts.findIndex((t2) => t2.id === de);
    if (i < 0) return { treinos: ts, id: de };
    let t = ts[i], r = [...ts];
    return r.splice(i + 1, 0, { ...t, id, nome: nomeLivre(ts, `${t.nome.slice(0, 32)} cópia`), exercicios: t.exercicios.map((e) => ({ ...e })) }), { id, treinos: r.map((x, k) => ({ ...x, ordem: k })) };
  }
  var renomearTreino = (ts, id, nome) => noTreino(ts, id, (t) => ({ ...t, nome: nome.trim().slice(0, 40) || t.nome })), apagarDaFicha = (ts, id) => ts.filter((t) => t.id !== id).map((x, k) => ({ ...x, ordem: k }));
  function problemaDaFicha(ts) {
    if (!ts.length) return "A ficha precisa de pelo menos um treino.";
    let vazio = ts.find((t) => !t.exercicios.length);
    if (vazio) return `${vazio.nome} está sem exercícios.`;
    let nomes = ts.map((t) => norm(t.nome)), igual = ts.find((_, i) => nomes.indexOf(nomes[i]) !== i);
    return igual ? `Há dois treinos com o nome ${igual.nome}.` : null;
  }
  function resumoDoExercicio(e) {
    let d = e.descanso;
    return `${e.aquecimento ? `${e.aquecimento} aquec. + ` : ""}${e.series} × ${e.reps}${d ? ` · ${Math.floor(d / 60)}:${String(d % 60).padStart(2, "0")}` : ""}`;
  }
  var musculoCurto = (m) => m.replace(/\s*\(.*\)$/, "").replace(/ da coxa$/, ""), ORDEM_DO_CORPO = ["peito", "costas", "ombros", "bíceps", "tríceps", "antebraço", "trapézio", "abdômen", "lombar", "quadríceps", "posteriores", "glúteos", "adutores", "panturrilhas"], ordemDo = (m) => {
    let i = ORDEM_DO_CORPO.indexOf(musculoCurto(m));
    return i < 0 ? 99 : i;
  }, PEQUENOS = /* @__PURE__ */ new Set(["antebraço", "trapézio", "abdômen", "lombar", "adutores", "panturrilhas"]), alvoPadrao = (m) => PEQUENOS.has(m) ? [4, 12] : [10, 20];
  function somar(contas, g, n) {
    if (!(!g || !n)) {
      for (let m of g.primarios) contas.set(musculoCurto(m), (contas.get(musculoCurto(m)) ?? 0) + n);
      for (let m of g.secundarios) contas.set(musculoCurto(m), (contas.get(musculoCurto(m)) ?? 0) + n / 2);
    }
  }
  function comAlvo(contas, mostrar, p) {
    return [...mostrar].sort((a, b) => ordemDo(a) - ordemDo(b)).map((musculo) => {
      let series = contas.get(musculo) ?? 0, alvo = p?.alvos[musculo] ?? alvoPadrao(musculo);
      return { musculo, series, alvo, falta: Math.max(0, alvo[0] - series), estado: series < alvo[0] ? "abaixo" : series > alvo[1] ? "acima" : "na faixa" };
    });
  }
  var doTreino = (ts, copia) => new Set(ts.flatMap((t) => t.exercicios.flatMap((e) => (guiaDe(copia, e.nome)?.primarios ?? []).map(musculoCurto))));
  function inicioDaSemana(agora) {
    let d = new Date(agora);
    return d.setHours(0, 0, 0, 0), d.setDate(d.getDate() - (d.getDay() + 6) % 7), d.getTime();
  }
  function seriesDaSemana(copia, agora) {
    if (!copia) return [];
    let de = inicioDaSemana(agora), contas = /* @__PURE__ */ new Map(), mostrar = doTreino(copia.treinos, copia);
    for (let h of copia.historico)
      if (!(h.inicio < de || h.inicio > agora))
        for (let e of h.exercicios) {
          let g = guiaDe(copia, e.nome);
          somar(contas, g, e.series.filter((s) => s.tipo !== "aquecimento").length), g?.primarios.forEach((m) => mostrar.add(musculoCurto(m)));
        }
    return comAlvo(contas, mostrar, copia.preferencias);
  }
  function seriesDaFicha(ts, copia) {
    let contas = /* @__PURE__ */ new Map();
    for (let e of ts.flatMap((t) => t.exercicios)) somar(contas, guiaDe(copia, e.nome), e.series);
    return comAlvo(contas, doTreino(ts, copia), copia?.preferencias);
  }
  function fraseDoQueFalta(xs) {
    let f = xs.filter((x) => x.falta > 0).sort((a, b) => b.falta - a.falta);
    if (!f.length) return xs.length ? "Todos os músculos na faixa" : "";
    if (f.length > 3) return `Faltam séries em ${f.length} músculos`;
    let t = f.map((x) => `${String(x.falta).replace(".", ",")} de ${x.musculo}`);
    return `${f[0].falta === 1 && f.length === 1 ? "Falta" : "Faltam"} ${t.length > 1 ? `${t.slice(0, -1).join(", ")} e ${t.at(-1)}` : t[0]}`;
  }
  var forca = (e) => Math.max(0, ...e.series.filter((s) => s.tipo !== "aquecimento" && s.kg).map((s) => s.kg * (1 + s.reps / 30)));
  function exerciciosParados(copia, agora) {
    let de = Math.max(agora - 48384e5, (copia.preferencias?.leve ?? -SEMANA_LEVE_MS) + SEMANA_LEVE_MS), treinos = copia.historico.filter((h) => h.inicio >= de && h.inicio <= agora).sort((a, b) => b.inicio - a.inicio);
    return [...new Map(copia.treinos.flatMap((t) => t.exercicios).map((e) => [norm(e.nome), e.nome])).values()].filter((nome) => {
      let f = treinos.flatMap((h) => h.exercicios.filter((e) => norm(e.nome) === norm(nome)).slice(0, 1)).map(forca).filter(Boolean);
      return f.length >= 4 && Math.max(...f.slice(0, 3)) <= f[3];
    });
  }
  function sugerirSemanaLeve(copia, agora) {
    if (!copia || naSemanaLeve(copia.preferencias, agora) || agora - (copia.preferencias?.leveNao ?? 0) < 14 * 864e5) return null;
    let p = exerciciosParados(copia, agora);
    return p.length < 2 ? null : `${p.length === 2 ? `${p[0]} e ${p[1]}` : `${p.length} exercícios`} não sobem há 3 treinos: uma semana com 60% do peso ajuda a voltar a subir.`;
  }
  function comecarSemanaLeve(copia, agora) {
    let d = new Date(agora);
    return d.setHours(0, 0, 0, 0), copia.historico.some((h) => h.inicio >= d.getTime()) ? d.setDate(d.getDate() + 1) : d.getTime();
  }
  var daParaDesfazerLeve = (copia) => !copia.historico.some((h) => naSemanaLeve(copia.preferencias, h.inicio));
  function fraseDaSemanaLeve(p, agora) {
    return !p?.leve || agora >= p.leve + SEMANA_LEVE_MS ? null : agora < p.leve ? "A semana leve começa amanhã, com 60% do peso." : `Semana leve até ${new Date(p.leve + SEMANA_LEVE_MS - 1).toLocaleDateString("pt-BR", { weekday: "long" }).replace("-feira", "")}. Os pesos já vêm com 60%.`;
  }
  function resumoDoMes(copia, agora) {
    let d = new Date(agora), de = new Date(d.getFullYear(), d.getMonth(), 1).getTime(), passado = new Date(d.getFullYear(), d.getMonth() - 1, 1).getTime(), h = copia?.historico ?? [], meus = h.filter((t) => t.inicio >= de && t.inicio <= agora);
    if (!copia || !meus.length) return null;
    let soma = (xs) => xs.reduce((s, t) => s + t.volume, 0), maior = (xs, n) => Math.max(0, ...xs.flatMap((t) => t.exercicios.filter((e) => norm(e.nome) === n)).flatMap((e) => e.series.filter((s) => s.tipo !== "aquecimento").map((s) => s.kg ?? 0))), ate = Math.min(de, passado + (agora - de)), doPassado = h.filter((t) => t.inicio >= passado && t.inicio < ate), velhos = h.filter((t) => t.inicio < de), recordes = [...new Map(meus.flatMap((t) => t.exercicios).map((e) => [norm(e.nome), e.nome]))].map(([n, exercicio]) => ({ exercicio, kg: maior(meus, n), antes: maior(velhos, n) })).filter((r) => r.antes > 0 && r.kg > r.antes && r.kg >= (copia.exercicios[r.exercicio]?.recorde ?? 0)).sort((a, b) => b.kg / b.antes - a.kg / a.antes), chega = h.some((t) => t.inicio < passado + 5 * 864e5), mes = d.toLocaleDateString("pt-BR", { month: "long" });
    return { mes: mes[0].toUpperCase() + mes.slice(1), treinos: meus.length, volume: soma(meus), antes: chega && doPassado.length ? soma(doPassado) : null, recordes };
  }
  function fraseDoMes(r) {
    if (!r.antes) return null;
    let p = Math.round((r.volume / r.antes - 1) * 100);
    return p ? `${Math.abs(p)}% a ${p > 0 ? "mais" : "menos"} que no mês passado até aqui` : "Igual ao mês passado até aqui";
  }
  var VISUAL_DA_ANILHA = {
    25: ["#C94A45", 104],
    20: ["#3F72C4", 98],
    15: ["#D9A93A", 86],
    10: ["#3E9A67", 74],
    5: ["#D8D8D8", 58],
    2.5: ["#5A5F6B", 48],
    2: ["#5B7DB8", 44],
    1.25: ["#8C919C", 40],
    1: ["#5FA57F", 36],
    0.5: ["#BFC3CC", 32]
  };
  function montarAnilhas(peso, barra, placas) {
    let ps = [...placas].filter((p) => p > 0).sort((a, b) => b - a).map((p) => Math.round(p * 4)), alvo = Math.max(0, (peso - barra) / 2 * 4), teto = Math.ceil(alvo) + (ps[0] ?? 0), n = new Array(teto + 1).fill(1 / 0), veio = new Array(teto + 1).fill(0);
    n[0] = 0;
    for (let i = 1; i <= teto; i++) for (let p of ps) p <= i && n[i - p] + 1 < n[i] && (n[i] = n[i - p] + 1, veio[i] = p);
    let total = (i) => barra + i * 2 / 4, ab = Math.floor(alvo);
    for (; ab > 0 && !Number.isFinite(n[ab]); ) ab--;
    let ac = Math.ceil(alvo);
    for (; ac <= teto && !Number.isFinite(n[ac]); ) ac++;
    let exato = peso >= barra && ab === alvo, usar = exato || ac > teto || alvo - ab <= ac - alvo ? ab : ac, lado = [];
    for (let i = usar; i > 0; i -= veio[i]) lado.push(veio[i] / 4);
    return { lado: lado.sort((a, b) => b - a), total: total(usar), exato, abaixo: exato || peso < barra ? null : total(ab), acima: exato ? null : ac <= teto ? total(ac) : null };
  }
  var usaAnilhas = (nome) => !/halter|cabo|polia|corda|esteira|bicicleta|peso do corpo/.test(norm(nome)), barraDe = (p, nome) => p?.barras[nome] ?? (/maquina|leg ?press|hack|sentado|cadeira|mesa|articulad/.test(norm(nome)) ? 0 : 20);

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

  // ../elysium-m/src/lib/partesDoCorpo.ts
  var PARTES = [
    "peito",
    "costas",
    "trapezio",
    "ombros",
    "biceps",
    "triceps",
    "abdomen",
    "gluteos",
    "quadriceps",
    "posteriores",
    "adutores",
    "panturrilhas",
    "cardio"
  ], MUSCULO = [
    [/\bpeito(?:ral|rais)?\b/, "peito"],
    [/\b(?:costas?|dorsa(?:l|is)|lombar)\b/, "costas"],
    [/\btrapezios?\b/, "trapezio"],
    [/\b(?:ombros?|deltoides?)\b/, "ombros"],
    [/\btriceps\b/, "triceps"],
    [/\b(?:biceps|bracos?|antebracos?)\b/, "biceps"],
    [/\b(?:abdomen|abdomina(?:l|is)|abs|core)\b/, "abdomen"],
    [/\b(?:gluteos?|bumbum)\b/, "gluteos"],
    [/\b(?:posterior(?:es)?(?! d[eo] ombro)|isquiotibiais)\b/, "posteriores"],
    [/\b(?:quadriceps|pernas?|coxas?|inferior(?:es)?|legs?)\b/, "quadriceps"],
    [/\badutor(?:es|a)?\b/, "adutores"],
    [/\b(?:panturrilhas?|gemeos)\b/, "panturrilhas"],
    [/\b(?:cardio|aerobicos?|corrida|esteira|bicicleta|bike|eliptico)\b/, "cardio"]
  ], EXERCICIO = [
    [/\b(?:esteira|corrida|correr|caminhada|bicicleta|bike|eliptico|transport|escada|pular corda)\b/, "cardio"],
    [/crucifixo inverso|voador inverso|face ?pull|remada alta|elevacao (?:lateral|frontal)|desenvolvimento|arnold/, "ombros"],
    [/encolhimento/, "trapezio"],
    [/gluteo|elevacao pelvica|hip thrust|abdutora|abducao/, "gluteos"],
    [/triceps|\btesta\b|frances|\bcoice\b|mergulho|paralelas?|supino fechado/, "triceps"],
    [/supino|crucifixo|\bvoador\b|peck|cross ?over|flex(?:ao|oes)(?: de braco)?$/, "peito"],
    [/\bstiff\b|flexora|terra romeno|bom dia/, "posteriores"],
    [/puxada|puxador|remada|barra fixa|pull ?down|pull ?over|serrote|levantamento terra|\bterra\b|hiperextensao/, "costas"],
    [/rosca/, "biceps"],
    [/panturrilha|gemeos/, "panturrilhas"],
    [/adutora|aducao/, "adutores"],
    [/agachamento|leg ?press|extensora|\bhack\b|afundo|passada|avanco|bulgaro|sissy/, "quadriceps"],
    [/prancha|abdominal|crunch|infra|obliquo/, "abdomen"]
  ];
  function parteDoTexto(texto) {
    let t = norm(texto), melhor = null;
    for (let [re, parte] of MUSCULO) {
      let em = t.search(re);
      em >= 0 && (!melhor || em < melhor.em) && (melhor = { em, parte });
    }
    return melhor?.parte ?? null;
  }
  function parteDoExercicio(nome, primario) {
    let t = norm(nome);
    return EXERCICIO[0][0].test(t) ? "cardio" : (primario ? parteDoTexto(primario) : null) ?? EXERCICIO.find(([re]) => re.test(t))?.[1] ?? parteDoTexto(nome);
  }
  function parteDoTreino(t, copia) {
    let doNome = parteDoTexto(t.nome);
    if (doNome) return doNome;
    let soma = /* @__PURE__ */ new Map();
    for (let e of t.exercicios) {
      let p = parteDoExercicio(e.nome, guiaDe(copia, e.nome)?.primarios[0]);
      p && soma.set(p, (soma.get(p) ?? 0) + (typeof e.series == "number" ? e.series : e.series.length));
    }
    return [...soma].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
  }
  return __toCommonJS(stdin_exports);
})();
