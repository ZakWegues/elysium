// GERADO por scripts/copiar-do-celular.mjs a partir de elysium-m/src/lib. Não editar aqui.
var NxDia = (() => {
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
    botaoDoDia: () => botaoDoDia,
    estadoDoBloco: () => estadoDoBloco,
    montarDia: () => montarDia,
    noDia: () => noDia,
    semanaDe: () => semanaDe,
    sobrouHoje: () => sobrouHoje
  });

  // ../elysium-m/src/lib/meuDia.ts
  var NOMES = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"], p2 = (n) => String(n).padStart(2, "0"), chave = (d) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`, relogio = (min) => `${p2(Math.floor(min / 60))}:${p2(min % 60)}`, minutosDe = (ms) => {
    let d = new Date(ms);
    return d.getHours() * 60 + d.getMinutes();
  };
  function semanaDe(tarefas, agora = Date.now()) {
    let h = new Date(agora), hoje = chave(h), abertas = tarefas.filter((t) => !t.feita && t.prazo !== void 0).sort((a, b) => a.prazo - b.prazo);
    return Array.from({ length: 7 }, (_, i) => {
      let d = new Date(h.getFullYear(), h.getMonth(), h.getDate() + i), dia = chave(d);
      return { dia, nome: i ? NOMES[d.getDay()] : "hoje", numero: d.getDate(), tarefas: abertas.filter((t) => {
        let k = chave(new Date(t.prazo));
        return k === dia || !i && k < hoje;
      }) };
    });
  }
  function noDia(t, dia, agora = Date.now()) {
    let comHora = t.prazo !== void 0 && !t.semHora;
    return dia === chave(new Date(agora)) && (comHora ? minutosDe(t.prazo) : 960) <= minutosDe(agora) ? { quando: `${dia}T${relogio(Math.min(1425, Math.ceil((minutosDe(agora) + 60) / 15) * 15))}`, semHora: !1 } : comHora ? { quando: `${dia}T${relogio(minutosDe(t.prazo))}`, semHora: !1 } : { quando: dia, semHora: !0 };
  }
  var FIM_DO_DIA = 1350;
  function montarDia(o, agora = Date.now()) {
    let hoje = chave(new Date(agora)), minAgora = minutosDe(agora), doDia = o.tarefas.filter((t) => !t.feita && t.prazo !== void 0 && chave(new Date(t.prazo)) <= hoje), marcada = (t) => !t.semHora && chave(new Date(t.prazo)) === hoje && minutosDe(t.prazo) > minAgora, bloco = (ref, tipo, titulo, inicio, min) => ({ ref, tipo, titulo, hora: relogio(inicio), min }), blocos = doDia.filter(marcada).map((t) => bloco(`tarefa:${t.id}`, "tarefa", t.texto, minutosDe(t.prazo), 30)), ocupado = blocos.map((b) => {
      let [h, m] = b.hora.split(":").map(Number);
      return [h * 60 + m, h * 60 + m + b.min];
    }), solto = [
      ...o.escola.filter((i) => !i.feito && chave(new Date(i.prazo)) <= hoje).slice(0, 3).map((i) => ({ ref: `escola:${i.item}`, tipo: "escola", titulo: i.titulo, min: 45 })),
      ...o.estudo.filter((b) => !b.feito).slice(0, 3).map((b) => ({ ref: `estudo:${b.id}`, tipo: "estudo", titulo: b.titulo, min: 30 })),
      ...o.treino && !o.treino.feito ? [{ ref: `treino:${o.treino.id}`, tipo: "treino", titulo: o.treino.nome, min: 60 }] : [],
      ...doDia.filter((t) => !marcada(t)).sort((a, b) => (a.prioridade === "alta" ? 0 : 1) - (b.prioridade === "alta" ? 0 : 1) || a.prazo - b.prazo).slice(0, 4).map((t) => ({ ref: `tarefa:${t.id}`, tipo: "tarefa", titulo: t.texto, min: 30 })),
      ...o.jogo ? [{ ref: "jogo", tipo: "jogo", titulo: o.jogo, min: 60 }] : []
    ], em = Math.max(420, Math.ceil((minAgora + 1) / 15) * 15);
    for (let x of solto) {
      for (let bate = ocupado.find(([a, b]) => em < b && em + x.min > a); bate; bate = ocupado.find(([a, b]) => em < b && em + x.min > a)) em = Math.ceil(bate[1] / 15) * 15;
      if (em + x.min > FIM_DO_DIA) break;
      blocos.push(bloco(x.ref, x.tipo, x.titulo, em, x.min)), em += x.min + 15;
    }
    return blocos.sort((a, b) => a.hora.localeCompare(b.hora));
  }
  var sobrouHoje = (tarefas, agora = Date.now()) => tarefas.filter((t) => !t.feita && t.prazo !== void 0 && chave(new Date(t.prazo)) <= chave(new Date(agora)));
  function botaoDoDia(o, montado, agora = Date.now()) {
    return new Date(agora).getHours() >= 18 && sobrouHoje(o.tarefas, agora).length ? "fechar" : !montado && new Date(agora).getHours() < 21 && montarDia(o, agora).filter((b) => b.tipo !== "jogo").length > 1 ? "montar" : null;
  }
  function estadoDoBloco(b, o, agora = Date.now()) {
    let id = b.ref.slice(b.ref.indexOf(":") + 1), eh = (x) => x ? { id, feito: x.feito } : null;
    switch (b.tipo) {
      case "jogo":
        return { id: "", feito: !1 };
      case "escola":
        return eh(o.escola.find((i) => i.item === id));
      case "estudo":
        return eh(o.estudo.find((x) => x.id === id));
      case "treino":
        return eh(o.treino?.id === id ? o.treino : null);
      case "tarefa": {
        let t = o.tarefas.find((x) => x.id === id);
        return t && (t.feita || sobrouHoje([t], agora).length) ? { id, feito: t.feita } : null;
      }
    }
  }
  return __toCommonJS(stdin_exports);
})();
