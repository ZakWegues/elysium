// GERADO por scripts/copiar-do-celular.mjs a partir de elysium-m/src/lib. Não editar aqui.
var NxPalco = (() => {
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
    ARTES: () => ARTES,
    ARTES_DO_TEMPO: () => ARTES_DO_TEMPO,
    CARDS_PADRAO_V2: () => CARDS_PADRAO_V2,
    CARDS_PADRAO_V3: () => CARDS_PADRAO_V3,
    CHAVE_LAYOUT_V2: () => CHAVE_LAYOUT_V2,
    CORES_DA_CENA: () => CORES_DA_CENA,
    CORES_TECLA: () => CORES_TECLA,
    COR_DA_MATERIA: () => COR_DA_MATERIA,
    DESENHOS: () => DESENHOS2,
    DESTAQUES: () => DESTAQUES,
    FORMA: () => FORMA,
    LUZ_DA_CENA: () => LUZ_DA_CENA,
    MEMORIA_VAZIA: () => MEMORIA_VAZIA,
    NOME_DO_PALCO: () => NOME_DO_PALCO,
    NOME_DO_TAM: () => NOME_DO_TAM,
    agendaDeHoje: () => agendaDeHoje,
    anelSvg: () => anelSvg,
    arteDoPalco: () => arteDoPalco,
    ceuDaHora: () => ceuDaHora,
    condicaoDoTempo: () => condicaoDoTempo,
    corDaMateria: () => corDaMateria,
    desenho: () => desenho,
    desenhoDaRotina: () => desenhoDaRotina,
    desenhoDoEmoji: () => desenhoDoEmoji,
    diasTreinados: () => diasTreinados,
    duracao: () => duracao,
    encaixar: () => encaixar,
    escolherPalco: () => escolherPalco,
    faixaDe: () => faixaDe,
    faseDoCeu: () => faseDoCeu,
    fixarPalco: () => fixarPalco,
    fraseDoTopo: () => fraseDoTopo,
    fundoDaCena: () => fundoDaCena,
    fundoDoTempo: () => fundoDoTempo,
    horaDaChuva: () => horaDaChuva,
    iconeTempo: () => iconeTempo,
    layoutV3: () => layoutV3,
    lerArranjo: () => lerArranjo,
    lerMemoria: () => lerMemoria,
    levarPara: () => levarPara,
    linhaDoDia: () => linhaDoDia,
    luminancia: () => luminancia,
    manterOrdem: () => manterOrdem,
    menosPalco: () => menosPalco,
    migrarLayout: () => migrarLayout,
    minutosDe: () => minutosDe,
    mistura: () => mistura,
    nivelUv: () => nivelUv,
    nomeNaTecla: () => nomeNaTecla,
    paletaViva: () => paletaViva,
    pontoCardeal: () => pontoCardeal,
    pontosDoUso: () => pontosDoUso,
    posicaoDoSol: () => posicaoDoSol,
    proximoTam: () => proximoTam,
    relogioArte: () => relogioArte,
    resumoDaInicio: () => resumoDaInicio,
    resumoDoTour: () => resumoDoTour,
    tamPorPerto: () => tamPorPerto,
    teclaDe: () => teclaDe,
    tempoDaInicio: () => tempoDaInicio,
    toqueDoPalco: () => toqueDoPalco,
    usouPalco: () => usouPalco,
    viuPalco: () => viuPalco
  });

  // ../elysium-m/src/lib/palco.ts
  var NOME_DO_PALCO = {
    treinando: "Treino",
    compromisso: "Agenda",
    sessao: "Questões",
    treino: "Treino",
    cartoes: "Cartões",
    estudo: "Estudo",
    chuva: "Chuva",
    manha: "Hoje",
    jogando: "Jogo",
    alerta: "PC",
    atualizacao: "Atualização",
    retomar: "Conversa",
    noite: "Amanhã",
    conversa: "Ely"
  }, TOQUE = { treinando: "abrir:academia", treino: "abrir:academia", compromisso: "abrir:hoje", manha: "abrir:hoje", noite: "abrir:hoje", cartoes: "abrir:estudo", jogando: "abrir:pc" }, toqueDoPalco = (o) => TOQUE[o.tipo] ?? o.botoes[0]?.acao ?? "abrir:hoje", MEMORIA_VAZIA = { uso: {}, menos: {}, fixo: null }, CORES_DA_CENA = {
    treino: ["#2FAE77", "#12694A", "#0A342A"],
    estudo: ["#8468D8", "#4F3AA8", "#251D55"],
    chuva: ["#5B86B8", "#34537F", "#1A2945"],
    manha: ["#D98C42", "#A04A5A", "#3F3566"],
    pc: ["#3B7DE0", "#27409A", "#161E4A"],
    noite: ["#4B4A8F", "#26264F", "#101126"],
    dia: ["#2C97A6", "#17596B", "#0D2B3B"]
  }, LUZ_DA_CENA = {
    treino: "#7FE3AE",
    estudo: "#CFC1FF",
    chuva: "#B4D6F8",
    manha: "#FFD0A3",
    pc: "#A9C2EE",
    noite: "#C3C6FF",
    dia: "#FFD98A"
  }, MIN = 6e4, HORA = 60 * MIN, DIA = 24 * HORA, plural = (n, um, muitos) => `${n} ${n === 1 ? um : muitos}`, hhmm = (ms) => {
    let d = new Date(ms);
    return `${d.getHours()}h${d.getMinutes() ? String(d.getMinutes()).padStart(2, "0") : ""}`;
  }, meiaNoite = (ms) => new Date(ms).setHours(0, 0, 0, 0);
  function duracao(ms) {
    let m = Math.max(1, Math.round(ms / MIN));
    return (m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ""}`).replace(/ /g, " ");
  }
  var cronometro = (ms) => {
    let s = Math.max(0, Math.ceil(ms / 1e3));
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
  };
  function faixaDe(ms) {
    let h = new Date(ms).getHours();
    return h < 5 ? "madrugada" : h < 12 ? "manha" : h < 18 ? "tarde" : "noite";
  }
  var NOME_DA_FAIXA = { madrugada: "de madrugada", manha: "de manhã", tarde: "à tarde", noite: "à noite" }, chave = (t, ms) => `${t}|${faixaDe(ms)}|${[0, 6].includes(new Date(ms).getDay()) ? "f" : "s"}`;
  function horaDaChuva(c) {
    return c?.horas?.find((h) => h.chuva)?.hora ?? null;
  }
  function candidatas(e) {
    let { agora } = e, h = new Date(agora).getHours(), saida = [], por = (c) => {
      c && saida.push(c);
    }, noite = h >= 21 || h < 4, t = e.treinando, resta = t?.descansoAte ? t.descansoAte - agora : 0;
    por(t && {
      tipo: "treinando",
      cena: "treino",
      arte: "corpo",
      parte: t.parte,
      base: 200,
      vivo: !0,
      porque: resta > 0 ? "Descanso" : "Treino em andamento",
      ...resta > 0 ? { grande: cronometro(resta), medida: Math.min(1, resta / 1e3 / Math.max(1, t.descansoTotal ?? 60)) } : { medida: (t.serie - 1) / t.series },
      titulo: t.exercicio,
      detalhe: `Série ${t.serie} de ${t.series}.${t.anterior ? ` Última vez: ${t.anterior}.` : ""}`,
      // Os botões são os do treino inteiro (painelDoTreino), desenhados por cada tela.
      botoes: []
    });
    let fim = meiaNoite(agora) + DIA, perto = [
      ...(e.tarefas ?? []).filter((x) => x.prazo && !x.semHora).map((x) => ({ id: x.id, texto: x.texto, em: x.prazo, tarefa: !0 })),
      ...(e.lembretes ?? []).map((x) => ({ ...x, tarefa: !1 }))
    ].filter((x) => x.em > agora - 2 * HORA && x.em < fim).sort((a, b) => a.em - b.em)[0];
    if (perto) {
      let falta = perto.em - agora;
      por({
        tipo: "compromisso",
        cena: "dia",
        arte: "calendario",
        vivo: falta < 90 * MIN,
        base: falta < 0 ? 72 : falta < 90 * MIN ? 95 - falta / MIN / 5 : 40,
        porque: falta < 0 ? `Passou há ${duracao(-falta)}` : falta < MIN ? "É agora" : `Falta ${duracao(falta)}`,
        // A linha fecha conforme a hora chega: começa 6 horas antes.
        grande: hhmm(perto.em),
        medida: Math.min(1, Math.max(0, 1 - falta / (6 * HORA))),
        ceu: perto.em,
        titulo: perto.texto,
        detalhe: "",
        botoes: [perto.tarefa ? { texto: "Feito", acao: `concluir:${perto.id}` } : { texto: "Ver o dia", acao: "abrir:hoje" }]
      });
    }
    por(e.sessao && {
      tipo: "sessao",
      cena: "estudo",
      arte: "livro",
      base: 60,
      porque: "Você parou no meio",
      medida: e.sessao.feitas / e.sessao.total,
      titulo: e.sessao.titulo,
      detalhe: `Faltam ${e.sessao.total - e.sessao.feitas} de ${e.sessao.total} questões.`,
      botoes: [{ texto: "Continuar", acao: "abrir:sessao" }]
    }), por(!t && e.treino && !e.treino.feito && {
      tipo: "treino",
      cena: "treino",
      arte: "corpo",
      parte: e.treino.parte,
      base: h >= 17 && h < 22 ? 50 : noite ? 18 : 36,
      porque: "O treino da vez",
      titulo: e.treino.nome,
      detalhe: plural(e.treino.exercicios, "exercício", "exercícios"),
      botoes: [{ texto: "Começar", acao: e.treino.id ? `comecar:${e.treino.id}` : "abrir:academia" }]
    });
    let prova = e.prova && e.prova.dias >= 0 && e.prova.dias <= 60 ? ` ${e.prova.nome} ${e.prova.dias === 0 ? "é hoje" : `em ${plural(e.prova.dias, "dia", "dias")}`}.` : "";
    por(!!e.cartoes && {
      tipo: "cartoes",
      cena: "estudo",
      arte: "cartas",
      base: 36 + Math.min(12, e.cartoes / 2),
      porque: "Hora de rever",
      grande: String(e.cartoes),
      trecho: e.primeiroCartao,
      titulo: `${e.cartoes === 1 ? "cartão" : "cartões"} para hoje`,
      detalhe: `Uns ${Math.max(1, Math.round(e.cartoes * 0.4))} min`,
      botoes: [{ texto: "Começar", acao: "abrir:cartoes" }]
    }), por(e.bloco && {
      tipo: "estudo",
      cena: "estudo",
      arte: "livro",
      base: h >= 13 && h < 21 ? 40 : 28,
      porque: "Do seu plano de estudo",
      titulo: e.bloco.titulo,
      detalhe: `${e.bloco.detalhe}${prova}`,
      botoes: [{ texto: "Estudar", acao: "abrir:estudo" }]
    });
    let chove = horaDaChuva(e.clima);
    por(chove !== null && h >= 5 && h < 21 && {
      tipo: "chuva",
      cena: "chuva",
      arte: "chuva",
      base: h < 11 ? 64 : 42,
      porque: "Previsão",
      ceu: agora,
      titulo: chove === h ? "Chove agora" : "Leva o guarda-chuva",
      detalhe: chove === h ? "E deve continuar" : `Chove às ${chove}h`,
      botoes: [{ texto: "Ver previsão", acao: "abrir:clima" }]
    });
    let nHoje = (e.tarefas ?? []).filter((x) => x.prazo && x.prazo < fim).length + (e.lembretes ?? []).filter((x) => x.em < fim).length;
    por(h >= 5 && h < 11 && {
      tipo: "manha",
      cena: "manha",
      arte: "sol",
      base: 44,
      porque: "Começo do dia",
      ceu: agora,
      titulo: nHoje ? `${plural(nHoje, "coisa", "coisas")} para hoje` : "Dia livre pela frente",
      detalhe: perto ? `Primeiro: ${perto.texto}, às ${hhmm(perto.em)}` : "Nada com hora marcada",
      botoes: [{ texto: "Ver o dia", acao: "abrir:hoje" }]
    });
    let cheia = e.pc?.telaCheiaDesde;
    por(e.aparelho === "celular" && !!cheia && {
      tipo: "jogando",
      cena: "pc",
      arte: "pc",
      base: 62,
      porque: "No PC",
      titulo: `Jogando há ${duracao(agora - cheia)}`,
      detalhe: "Os avisos esperam você sair do jogo.",
      botoes: [{ texto: "Ver a tela", acao: "abrir:espelho" }]
    }), por(e.pc?.alerta && {
      tipo: "alerta",
      cena: "pc",
      arte: "pc",
      base: 39,
      porque: "O PC pede atenção",
      titulo: e.pc.alerta.titulo,
      detalhe: e.pc.alerta.detalhe,
      botoes: [{ texto: "Resolver", acao: "abrir:saude" }]
    }), por(!!e.pc?.atualizacao && {
      tipo: "atualizacao",
      cena: "pc",
      arte: "pc",
      base: 34,
      porque: "Baixada e pronta",
      titulo: `ELYSIUM ${e.pc.atualizacao} no PC`,
      detalhe: "Leva menos de um minuto e o app volta sozinho.",
      botoes: [{ texto: "Instalar", acao: "atualizar" }]
    }), por(e.retomar && {
      tipo: "retomar",
      cena: "dia",
      arte: "cartas",
      base: 38,
      porque: "Conversa que ficou aberta",
      titulo: e.retomar.titulo,
      detalhe: "Dá para continuar de onde parou.",
      botoes: [{ texto: "Continuar", acao: `conversa:${e.retomar.conversa}` }]
    });
    let amanhaIni = h < 4 ? meiaNoite(agora) : fim, amanha = (e.tarefas ?? []).filter((x) => x.prazo && x.prazo >= amanhaIni && x.prazo < amanhaIni + DIA).sort((a, b) => a.prazo - b.prazo), primeira = amanha.find((x) => !x.semHora), rendeu = [e.treino?.feito ? "treino" : "", e.questoes ? plural(e.questoes, "questão", "questões") : ""].filter(Boolean).join(" e ");
    return por(noite && {
      tipo: "noite",
      cena: "noite",
      arte: "lua",
      base: 48,
      porque: primeira ? "Amanhã começa às" : "Fim do dia",
      ceu: primeira?.prazo ?? agora,
      ...primeira ? { grande: hhmm(primeira.prazo) } : {},
      titulo: primeira ? primeira.texto : amanha.length ? `${plural(amanha.length, "coisa", "coisas")} para amanhã` : "Amanhã está livre",
      detalhe: rendeu ? `Hoje rendeu: ${rendeu}` : "Bom descanso",
      botoes: [e.pc?.ligado ? { texto: "Desligar o PC", acao: "desligar" } : { texto: "Ver amanhã", acao: "abrir:hoje" }]
    }), por({
      tipo: "conversa",
      cena: noite ? "noite" : h < 11 ? "manha" : "dia",
      arte: noite ? "lua" : "sol",
      base: 4,
      porque: "Agora",
      ceu: agora,
      titulo: "Tudo em dia",
      detalhe: "Nada pedindo sua atenção",
      botoes: [{ texto: "Falar com a Ely", acao: "abrir:chat" }]
    }), saida;
  }
  function pontosDoUso(m, t, agora) {
    let x = m.uso[chave(t, agora)];
    return x ? 30 * (x.u + 0.5) / (x.v + 3) - Math.min(18, x.s * 1.5) : 5;
  }
  function escolherPalco(e, m = MEMORIA_VAZIA) {
    return candidatas(e).filter((c) => c.vivo || c.tipo === m.fixo || (m.menos[c.tipo] ?? 0) <= e.agora).map((c) => ({ c, p: c.base + pontosDoUso(m, c.tipo, e.agora) + (c.tipo === m.fixo ? 150 : 0) })).sort((a, b) => b.p - a.p).slice(0, 3).map(({ c: { base: _b, vivo: _v, ...o } }) => {
      let x = m.uso[chave(o.tipo, e.agora)], costume = x && x.u >= 3 && x.u / x.v >= 0.5 && !["treinando", "compromisso", "jogando", "sessao"].includes(o.tipo);
      return o.tipo === "noite" && o.grande ? o : m.fixo === o.tipo && o.tipo !== "treinando" ? { ...o, porque: "Fixado por você" } : costume ? { ...o, porque: `Você costuma usar ${NOME_DA_FAIXA[faixaDe(e.agora)]}` } : o;
    });
  }
  function manterOrdem(ordem, e, m = MEMORIA_VAZIA) {
    let todas = candidatas(e), fica = ordem.flatMap((t) => {
      let c = todas.find((x) => x.tipo === t);
      return c ? [c.tipo] : [];
    }), agora = escolherPalco(e, m);
    return fica.length ? fica.map((t) => {
      let ja = agora.find((x) => x.tipo === t);
      if (ja) return ja;
      let { base: _b, vivo: _v, ...o } = todas.find((x) => x.tipo === t);
      return o;
    }) : agora;
  }
  function viuPalco(m, t, agora) {
    let k = chave(t, agora), x = m.uso[k] ?? { v: 0, u: 0, s: 0 }, n = { v: x.v + 1, u: x.u, s: x.s + 1 };
    return { ...m, uso: { ...m.uso, [k]: n.v > 40 ? { v: Math.round(n.v / 2), u: Math.round(n.u / 2), s: n.s } : n } };
  }
  function usouPalco(m, t, agora) {
    let k = chave(t, agora), x = m.uso[k] ?? { v: 1, u: 0, s: 0 };
    return { ...m, uso: { ...m.uso, [k]: { v: Math.max(x.v, x.u + 1), u: x.u + 1, s: 0 } } };
  }
  function menosPalco(m, t, agora) {
    return { ...m, menos: { ...m.menos, [t]: agora + 14 * DIA }, fixo: m.fixo === t ? null : m.fixo };
  }
  function fixarPalco(m, t) {
    let { [t]: _fora, ...menos } = m.menos;
    return { ...m, menos, fixo: m.fixo === t ? null : t };
  }
  function lerMemoria(bruto) {
    try {
      let x = JSON.parse(bruto ?? "");
      return { uso: x.uso ?? {}, menos: x.menos ?? {}, fixo: x.fixo ?? null };
    } catch {
      return MEMORIA_VAZIA;
    }
  }
  function linhaDoDia(e) {
    let ini = meiaNoite(e.agora), fim = ini + DIA, itens = [
      ...(e.tarefas ?? []).filter((x) => x.prazo && !x.semHora).map((x) => ({ em: x.prazo, texto: x.texto, area: "hoje" })),
      ...(e.lembretes ?? []).map((x) => ({ em: x.em, texto: x.texto, area: "planos" })),
      ...(e.rotinas ?? []).map((x) => ({ em: x.em, texto: x.nome, area: "pc" }))
    ].filter((x) => x.em >= ini && x.em < fim).sort((a, b) => a.em - b.em), de = Math.min(6 * HORA, ...itens.map((x) => x.em - ini), e.agora - ini), lugar = (ms) => Math.round(4 + 92 * (ms - ini - de) / (DIA - de)), pontos = [];
    for (let i of itens) {
      let x = lugar(i.em), ult = pontos[pontos.length - 1], passou = i.em < e.agora;
      ult && x - ult.x < 20 ? (ult.mais++, ult.passou && !passou && Object.assign(ult, { x, texto: i.texto, hora: hhmm(i.em), area: i.area, passou })) : pontos.push({ x, texto: i.texto, hora: hhmm(i.em), area: i.area, passou, mais: 0 });
    }
    return { agora: lugar(e.agora), pontos, semHora: (e.tarefas ?? []).filter((x) => x.semHora ? x.prazo < fim : !x.prazo).length };
  }
  function agendaDeHoje(e) {
    let ini = meiaNoite(e.agora), fim = ini + DIA;
    return [
      ...(e.tarefas ?? []).filter((x) => x.prazo && !x.semHora).map((x) => ({ id: `t${x.id}`, em: x.prazo, texto: x.texto, area: "hoje" })),
      ...(e.lembretes ?? []).map((x) => ({ id: `l${x.id}`, em: x.em, texto: x.texto, area: "planos" })),
      ...(e.rotinas ?? []).map((x) => ({ id: `r${x.id}`, em: x.em, texto: x.nome, area: "pc" }))
    ].filter((x) => x.em >= ini && x.em < fim).sort((a, b) => a.em - b.em).map((x) => ({ ...x, hora: hhmm(x.em), passou: x.em < e.agora }));
  }
  function fraseDoTopo(e, daEly) {
    if (daEly?.frase && e.agora - daEly.geradoEm < 3 * HORA && faixaDe(daEly.geradoEm) === faixaDe(e.agora)) return daEly.frase;
    let dia = linhaDoDia(e), falta = dia.pontos.filter((p) => !p.passou).reduce((n, p) => n + 1 + p.mais, 0);
    return e.treinando ? "Foco no treino, o resto espera." : falta ? `Ainda ${falta === 1 ? "tem 1 coisa" : `tem ${falta} coisas`} com hora hoje.` : e.treino && !e.treino.feito ? "Nada com hora marcada. Bom dia para treinar." : "Nada com hora marcada para o resto do dia.";
  }

  // ../elysium-m/src/lib/formasDosIcones.ts
  var CORES_DO_ICONE = {
    azul: ["#8CC4FF", "#2C6BDB"],
    roxo: ["#C2A8FF", "#6B43D8"],
    verde: ["#7CE8AE", "#1B965C"],
    vermelho: ["#FF9F92", "#D63A33"],
    laranja: ["#FFC583", "#E56C22"],
    rosa: ["#FFA6D1", "#D03F88"],
    ciano: ["#86E8F2", "#188FA6"],
    grafite: ["#BCC7E2", "#616E97"],
    dourado: ["#FFE391", "#E2931A"]
  };
  var R = (x, y, w, h, r) => `M${x + r} ${y}h${w - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}v${h - 2 * r}a${r} ${r} 0 0 1-${r} ${r}h-${w - 2 * r}a${r} ${r} 0 0 1-${r}-${r}v-${h - 2 * r}a${r} ${r} 0 0 1 ${r}-${r}z`, B = (x, y, r) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0-${2 * r} 0z`, RODA = B(12, 12, 9), CAIXA = R(3.5, 3.5, 17, 17, 5), FOLHA = "M7 2.8h6.6L19 8.2V19a2.2 2.2 0 0 1-2.2 2.2H7A2.2 2.2 0 0 1 4.8 19V5A2.2 2.2 0 0 1 7 2.8z", DOBRA = "M13.4 3v3.6a1.8 1.8 0 0 0 1.8 1.8h3.6", BALAO = "M12 3.3c5 0 9 3.5 9 8s-4 8-9 8c-1.1 0-2.2-.2-3.2-.5L4.3 20.7l1-3.8C3.9 15.5 3 13.5 3 11.3c0-4.5 4-8 9-8z", NUVEM = "M7.2 18.5a4.4 4.4 0 0 1-.6-8.75 5.8 5.8 0 0 1 11.2 1.05 3.9 3.9 0 0 1-.5 7.7z", NUVEM_ALTA = "M7.2 15.5a4.2 4.2 0 0 1-.6-8.35 5.8 5.8 0 0 1 11.2 1.05 3.7 3.7 0 0 1-.5 7.3z", ESTRELA = "M12 2.9l2.7 5.6 6.1.85-4.45 4.25 1.1 6.05L12 16.75 6.55 19.65l1.1-6.05L3.2 9.35l6.1-.85z", CORACAO = "M12 20.3C6 16.3 3 12.9 3 9.2A4.7 4.7 0 0 1 7.7 4.4c1.8 0 3.3.9 4.3 2.4 1-1.5 2.5-2.4 4.3-2.4A4.7 4.7 0 0 1 21 9.2c0 3.7-3 7.1-9 11.1z", SINO = "M12 3a6 6 0 0 1 6 6c0 4.2 1.2 5.8 2.1 6.7.6.6.2 1.7-.7 1.7H4.6c-.9 0-1.3-1.1-.7-1.7C4.8 14.8 6 13.2 6 9a6 6 0 0 1 6-6z", CAMERA = "M5 6.8h2.4l1.25-1.9A1.9 1.9 0 0 1 10.25 4h3.5a1.9 1.9 0 0 1 1.6.9l1.25 1.9H19a2.3 2.3 0 0 1 2.3 2.3v8.6A2.3 2.3 0 0 1 19 20H5a2.3 2.3 0 0 1-2.3-2.3V9.1A2.3 2.3 0 0 1 5 6.8z", CAIXA_DE_SOM = "M11.5 4.9v14.2c0 .85-1 1.3-1.65.75L6.3 16.7H4.3A1.8 1.8 0 0 1 2.5 14.9V9.1a1.8 1.8 0 0 1 1.8-1.8h2l3.55-3.15c.65-.55 1.65-.1 1.65.75z", MIC = R(8.5, 2.5, 7, 12.5, 3.5), PE_DO_MIC = "M5.2 11.5a6.8 6.8 0 0 0 13.6 0M12 18.3v3.2", PILHA = R(2.5, 6.5, 16.5, 11, 3), PASTA = "M5 4.5h4.2c.6 0 1.2.3 1.6.8L12.2 7H19a2.5 2.5 0 0 1 2.5 2.5V17a2.5 2.5 0 0 1-2.5 2.5H5A2.5 2.5 0 0 1 2.5 17V7A2.5 2.5 0 0 1 5 4.5z", PINO = "M12 2.5a7.3 7.3 0 0 1 7.3 7.3c0 4.6-4 8.5-6.3 11-.55.6-1.45.6-2 0-2.3-2.5-6.3-6.4-6.3-11A7.3 7.3 0 0 1 12 2.5z", GOTA = "M12 2.5c3.5 4 6.5 7.3 6.5 11.2a6.5 6.5 0 0 1-13 0C5.5 9.8 8.5 6.5 12 2.5z", LAPIS = "M15.3 4.2a2.5 2.5 0 0 1 3.5 0l1 1a2.5 2.5 0 0 1 0 3.5L9.3 19.2l-5.3 1.3c-.3.1-.6-.2-.5-.5L4.8 14.7z", CADEADO = R(4.5, 10.3, 15, 11, 3.5), OLHO = "M12 5c4.6 0 8 3.1 9.7 6.3a1.5 1.5 0 0 1 0 1.4C20 15.9 16.6 19 12 19s-8-3.1-9.7-6.3a1.5 1.5 0 0 1 0-1.4C4 8.1 7.4 5 12 5z", TELA = R(2.5, 3.5, 19, 13, 3), LUA = "M20.6 14.3A8.7 8.7 0 1 1 9.7 3.4c.6-.2 1.1.45.8 1a6.9 6.9 0 0 0 9.1 9.1c.55-.3 1.2.2 1 .8z", RAIO = "M13.7 2.7 4.7 13.2c-.4.5-.05 1.3.6 1.3h5.5l-.8 6.3c-.1.8.9 1.2 1.4.6l8.2-10.6c.4-.5 0-1.3-.6-1.3h-5.2l1.3-6.2c.15-.8-.9-1.3-1.4-.6z", RAIOS = "M12 2v1.8M12 20.2V22M2 12h1.8M20.2 12H22M4.9 4.9l1.3 1.3M17.8 17.8l1.3 1.3M4.9 19.1l1.3-1.3M17.8 6.2l1.3-1.3", RISCO = "M3.5 3.5l17 17", JOINHA = "M8.3 10.5l3.4-7c.2-.4.6-.7 1.1-.6 1.4.2 2.3 1.5 2 2.9l-.7 3.2h4.7a2.3 2.3 0 0 1 2.2 2.9l-1.7 6.5a2.3 2.3 0 0 1-2.2 1.7H8.3z", PLAY = "M7.5 4.7v14.6c0 .9 1 1.45 1.75.95l11-7.3a1.15 1.15 0 0 0 0-1.9l-11-7.3A1.15 1.15 0 0 0 7.5 4.7z", PULO = "M5 5.7v12.6c0 .9 1 1.4 1.7.9l9-6.3a1.1 1.1 0 0 0 0-1.8l-9-6.3C6 4.3 5 4.8 5 5.7z", VOLTA_PULO = "M19 5.7v12.6c0 .9-1 1.4-1.7.9l-9-6.3a1.1 1.1 0 0 1 0-1.8l9-6.3c.7-.5 1.7 0 1.7.9z", ENGRENAGEM = "M10.3 3.3a1.75 1.75 0 0 1 3.4 0l.3 1.3 1.6.7 1.2-.7a1.75 1.75 0 0 1 2.4 2.4l-.7 1.2.7 1.6 1.3.3a1.75 1.75 0 0 1 0 3.4l-1.3.3-.7 1.6.7 1.2a1.75 1.75 0 0 1-2.4 2.4l-1.2-.7-1.6.7-.3 1.3a1.75 1.75 0 0 1-3.4 0L10 19l-1.6-.7-1.2.7a1.75 1.75 0 0 1-2.4-2.4l.7-1.2-.7-1.6-1.3-.3a1.75 1.75 0 0 1 0-3.4l1.3-.3.7-1.6-.7-1.2a1.75 1.75 0 0 1 2.4-2.4l1.2.7 1.6-.7z", FORMAS = {
    // Controles: sempre na cor do texto.
    x: { h: "M6 6l12 12M18 6L6 18" },
    check: { h: "M4.5 12.8l5 5L19.5 7" },
    plus: { h: "M12 4.5v15M4.5 12h15" },
    minus: { h: "M4.5 12h15" },
    "chevron-down": { h: "M6 9.3l6 6 6-6" },
    "chevron-up": { h: "M6 14.7l6-6 6 6" },
    "chevron-left": { h: "M14.7 6l-6 6 6 6" },
    "chevron-right": { h: "M9.3 6l6 6-6 6" },
    "chevrons-down": { h: "M6.5 6.5l5.5 5 5.5-5M6.5 12.8l5.5 5 5.5-5" },
    "chevrons-up": { h: "M6.5 17.5l5.5-5 5.5 5M6.5 11.2l5.5-5 5.5 5" },
    "arrow-up": { h: "M12 19.5v-15M5.5 11L12 4.5 18.5 11" },
    "arrow-down": { h: "M12 4.5v15M5.5 13l6.5 6.5 6.5-6.5" },
    "arrow-left": { h: "M19.5 12h-15M11 5.5L4.5 12l6.5 6.5" },
    "arrow-right": { h: "M4.5 12h15M13 5.5l6.5 6.5-6.5 6.5" },
    "arrow-up-right": { h: "M6.5 17.5l11-11M8.5 6.5h9v9" },
    "corner-down-left": { h: "M19.5 4.5v6a4 4 0 0 1-4 4h-11M9 9.5l-5 5 5 5" },
    "corner-up-left": { h: "M19.5 19.5v-6a4 4 0 0 0-4-4h-11M9 14.5l-5-5 5-5" },
    menu: { h: "M4 6.5h16M4 12h16M4 17.5h10" },
    "more-horizontal": { p: B(5, 12, 2) + B(12, 12, 2) + B(19, 12, 2) },
    "more-vertical": { p: B(12, 5, 2) + B(12, 12, 2) + B(12, 19, 2) },
    grip: { p: [5, 12, 19].map((y) => B(9, y, 1.6) + B(15, y, 1.6)).join("") },
    "maximize-2": { h: "M14.5 4H20v5.5M9.5 20H4v-5.5M20 4l-6.5 6.5M4 20l6.5-6.5" },
    "minimize-2": { h: "M19.5 10H14V4.5M4.5 14H10v5.5M14 10l6.5-6.5M10 14l-6.5 6.5" },
    move: { h: "M12 3v18M3 12h18M9.5 5.5L12 3l2.5 2.5M9.5 18.5L12 21l2.5-2.5M5.5 9.5L3 12l2.5 2.5M18.5 9.5L21 12l-2.5 2.5" },
    "refresh-cw": { h: "M20 4.5v5h-5M4 19.5v-5h5M5 9.5a7.5 7.5 0 0 1 12.5-2.8L20 9.5M19 14.5a7.5 7.5 0 0 1-12.5 2.8L4 14.5" },
    "rotate-cw": { h: "M20 4v5.5h-5.5M19.3 9.5a8 8 0 1 0 .5 4.5" },
    "rotate-ccw": { h: "M4 4v5.5h5.5M4.7 9.5a8 8 0 1 1-.5 4.5" },
    repeat: { h: "M16.5 2.5l3.5 3.5-3.5 3.5M4 11.5V10a4 4 0 0 1 4-4h12M7.5 21.5L4 18l3.5-3.5M20 12.5V14a4 4 0 0 1-4 4H4" },
    "repeat-1": { h: "M16.5 2.5l3.5 3.5-3.5 3.5M4 11.5V10a4 4 0 0 1 4-4h12M7.5 21.5L4 18l3.5-3.5M20 12.5V14a4 4 0 0 1-4 4H4M11 10.5l1.3-.8v4.8" },
    shuffle: { h: "M16.5 3.5H20.5v4M20.5 3.5L4 20M16.5 20.5h4v-4M14.8 14.8l5.7 5.7M4 4l5 5" },
    "external-link": { h: "M14.5 3.5h6v6M20.5 3.5l-9 9M18.5 14v4a2.5 2.5 0 0 1-2.5 2.5H6A2.5 2.5 0 0 1 3.5 18V8A2.5 2.5 0 0 1 6 5.5h4" },
    play: { p: PLAY },
    pause: { p: R(5.5, 4, 4.7, 16, 1.8) + R(13.8, 4, 4.7, 16, 1.8) },
    "skip-forward": { p: PULO + R(17.3, 4.8, 2.7, 14.4, 1.3) },
    "skip-back": { p: VOLTA_PULO + R(4, 4.8, 2.7, 14.4, 1.3) },
    "fast-forward": { p: "M3 6.6v10.8c0 .8.9 1.25 1.55.8l7.5-5.4a1 1 0 0 0 0-1.6l-7.5-5.4C3.9 5.35 3 5.8 3 6.6zM12.7 6.6v10.8c0 .8.9 1.25 1.55.8l7.5-5.4a1 1 0 0 0 0-1.6l-7.5-5.4c-.65-.45-1.55 0-1.55.8z" },
    bold: { h: "M7 4.5h6a3.7 3.7 0 0 1 0 7.5H7zM7 12h7a3.8 3.8 0 0 1 0 7.5H7z" },
    italic: { h: "M10 4.5h8M6 19.5h8M14.5 4.5l-5 15" },
    underline: { h: "M6.5 4v7a5.5 5.5 0 0 0 11 0V4M5 20.5h14" },
    type: { h: "M4.5 7.5V4.5h15v3M12 4.5v15M8.5 19.5h7" },
    loader: { h: "M12 2.5v4M12 17.5v4M2.5 12h4M17.5 12h4M5.3 5.3l2.8 2.8M15.9 15.9l2.8 2.8M5.3 18.7l2.8-2.8M15.9 8.1l2.8-2.8" },
    percent: { h: `M18.5 5.5l-13 13${B(7, 7, 2.5)}${B(17, 17, 2.5)}` },
    // Lugares do app e aparelhos.
    home: { cor: "laranja", c: "M10.5 3.3a2.4 2.4 0 0 1 3 0l6 4.9a2.6 2.6 0 0 1 1 2v8.3a2.5 2.5 0 0 1-2.5 2.5H6a2.5 2.5 0 0 1-2.5-2.5v-8.3c0-.8.4-1.5 1-2z", d: "M9.3 21v-5a2.7 2.7 0 0 1 5.4 0v5" },
    "message-circle": { cor: "roxo", c: BALAO, p: B(8, 11.4, 1.2) + B(12, 11.4, 1.2) + B(16, 11.4, 1.2) },
    "message-square": { cor: "roxo", c: "M6 3.5h12A3.5 3.5 0 0 1 21.5 7v7a3.5 3.5 0 0 1-3.5 3.5h-6.5L7 21v-3.5H6A3.5 3.5 0 0 1 2.5 14V7A3.5 3.5 0 0 1 6 3.5z", d: "M7.5 8.5h9M7.5 12.5h5.5" },
    monitor: { cor: "azul", c: TELA, h: "M8 20.7h8M12 16.5v4", d: "M6.3 7.2h4.5" },
    tv: { cor: "azul", c: R(2.5, 7, 19, 13.5, 3.5), h: "M7.5 2.5L12 7l4.5-4.5", d: "M6.3 11h4.5" },
    smartphone: { cor: "roxo", c: R(6, 2.2, 12, 19.6, 3.2), d: "M10.3 18.5h3.4" },
    settings: { cor: "grafite", c: ENGRENAGEM, p: B(12, 12, 2.7) },
    sliders: { cor: "grafite", h: "M5 3.5v8M5 17.5v3M12 3.5v2M12 11.5v9M19 3.5v7M19 16.5v4", c: B(5, 14.5, 2.7) + B(12, 8.5, 2.7) + B(19, 13.5, 2.7) },
    inbox: { cor: "azul", c: "M7.3 4h9.4c1 0 1.8.6 2.2 1.4l2.4 5.8c.1.3.2.6.2 1V17.5a2.5 2.5 0 0 1-2.5 2.5H5a2.5 2.5 0 0 1-2.5-2.5v-5.3c0-.4.1-.7.2-1l2.4-5.8C5.5 4.6 6.3 4 7.3 4z", d: "M3 12.5h4.7l1.6 2.7h5.4l1.6-2.7H21" },
    grid: { cor: "azul", c: R(3, 3, 8, 8, 2.5) + R(13, 13, 8, 8, 2.5), t: R(13, 3, 8, 8, 2.5) + R(3, 13, 8, 8, 2.5) },
    layout: { cor: "azul", c: CAIXA, d: "M3.8 9h16.4M9.5 9.3v11" },
    layers: { cor: "verde", c: "M10.9 2.9a2.4 2.4 0 0 1 2.2 0l7.3 3.8c.8.4.8 1.6 0 2l-7.3 3.8a2.4 2.4 0 0 1-2.2 0L3.6 8.7c-.8-.4-.8-1.6 0-2z", h: "M3.5 12.5l7.5 3.8c.6.3 1.4.3 2 0l7.5-3.8M3.5 16.7l7.5 3.8c.6.3 1.4.3 2 0l7.5-3.8" },
    search: { cor: "azul", c: B(10.5, 10.5, 7), h: "M15.8 15.8l5 5", d: "M7 10a3.6 3.6 0 0 1 3-3" },
    bell: { cor: "dourado", c: SINO, h: "M9.8 20.5a2.5 2.5 0 0 0 4.4 0" },
    "bell-off": { cor: "grafite", c: SINO, h: "M9.8 20.5a2.5 2.5 0 0 0 4.4 0", r: !0 },
    user: { cor: "roxo", c: B(12, 7.5, 4.5), t: "M12 14c4.6 0 8 2.3 8.5 5.3.2 1-.6 1.9-1.7 1.9H5.2c-1.1 0-1.9-.9-1.7-1.9C4 16.3 7.4 14 12 14z" },
    users: { cor: "roxo", c: B(9, 8, 4) + "M9 14.2c3.9 0 6.7 2 7 4.9.1.9-.6 1.6-1.5 1.6h-11c-.9 0-1.6-.7-1.5-1.6.3-2.9 3.1-4.9 7-4.9z", h: "M15.8 4.5a3.7 3.7 0 0 1 0 7M18 14.7c2.2.7 3.7 2.2 4 4.4" },
    calendar: { cor: "vermelho", c: R(3, 4.5, 18, 16.5, 4), h: "M8 2.5V6M16 2.5V6", d: "M3.5 10h17", p: B(8, 14, 1.2) + B(12, 14, 1.2) + B(16, 14, 1.2) + B(8, 17.5, 1.2) },
    clock: { cor: "laranja", c: RODA, d: "M12 7v5.3l3.4 2" },
    book: { cor: "azul", c: "M7.5 2.8h10.5A1.5 1.5 0 0 1 19.5 4.3v15.4a1.5 1.5 0 0 1-1.5 1.5H7.5a3 3 0 0 1-3-3V5.8a3 3 0 0 1 3-3z", d: "M4.8 18a2.8 2.8 0 0 1 2.7-2h11.8M9 7h6" },
    "book-open": { cor: "azul", c: "M12 6.3C10.3 5 8 4.3 4.3 4.2A1.7 1.7 0 0 0 2.5 6v11.3c0 1 .8 1.7 1.7 1.7 3.5.1 6 .7 7.8 2 1.8-1.3 4.3-1.9 7.8-2 .9 0 1.7-.7 1.7-1.7V6a1.7 1.7 0 0 0-1.8-1.8C16 4.3 13.7 5 12 6.3z", d: "M12 6.8v13.7" },
    graduation: { cor: "azul", c: "M11 4.1a2.4 2.4 0 0 1 2 0l8.2 3.7c.9.4.9 1.6 0 2L13 13.5a2.4 2.4 0 0 1-2 0L2.8 9.8c-.9-.4-.9-1.6 0-2z", t: "M6.3 13l4.2 1.9c1 .4 2 .4 3 0l4.2-1.9v3.6c0 1.8-2.7 3.2-5.7 3.2s-5.7-1.4-5.7-3.2z", h: "M21.3 10v5.5" },
    activity: { cor: "verde", c: CAIXA, d: "M6.3 12.3h2.4l2-5 2.8 9.4 2-4.4h2.2" },
    "bar-chart-2": { cor: "verde", c: R(3, 12, 5, 9, 1.8) + R(9.5, 3, 5, 18, 1.8), t: R(16, 8, 5, 13, 1.8) },
    "trending-up": { cor: "verde", h: "M15 6.5h6v6M21 6.5l-7.5 7.5-4-4L3 16.5" },
    award: { cor: "dourado", c: B(12, 8.7, 6.2), t: "M8.3 15.3L7 21c-.1.5.4.9.9.6l4.1-2.3 4.1 2.3c.5.3 1-.1.9-.6l-1.3-5.7a7.7 7.7 0 0 1-7.4 0z", d: "M9.6 8.9l1.7 1.7 3.2-3.5" },
    target: { cor: "vermelho", c: RODA, d: B(12, 12, 4.7), p: B(12, 12, 1.7) },
    flag: { cor: "vermelho", c: "M5 4.5c3-1.7 5.5-1.2 8 0 2 1 3.9 1.2 6 .4.5-.2 1 .1 1 .7v7.9c0 .4-.2.7-.6.9-2.6 1-4.7.8-7-.3-2.3-1.1-4.7-1.3-7.4-.1z", h: "M5 3v18.5" },
    compass: { cor: "vermelho", c: RODA, p: "M15.9 7.3l-5.2 2.2a2.2 2.2 0 0 0-1.2 1.2l-2.2 5.2c-.2.5.3 1 .8.8l5.2-2.2a2.2 2.2 0 0 0 1.2-1.2l2.2-5.2c.2-.5-.3-1-.8-.8z" },
    // Som, música e vídeo.
    music: { cor: "laranja", c: B(6.5, 17.5, 3.5) + B(17.5, 15.5, 3.5), h: "M10 17.5V6.2c0-.7.5-1.3 1.2-1.5l8.3-1.9c.8-.2 1.5.4 1.5 1.2v11.5M10 9.5l11-2.6" },
    headphones: { cor: "laranja", c: R(2.5, 13, 5.5, 8, 2.5) + R(16, 13, 5.5, 8, 2.5), h: "M4 13.5V12a8 8 0 0 1 16 0v1.5" },
    disc: { cor: "laranja", c: RODA, p: B(12, 12, 2.2), d: "M6.5 11.5A5.7 5.7 0 0 1 11.5 6.5" },
    radio: { cor: "laranja", c: B(12, 12, 3), h: "M7.8 16.2a6 6 0 0 1 0-8.4M16.2 7.8a6 6 0 0 1 0 8.4M4.8 19.2a10.2 10.2 0 0 1 0-14.4M19.2 4.8a10.2 10.2 0 0 1 0 14.4" },
    speaker: { cor: "laranja", c: R(5, 2.5, 14, 19, 3.5), d: B(12, 14.5, 3.7), p: B(12, 6.5, 1.3) },
    "volume-1": { cor: "verde", c: CAIXA_DE_SOM, h: "M15.3 9a4.3 4.3 0 0 1 0 6" },
    "volume-2": { cor: "verde", c: CAIXA_DE_SOM, h: "M15.3 9a4.3 4.3 0 0 1 0 6M18.2 6.2a8.3 8.3 0 0 1 0 11.6" },
    "volume-x": { cor: "grafite", c: CAIXA_DE_SOM, h: "M15.5 9.5l5 5M20.5 9.5l-5 5" },
    mic: { cor: "vermelho", c: MIC, h: PE_DO_MIC },
    "mic-off": { cor: "grafite", c: MIC, h: PE_DO_MIC, r: !0 },
    video: { cor: "vermelho", c: R(2, 5.5, 13.5, 13, 3.5), t: "M17 10.2l3.7-2.5c.55-.35 1.3 0 1.3.65v7.3c0 .65-.75 1-1.3.65L17 13.8z" },
    youtube: { cor: "vermelho", c: R(2, 5, 20, 14, 4.5), p: "M10 9.2v5.6c0 .4.4.6.7.4l4.6-2.8a.5.5 0 0 0 0-.8l-4.6-2.8c-.3-.2-.7 0-.7.4z" },
    film: { cor: "laranja", c: CAIXA, d: "M8 3.8v16.4M16 3.8v16.4M3.8 12h16.4M4 8h4M4 16h4M16 8h4M16 16h4" },
    camera: { cor: "roxo", c: CAMERA, d: B(12, 13, 3.8) },
    "camera-off": { cor: "grafite", c: CAMERA, d: B(12, 13, 3.8), r: !0 },
    image: { cor: "roxo", c: CAIXA, d: "M4 16.5l4-4a1.8 1.8 0 0 1 2.5 0L18 20M14.5 16l1.7-1.7a1.8 1.8 0 0 1 2.5 0l1.5 1.5", p: B(15, 8.5, 1.7) },
    "pause-circle": { cor: "verde", c: RODA, d: "M9.7 8.5v7M14.3 8.5v7" },
    square: { c: R(5, 5, 14, 14, 4) },
    circle: { c: B(12, 12, 8.5) },
    // Computador.
    cpu: { cor: "verde", c: R(5, 5, 14, 14, 3.5), d: R(9.3, 9.3, 5.4, 5.4, 1.3), h: "M9 2v2.5M15 2v2.5M9 19.5V22M15 19.5V22M2 9h2.5M2 15h2.5M19.5 9H22M19.5 15H22" },
    "hard-drive": { cor: "azul", c: "M7 4.5h10c1 0 1.9.6 2.3 1.5l2 5c.1.3.2.7.2 1v5A2.5 2.5 0 0 1 19 19.5H5A2.5 2.5 0 0 1 2.5 17v-5c0-.3.1-.7.2-1l2-5C5.1 5.1 6 4.5 7 4.5z", d: "M3 12.5h18", p: B(6.8, 16, 1.2) + B(10.5, 16, 1.2) },
    server: { cor: "azul", c: R(2.5, 3, 19, 8, 2.5), t: R(2.5, 13, 19, 8, 2.5), p: B(6.5, 7, 1.2) + B(6.5, 17, 1.2), d: "M12 7h5.5M12 17h5.5" },
    terminal: { cor: "grafite", c: R(2.5, 3.5, 19, 17, 4), d: "M7 9l3 3-3 3M12.5 15.5h4.5" },
    code: { cor: "azul", h: "M8 6.5L2.5 12 8 17.5M16 6.5l5.5 5.5-5.5 5.5M13.7 4.5l-3.4 15" },
    command: { cor: "grafite", c: R(8.7, 8.7, 6.6, 6.6, 0.5), h: "M8.7 8.7H6.2a2.7 2.7 0 1 1 2.5-2.5zM15.3 8.7V6.2a2.7 2.7 0 1 1 2.5 2.5zM15.3 15.3h2.5a2.7 2.7 0 1 1-2.5 2.5zM8.7 15.3v2.5a2.7 2.7 0 1 1-2.5-2.5z" },
    "mouse-pointer": { cor: "azul", c: "M4.2 3.2l15.3 6.2c.8.3.75 1.5-.1 1.7l-6.3 1.7a1.3 1.3 0 0 0-.9.9l-1.7 6.3c-.2.85-1.4.9-1.7.1L3 4.4c-.3-.75.45-1.5 1.2-1.2z", h: "M14.5 14.5l6 6" },
    mouse: { cor: "azul", c: R(5.5, 2.5, 13, 19, 6.5), d: "M12 6.5v3.5" },
    battery: { cor: "verde", c: PILHA, h: "M21.8 10.3v3.4", p: R(5, 9, 4, 6, 1.2) },
    "battery-charging": { cor: "verde", c: PILHA, h: "M21.8 10.3v3.4", p: "M11.6 8l-4 4.7c-.2.3 0 .7.35.7h2.4l-.6 2.9c-.05.4.45.6.7.3l3.6-4.6c.2-.3 0-.7-.35-.7h-2.2l.85-3c.1-.4-.45-.7-.75-.3z" },
    plug: { cor: "verde", c: "M6 8h12v3.5a6 6 0 0 1-12 0z", h: "M9 2.5V8M15 2.5V8M12 17.5v4" },
    power: { cor: "vermelho", h: "M12 2.5v8.5M17.7 6.3a8 8 0 1 1-11.4 0" },
    zap: { cor: "dourado", c: RAIO },
    wifi: { cor: "azul", h: "M2.5 9a14 14 0 0 1 19 0M5.8 12.8a9.2 9.2 0 0 1 12.4 0M9 16.5a4.5 4.5 0 0 1 6 0", c: B(12, 19.7, 1.3) },
    "wifi-off": { cor: "grafite", h: "M2.5 9a14 14 0 0 1 4.5-2.7M11.5 5.2a14 14 0 0 1 10 3.8M5.8 12.8a9.2 9.2 0 0 1 4-2.2M15.5 11.3a9 9 0 0 1 2.7 1.5M9 16.5a4.5 4.5 0 0 1 6 0", r: !0, c: B(12, 19.7, 1.3) },
    thermometer: { cor: "vermelho", c: "M12 2.5a3 3 0 0 1 3 3v8.2a4.7 4.7 0 1 1-6 0V5.5a3 3 0 0 1 3-3z", d: "M12 8v7", p: B(12, 17.3, 1.9) },
    tool: { cor: "grafite", c: "M14.5 3.3a5.6 5.6 0 0 1 2.6-.3c.5 0 .7.6.3 1l-2.4 2.4.3 2.3 2.3.3L20 6.6c.4-.4 1-.2 1 .3a5.7 5.7 0 0 1-7.6 6l-6.6 6.7a2.4 2.4 0 0 1-3.4-3.4l6.7-6.6a5.7 5.7 0 0 1 4.4-6.3z" },
    // Arquivos e escrita.
    file: { cor: "azul", c: FOLHA, d: DOBRA },
    "file-text": { cor: "azul", c: FOLHA, d: DOBRA + "M8.5 13h7M8.5 17h4.5" },
    folder: { cor: "dourado", c: PASTA, d: "M3 11h18" },
    archive: { cor: "laranja", c: "M4 9h16v9a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 18z", t: R(2.5, 3.5, 19, 5.5, 1.8), d: "M10 13h4" },
    box: { cor: "laranja", c: "M10.8 2.8a2.4 2.4 0 0 1 2.4 0l6.6 3.8c.7.4 1.2 1.2 1.2 2v6.8c0 .8-.5 1.6-1.2 2l-6.6 3.8a2.4 2.4 0 0 1-2.4 0l-6.6-3.8a2.4 2.4 0 0 1-1.2-2V8.6c0-.8.5-1.6 1.2-2z", d: "M3.7 7.7l8.3 4.7 8.3-4.7M12 12.4v8.8" },
    save: { cor: "azul", c: "M6 3h9.5c.7 0 1.3.3 1.8.7l3 3c.4.5.7 1.1.7 1.8V18a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3z", d: "M7.5 21v-6.5h9V21M8 3.3v4.2h6" },
    copy: { cor: "laranja", c: R(8.5, 8.5, 12.5, 12.5, 3.2), h: "M5.5 15.5A2.5 2.5 0 0 1 3 13V6a3 3 0 0 1 3-3h7a2.5 2.5 0 0 1 2.5 2.5" },
    clipboard: { cor: "rosa", c: "M8 4.5H7a2.7 2.7 0 0 0-2.7 2.7v11.3A2.7 2.7 0 0 0 7 21.2h10a2.7 2.7 0 0 0 2.7-2.7V7.2A2.7 2.7 0 0 0 17 4.5h-1a2 2 0 0 1-2 2h-4a2 2 0 0 1-2-2z", t: R(8, 2.3, 8, 4.4, 1.8), d: "M8.5 12h7M8.5 16h4.5" },
    paperclip: { cor: "grafite", h: "M20.5 11.5l-8.3 8.3a5.2 5.2 0 0 1-7.4-7.4l8.6-8.6a3.5 3.5 0 0 1 5 5l-8.5 8.4a1.8 1.8 0 0 1-2.5-2.5l7.6-7.6" },
    "edit-2": { cor: "laranja", c: LAPIS, d: "M13.7 6l4.3 4.3" },
    "edit-3": { cor: "laranja", c: LAPIS, d: "M13.7 6l4.3 4.3", h: "M13.5 20.8h7" },
    feather: { cor: "ciano", c: "M19.7 4.3a5.7 5.7 0 0 0-8 0L6 10v8h8l5.7-5.7a5.7 5.7 0 0 0 0-8z", d: "M15.5 8.5L6.5 17.5M16.5 13.5h-6", h: "M6 18l-3.5 3.5" },
    "trash-2": { cor: "vermelho", c: "M5 7h14l-.9 12a2.5 2.5 0 0 1-2.5 2.3H8.4A2.5 2.5 0 0 1 5.9 19z", h: "M3.3 6.7h17.4M8.5 6.5l.8-2.3c.2-.7.8-1.2 1.6-1.2h2.2c.8 0 1.4.5 1.6 1.2l.8 2.3", d: "M10 11v6M14 11v6" },
    delete: { cor: "vermelho", c: "M9 4.5h9.5A3 3 0 0 1 21.5 7.5v9a3 3 0 0 1-3 3H9c-.8 0-1.5-.3-2-.9l-5-5.8a1.3 1.3 0 0 1 0-1.6l5-5.8c.5-.6 1.2-.9 2-.9z", d: "M11 9.5l5 5M16 9.5l-5 5" },
    bookmark: { cor: "vermelho", c: "M7.5 2.8h9A2.5 2.5 0 0 1 19 5.3v15c0 .8-.9 1.3-1.6.8L12 17.2l-5.4 3.9c-.7.5-1.6 0-1.6-.8v-15a2.5 2.5 0 0 1 2.5-2.5z" },
    tag: { cor: "rosa", c: "M5.5 3h5.8c.7 0 1.3.3 1.8.7l7.2 7.2a2.5 2.5 0 0 1 0 3.5l-5.9 5.9a2.5 2.5 0 0 1-3.5 0l-7.2-7.2A2.5 2.5 0 0 1 3 11.3V5.5A2.5 2.5 0 0 1 5.5 3z", p: B(8, 8, 1.7) },
    list: { cor: "verde", h: "M9.5 6h11M9.5 12h11M9.5 18h7.5", c: B(4.5, 6, 1.7) + B(4.5, 12, 1.7) + B(4.5, 18, 1.7) },
    link: { cor: "azul", h: "M10 14a4.5 4.5 0 0 0 6.4 0l3.3-3.3a4.5 4.5 0 0 0-6.4-6.4L12 5.6M14 10a4.5 4.5 0 0 0-6.4 0l-3.3 3.3a4.5 4.5 0 0 0 6.4 6.4l1.3-1.3" },
    mail: { cor: "azul", c: R(2.5, 4.5, 19, 15, 3.5), d: "M3.5 7.5l7.2 5.2c.8.6 1.8.6 2.6 0l7.2-5.2" },
    send: { cor: "azul", c: "M20 2.9L3.3 8.7c-.9.3-1 1.6-.1 2l6.9 3.2 3.2 6.9c.4.9 1.7.8 2-.1L21.1 4c.3-.7-.4-1.4-1.1-1.1z", d: "M10.3 13.7l4.5-4.5" },
    download: { cor: "verde", c: "M8 3h8v6.5h2.8c.8 0 1.2 1 .6 1.5l-6.5 6.2a1.3 1.3 0 0 1-1.8 0L4.6 11c-.6-.5-.2-1.5.6-1.5H8z", h: "M4 21h16" },
    upload: { cor: "azul", c: "M8 17V10.5H5.2c-.8 0-1.2-1-.6-1.5l6.5-6.2a1.3 1.3 0 0 1 1.8 0L19.4 9c.6.5.2 1.5-.6 1.5H16V17z", h: "M4 21h16" },
    share: { cor: "azul", c: "M8 9H6.5A2.5 2.5 0 0 0 4 11.5v7A2.5 2.5 0 0 0 6.5 21h11a2.5 2.5 0 0 0 2.5-2.5v-7A2.5 2.5 0 0 0 17.5 9H16z", h: "M12 14.5v-12M8 6l4-4 4 4" },
    "share-2": { cor: "azul", c: B(18, 5.5, 3.2) + B(6, 12, 3.2) + B(18, 18.5, 3.2), h: "M8.9 10.5l6.2-3.4M8.9 13.5l6.2 3.4" },
    "log-out": { cor: "vermelho", c: "M6 3h6.5A2.5 2.5 0 0 1 15 5.5v13a2.5 2.5 0 0 1-2.5 2.5H6a2.5 2.5 0 0 1-2.5-2.5v-13A2.5 2.5 0 0 1 6 3z", h: "M10 12h11.5M18 8.5l3.5 3.5-3.5 3.5" },
    // Avisos e estado.
    info: { cor: "azul", c: RODA, d: "M12 11.3v5", p: B(12, 7.8, 1.2) },
    "help-circle": { cor: "azul", c: RODA, d: "M9.4 9.3a2.7 2.7 0 0 1 5.2.9c0 1.8-2.6 2.2-2.6 3.8", p: B(12, 16.9, 1.2) },
    "alert-circle": { cor: "vermelho", c: RODA, d: "M12 7.3v5.5", p: B(12, 16.3, 1.2) },
    "alert-triangle": { cor: "dourado", c: "M10 4.2a2.3 2.3 0 0 1 4 0l7.7 13.5a2.3 2.3 0 0 1-2 3.5H4.3a2.3 2.3 0 0 1-2-3.5z", d: "M12 9v5", p: B(12, 17.5, 1.2) },
    "check-circle": { cor: "verde", c: RODA, d: "M8 12.3l2.8 2.8L16 9.5" },
    "x-circle": { cor: "vermelho", c: RODA, d: "M9 9l6 6M15 9l-6 6" },
    "plus-circle": { cor: "verde", c: RODA, d: "M12 8v8M8 12h8" },
    "minus-circle": { cor: "vermelho", c: RODA, d: "M8 12h8" },
    "check-square": { cor: "verde", c: CAIXA, d: "M8 12.3l2.8 2.8L16 9.5" },
    "minus-square": { cor: "grafite", c: CAIXA, d: "M8 12h8" },
    lock: { cor: "azul", c: CADEADO, h: "M7.8 10V7.2a4.2 4.2 0 0 1 8.4 0V10", d: "M12 14.5v2.5" },
    unlock: { cor: "verde", c: CADEADO, h: "M7.8 10V7.2a4.2 4.2 0 0 1 8.2-1.4", d: "M12 14.5v2.5" },
    key: { cor: "dourado", c: B(7.5, 15.5, 5), h: "M11.2 11.8L20.5 2.5M16 7l3 3M18.5 4.5l2 2", p: B(7.5, 15.5, 1.5) },
    shield: { cor: "verde", c: "M11.2 2.6a2.3 2.3 0 0 1 1.6 0l6.2 2.3c.9.3 1.5 1.2 1.5 2.1v4.7c0 4.7-3 8.2-7.6 9.9-.6.2-1.2.2-1.8 0-4.6-1.7-7.6-5.2-7.6-9.9V7c0-.9.6-1.8 1.5-2.1z", d: "M8.5 11.8l2.5 2.5 4.5-4.8" },
    eye: { cor: "ciano", c: OLHO, p: B(12, 12, 3) },
    "eye-off": { cor: "grafite", c: OLHO, p: B(12, 12, 3), r: !0 },
    gamepad: { cor: "rosa", c: "M8 5.8h8a6.2 6.2 0 0 1 6.05 4.9l.95 4.7a3.15 3.15 0 0 1-5.55 2.6L15.7 15.9H8.3L6.55 18A3.15 3.15 0 0 1 1 15.4l.95-4.7A6.2 6.2 0 0 1 8 5.8z", d: "M8 8.7v4.2M5.9 10.8h4.2", p: B(15.2, 12.2, 1.25) + B(17.8, 9.5, 1.25) },
    gift: { cor: "rosa", c: R(2.8, 7.4, 18.4, 5, 1.9), t: R(4.4, 11.4, 15.2, 9.8, 2.6), h: "M12 7.2C9.4 7.2 6.9 6.2 6.9 4.4c0-1.1.9-1.8 1.9-1.8 1.9 0 3.2 2.4 3.2 4.6M12 7.2c2.6 0 5.1-1 5.1-2.8 0-1.1-.9-1.8-1.9-1.8-1.9 0-3.2 2.4-3.2 4.6", d: "M12 7.8v13" },
    star: { cor: "dourado", c: ESTRELA },
    heart: { cor: "rosa", c: CORACAO },
    "thumbs-up": { cor: "azul", c: JOINHA, t: R(2.5, 10.5, 4.3, 9.6, 1.5) },
    "thumbs-down": { cor: "vermelho", c: "M15.7 13.5l-3.4 7c-.2.4-.6.7-1.1.6-1.4-.2-2.3-1.5-2-2.9l.7-3.2H5.2A2.3 2.3 0 0 1 3 12.1l1.7-6.5a2.3 2.3 0 0 1 2.2-1.7h8.8z", t: R(17.2, 3.9, 4.3, 9.6, 1.5) },
    sparkles: { cor: "roxo", c: "M10 4.3c.3-.9 1.5-.9 1.8 0l1.3 3.7c.3.9 1 1.6 1.9 1.9l3.7 1.3c.9.3.9 1.5 0 1.8L15 14.3c-.9.3-1.6 1-1.9 1.9l-1.3 3.7c-.3.9-1.5.9-1.8 0l-1.3-3.7c-.3-.9-1-1.6-1.9-1.9L3.1 13c-.9-.3-.9-1.5 0-1.8l3.7-1.3c.9-.3 1.6-1 1.9-1.9z", h: "M19 2.5v4M17 4.5h4" },
    bulb: { cor: "dourado", c: "M12 2.5a6.8 6.8 0 0 1 4.2 12.1c-.7.6-1.2 1.4-1.2 2.3v.1H9v-.1c0-.9-.5-1.7-1.2-2.3A6.8 6.8 0 0 1 12 2.5z", h: "M9.5 20.8h5", d: "M9 8.7A3.3 3.3 0 0 1 11.7 6" },
    "phone-call": { cor: "verde", c: "M7.3 3l1.8 3.7c.3.6.2 1.3-.3 1.8L7.3 10c1.2 2.6 4 5.4 6.7 6.7l1.5-1.5c.5-.5 1.2-.6 1.8-.3l3.7 1.8c.7.3 1 1 .8 1.7-.5 1.7-1.9 3-3.9 2.8C10.3 20.5 3.5 13.7 2.8 6.1c-.2-2 1.1-3.4 2.8-3.9.7-.2 1.4.1 1.7.8z", h: "M14.5 6a4.5 4.5 0 0 1 3.5 3.5M15 2.5A8.3 8.3 0 0 1 21.5 9" },
    // Tempo, lugar e o resto da vida.
    sun: { cor: "dourado", c: B(12, 12, 4.7), h: RAIOS },
    moon: { cor: "roxo", c: LUA },
    cloud: { cor: "azul", c: NUVEM },
    "cloud-off": { cor: "grafite", c: NUVEM, r: !0 },
    "cloud-rain": { cor: "azul", c: NUVEM_ALTA, h: "M8.5 18.5l-1 2.5M12.5 18.5l-1 2.5M16.5 18.5l-1 2.5" },
    "cloud-lightning": { cor: "dourado", c: NUVEM_ALTA, h: "M12.7 12l-2.5 4.5h4l-2.5 4.5" },
    "cloud-snow": { cor: "ciano", c: NUVEM_ALTA, h: "M8 19h.01M12 21h.01M16 19h.01" },
    "cloud-fog": { cor: "grafite", c: NUVEM_ALTA, h: "M4.5 18.5h15M7.5 21.5h9" },
    "download-cloud": { cor: "verde", c: NUVEM_ALTA, h: "M12 12v9M8.5 17.7L12 21.2l3.5-3.5" },
    "upload-cloud": { cor: "azul", c: NUVEM_ALTA, h: "M12 21.5v-9M8.5 15.8l3.5-3.5 3.5 3.5" },
    droplet: { cor: "azul", c: GOTA, d: "M8.7 13.5a3.3 3.3 0 0 0 2.3 3.2" },
    wind: { cor: "ciano", h: "M2.5 8.5h9.7a2.9 2.9 0 1 0-2.7-4M2.5 12.5H18a3 3 0 1 1-2.8 4.2M2.5 16.5h7.2a2.4 2.4 0 1 1-2.2 3.4" },
    sunrise: { cor: "laranja", c: "M6 17.5a6 6 0 0 1 12 0z", h: "M2.5 21h19M12 8.5v-6M9 5l3-3 3 3M4.5 10.5l1.2 1.2M19.5 10.5l-1.2 1.2" },
    sunset: { cor: "laranja", c: "M6 17.5a6 6 0 0 1 12 0z", h: "M2.5 21h19M12 2.5v6M9 6l3 3 3-3M4.5 10.5l1.2 1.2M19.5 10.5l-1.2 1.2" },
    globe: { cor: "azul", c: RODA, d: "M3.3 12h17.4M12 3.3c5 5.2 5 12.2 0 17.4-5-5.2-5-12.2 0-17.4z" },
    chrome: { cor: "laranja", c: RODA, d: B(12, 12, 3.8) + "M12 8.2h8.2M8.7 14L4.6 7M15.3 14l-4.1 7" },
    "map-pin": { cor: "vermelho", c: PINO, p: B(12, 9.8, 2.5) },
    pin: { cor: "vermelho", c: "M8.5 2.5h7c.6 0 1 .6.8 1.2l-.8 2.8.3 3.5 2.4 2.2c.5.5.8 1.1.8 1.8v.3c0 .4-.3.7-.7.7H5.7a.7.7 0 0 1-.7-.7V14c0-.7.3-1.3.8-1.8L8.2 10l.3-3.5-.8-2.8C7.5 3.1 7.9 2.5 8.5 2.5z", h: "M12 15v6.5" },
    navigation: { cor: "azul", c: "M20 2.9L3.5 9.8c-.9.4-.8 1.7.1 2l6.6 2 2 6.6c.3.9 1.6 1 2 .1L21.1 4c.3-.7-.4-1.4-1.1-1.1z" },
    "navigation-2": { cor: "azul", c: "M11 3.2a1.1 1.1 0 0 1 2 0l6.8 15.9c.4.9-.5 1.8-1.4 1.4L12 17.3l-6.4 3.2c-.9.4-1.8-.5-1.4-1.4z" },
    "shopping-cart": { cor: "laranja", c: "M6 6.5h14.2c.9 0 1.5.8 1.3 1.7l-1.3 5.5a2.3 2.3 0 0 1-2.2 1.8H9.7a2.3 2.3 0 0 1-2.3-1.9z", h: "M2 3h2c.7 0 1.2.5 1.4 1.2L6 6.5", t: B(9.5, 19.5, 1.8) + B(17.5, 19.5, 1.8) },
    coffee: { cor: "laranja", c: "M3.5 8.5h13.5V15a5 5 0 0 1-5 5H8.5a5 5 0 0 1-5-5z", h: "M17 9.5h1.2a3 3 0 0 1 0 6H17M7 2.5v2.7M10.3 2.5v2.7M13.6 2.5v2.7" },
    "dollar-sign": { cor: "verde", c: RODA, d: "M12 6.5v11M14.7 9.2c-.5-.9-1.5-1.3-2.7-1.3-1.6 0-2.7.8-2.7 2s1 1.8 2.7 2.1 2.7.9 2.7 2.1-1.1 2-2.7 2c-1.2 0-2.2-.4-2.7-1.3" },
    maximize: { cor: "rosa", h: "M8.5 3.5H6A2.5 2.5 0 0 0 3.5 6v2.5M15.5 3.5H18A2.5 2.5 0 0 1 20.5 6v2.5M8.5 20.5H6A2.5 2.5 0 0 1 3.5 18v-2.5M15.5 20.5H18a2.5 2.5 0 0 0 2.5-2.5v-2.5" }
  };
  var meio = (a, b) => "#" + [1, 3, 5].map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * 0.35 + parseInt(b.slice(i, i + 2), 16) * 0.65).toString(16).padStart(2, "0")).join(""), TINTA = "currentColor";
  function camadas(nome, pele, corDada) {
    let daForma = FORMAS[nome], f = corDada && daForma.cor ? { ...daForma, cor: corDada } : daForma, vivo = pele === "colorido" && f.cor, sai = [];
    if (vivo) {
      let [claro, fundo] = CORES_DO_ICONE[f.cor], solto = meio(claro, fundo), corpo = !!f.c;
      return f.t && sai.push({ d: f.t, cheio: fundo }, { d: f.t, cheio: "luz", opaco: 0.7 }), f.h && sai.push({ d: f.h, traco: solto, largura: 2.3 }), f.c && sai.push({ d: f.c, cheio: "deg", traco: fundo, largura: 0.9 }, { d: f.c, cheio: "luz" }), f.d && sai.push({ d: f.d, traco: corpo ? "#fff" : solto, largura: 2 }), f.p && sai.push({ d: f.p, cheio: corpo ? "#fff" : solto }), f.r && sai.push({ d: RISCO, traco: "#fff", largura: 4.2 }, { d: RISCO, traco: "#D63A33", largura: 2.3 }), sai;
    }
    let controle = !f.c && !f.cor;
    return f.t && sai.push({ d: f.t, cheio: TINTA, opaco: 0.55 }, { d: f.t, traco: TINTA, largura: 1.6 }), f.c && sai.push({ d: f.c, cheio: TINTA, opaco: 0.3, corpo: !0 }, { d: f.c, cheio: "luz" }, { d: f.c, traco: TINTA, largura: 1.6 }), f.h && sai.push({ d: f.h, traco: TINTA, largura: controle ? 2 : 1.8 }), f.d && sai.push({ d: f.d, traco: TINTA, largura: 1.6 }), f.p && sai.push({ d: f.p, cheio: TINTA }), f.r && sai.push({ d: RISCO, traco: TINTA, largura: 2 }), sai;
  }
  function svgDoIcone(nome, cor, tam = 24, pele = "basico") {
    let doTema = FORMAS[nome].cor ?? "azul", [a, b] = CORES_DO_ICONE[doTema], tinta = (c) => c === TINTA ? cor : c === "luz" ? "url(#il)" : c === "deg" ? `url(#ig${doTema})` : c;
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${tam}" height="${tam}" viewBox="0 0 24 24"><defs><linearGradient id="il" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff" stop-opacity="0.45"/><stop offset="0.5" stop-color="#ffffff" stop-opacity="0"/><stop offset="1" stop-color="#000000" stop-opacity="0.16"/></linearGradient><linearGradient id="ig${doTema}" x1="0.15" y1="0" x2="0.6" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs>${camadas(nome, pele).map((c) => `<path d="${c.d}" fill="${c.cheio ? tinta(c.cheio) : "none"}"${c.traco ? ` stroke="${tinta(c.traco)}" stroke-width="${c.largura}" stroke-linecap="round" stroke-linejoin="round"` : ""}${c.opaco ? ` opacity="${c.opaco}"` : ""}/>`).join("")}</svg>`;
  }

  // ../elysium-m/src/widgets/icones.ts
  function condicaoDoTempo(icone, descricao, hora) {
    let d = descricao.toLowerCase();
    return icone === "zap" || /tempestade|trovoada/.test(d) ? "tempestade" : /neve|granizo/.test(d) ? "neve" : icone === "droplet" || /chuva|garoa|chuvisco/.test(d) ? "chuva" : /neblina|nevoeiro|bruma/.test(d) ? "neblina" : icone === "cloud" || /nublado|nuvens/.test(d) ? "nublado" : hora >= 18 || hora < 6 ? "noite" : "sol";
  }
  var DO_TEMPO = { sol: "sun", noite: "moon", nublado: "cloud", chuva: "cloud-rain", tempestade: "cloud-lightning", neve: "cloud-snow", neblina: "cloud-fog" }, iconeTempo = (c, cor = "#FFFFFF", tam = 24) => svgDoIcone(DO_TEMPO[c], cor, tam);
  function hexParaHsv(hex) {
    let m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
    if (!m) return null;
    let n = parseInt(m[1], 16), r = (n >> 16 & 255) / 255, g3 = (n >> 8 & 255) / 255, b = (n & 255) / 255, max = Math.max(r, g3, b), min = Math.min(r, g3, b), d = max - min, h = 0;
    return d && (h = max === r ? (g3 - b) / d % 6 : max === g3 ? (b - r) / d + 2 : (r - g3) / d + 4), { h: (h * 60 + 360) % 360, s: max ? d / max : 0, v: max };
  }
  function hsvParaHex({ h, s, v }) {
    let c = v * s, x = c * (1 - Math.abs(h / 60 % 2 - 1)), mm = v - c, [r, g3, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
    return `#${[r, g3, b].map((k) => Math.round((k + mm) * 255).toString(16).padStart(2, "0")).join("")}`.toUpperCase();
  }
  function luminancia(hex) {
    let n = parseInt(hex.replace("#", ""), 16), canal = (c) => {
      let k = c / 255;
      return k <= 0.03928 ? k / 12.92 : ((k + 0.055) / 1.055) ** 2.4;
    };
    return 0.2126 * canal(n >> 16 & 255) + 0.7152 * canal(n >> 8 & 255) + 0.0722 * canal(n & 255);
  }
  function paletaViva(cores, reserva) {
    let base = (cores ?? []).map((c) => c ? hexParaHsv(c) : null).filter((c) => !!c);
    base.length || base.push(hexParaHsv(reserva) ?? { h: 255, s: 0.7, v: 0.6 });
    let p = base[0];
    for (let giro of [28, -32, 58]) {
      if (base.length >= 4) break;
      base.push({ h: (p.h + giro + 360) % 360, s: p.s, v: p.v * 0.9 });
    }
    let funda = (c) => {
      let s = Math.max(0.45, Math.min(0.95, c.s * 1.15)), v = Math.max(0.3, Math.min(0.62, c.v)), hex = hsvParaHex({ h: c.h, s, v });
      for (; luminancia(hex) > 0.18 && v > 0.1; )
        v -= 0.03, hex = hsvParaHex({ h: c.h, s, v });
      return hex;
    }, fundo = base.slice(0, 4).map(funda), clara = (c) => hsvParaHex({ h: c.h, s: Math.max(0.4, Math.min(0.85, c.s)), v: 0.88 });
    return {
      fundo,
      brilho: [clara(base[1] ?? p), clara(base[2] ?? p)],
      acento: hsvParaHex({ h: p.h, s: Math.min(0.5, Math.max(0.25, p.s)), v: 1 })
    };
  }
  var DESENHOS = { cadeado: "lock", camera: "camera", mudo: "volume-x", lupa: "search", feito: "check" }, TOCAR = '<path d="M3 5.500v13a1 1 0 0 0 1.5.9l9.5-6.500a1 1 0 0 0 0-1.700L4.5 4.600A1 1 0 0 0 3 5.500z" fill="C"/><rect x="16" y="4.5" width="2.6" height="15" rx="1.3" fill="C"/><rect x="20" y="4.5" width="2.6" height="15" rx="1.3" fill="C"/>', desenho = (d, cor) => d === "tocar" ? `<svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">${TOCAR.replace(/"C"/g, `"${cor}"`)}</svg>` : svgDoIcone(DESENHOS[d], cor);
  function anelSvg(v, trilho, cores) {
    let x = Math.min(99.99, Math.max(0, v)) / 100, a = x * 2 * Math.PI, m = /^(#[0-9a-f]{6})([0-9a-f]{2})$/i.exec(trilho), arco = x > 0 ? `<path d="M50 8A42 42 0 ${x > 0.5 ? 1 : 0} 1 ${(50 + 42 * Math.sin(a)).toFixed(2)} ${(50 - 42 * Math.cos(a)).toFixed(2)}" fill="none" stroke="url(#an)" stroke-width="11" stroke-linecap="round"/>` : "";
    return `<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="an" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="100" y2="100"><stop offset="0" stop-color="${cores[0]}"/><stop offset="1" stop-color="${cores[1]}"/></linearGradient></defs><circle cx="50" cy="50" r="42" fill="none" stroke="${m ? m[1] : trilho}" stroke-opacity="${m ? (parseInt(m[2], 16) / 255).toFixed(2) : 1}" stroke-width="11"/>${arco}</svg>`;
  }

  // ../elysium-m/src/lib/ceu.ts
  var CEUS = {
    madrugada: ["#0A0F24", "#121A3B", "#1B2550", "#272350"],
    aurora: ["#2B2F6B", "#5E4A8E", "#C9707A", "#E9A97C"],
    manha: ["#2F6DBF", "#4C8FD6", "#79B4E6", "#A9D3F0"],
    meiodia: ["#1A63C4", "#2F7FDB", "#4E9BE8", "#7DBBF2"],
    tarde: ["#2A63A8", "#557FB8", "#C99355", "#E2B06C"],
    por: ["#33285F", "#7A4275", "#C9654F", "#E08E4A"],
    crepusculo: ["#171A44", "#2F2860", "#5A4080", "#9A5A72"],
    noite: ["#0C1230", "#141D45", "#1B2655", "#232E5C"]
  };
  function minutosDe(hhmm2, padrao) {
    let m = /^(\d{1,2}):(\d{2})/.exec(hhmm2 ?? "");
    return m ? Number(m[1]) * 60 + Number(m[2]) : padrao;
  }
  function faseDoCeu(agora, nascer, por) {
    return agora >= nascer - 90 && agora < nascer + 30 ? "aurora" : agora >= nascer + 30 && agora < 660 ? "manha" : agora >= 660 && agora < 900 ? "meiodia" : agora >= 900 && agora < por - 50 ? "tarde" : agora >= por - 50 && agora < por + 20 ? "por" : agora >= por + 20 && agora < por + 60 ? "crepusculo" : agora < nascer ? "madrugada" : "noite";
  }
  var hexRgb = (h) => {
    let n = parseInt(h.slice(1), 16);
    return [n >> 16 & 255, n >> 8 & 255, n & 255];
  }, rgbHex = (r, g3, b) => `#${[r, g3, b].map((k) => Math.round(Math.max(0, Math.min(255, k))).toString(16).padStart(2, "0")).join("")}`.toUpperCase();
  function mistura(a, b, t) {
    let [r1, g1, b1] = hexRgb(a), [r2, g22, b2] = hexRgb(b);
    return rgbHex(r1 + (r2 - r1) * t, g1 + (g22 - g1) * t, b1 + (b2 - b1) * t);
  }
  var cinza = (h) => {
    let [r, g3, b] = hexRgb(h), y = 0.3 * r + 0.59 * g3 + 0.11 * b;
    return rgbHex(y, y, y);
  }, tirarCor = (h, t) => mistura(h, cinza(h), t), escurecer = (h, t) => mistura(h, "#000000", t);
  function ceuDaHora(agoraMin, nascer, porDoSol, cond, temp) {
    let n = minutosDe(nascer, 360), p = minutosDe(porDoSol, 1080), fase = faseDoCeu(agoraMin, n, p), dia = fase === "manha" || fase === "meiodia" || fase === "tarde", fundo = CEUS[fase].map((c) => {
      let x = c;
      return cond === "nublado" && (x = tirarCor(x, 0.5)), cond === "neblina" && (x = mistura(tirarCor(x, 0.6), "#9AA3AE", 0.35)), cond === "chuva" && (x = escurecer(tirarCor(x, 0.55), 0.25)), cond === "tempestade" && (x = mistura(escurecer(tirarCor(x, 0.5), 0.45), "#2A1F4A", 0.25)), cond === "neve" && (x = mistura(x, "#DCE8F4", dia ? 0.45 : 0.2)), cond !== "tempestade" && temp <= 14 && (x = mistura(x, "#8FC0EA", dia ? 0.18 : 0.08)), dia && temp >= 31 && (cond === "sol" || cond === "nublado") && (x = mistura(x, "#F08A3C", 0.22)), x;
    }), claro = fundo.reduce((s, c) => s + luminancia(c), 0) / 4 > 0.42;
    return claro || (fundo = fundo.map((c) => {
      let x = c;
      for (; luminancia(x) > 0.22; ) x = escurecer(x, 0.08);
      return x;
    })), {
      fase,
      fundo,
      brilho: [mistura(fundo[3], "#FFFFFF", 0.35), mistura(fundo[1], "#FFFFFF", 0.3)],
      texto: claro ? "#0B2540" : "#FFFFFF",
      suave: claro ? "#0B2540B3" : "#FFFFFFDE"
    };
  }
  function posicaoDoSol(agoraMin, nascer, porDoSol) {
    let n = minutosDe(nascer, 360), p = minutosDe(porDoSol, 1080);
    return agoraMin < n || agoraMin > p || p <= n ? null : (agoraMin - n) / (p - n);
  }
  function nivelUv(uv) {
    return uv < 3 ? "baixo" : uv < 6 ? "moderado" : uv < 8 ? "alto" : uv < 11 ? "muito alto" : "extremo";
  }
  function pontoCardeal(graus) {
    return ["N", "NE", "L", "SE", "S", "SO", "O", "NO"][Math.round((graus % 360 + 360) % 360 / 45) % 8];
  }

  // ../elysium-m/src/lib/palcoArte.ts
  var g = (id, x2, y2, ...cores) => `<linearGradient id="${id}" x1="0" y1="0" x2="${x2}" y2="${y2}">${cores.map((c, i) => `<stop offset="${i / (cores.length - 1)}" stop-color="${c}"/>`).join("")}</linearGradient>`, bola = (id, claro, meio2, fundo) => `<radialGradient id="${id}" cx="0.35" cy="0.3" r="0.75"><stop offset="0" stop-color="${claro}"/><stop offset="0.55" stop-color="${meio2}"/><stop offset="1" stop-color="${fundo}"/></radialGradient>`, svg = (defs, corpo) => `<svg viewBox="0 0 160 160" xmlns="http://www.w3.org/2000/svg"><defs>${defs}</defs>${corpo}</svg>`, SOL = bola("paSol", "#FFF6CF", "#FFC94F", "#E8861B"), LUA2 = bola("paLua", "#FFFDF2", "#DAD7E8", "#8582AC"), NUVEM2 = g("paNu", 0.2, 1, "#FFFFFF", "#AFC2DC"), NUVEM_CINZA = g("paNc", 0.2, 1, "#F1F5FB", "#8296B5"), nuvem = (cor, dx = 0, dy = 0) => {
    let d = "M34 122a22 22 0 0 1 3-44 31 31 0 0 1 58-5 25 25 0 0 1 31 25 19 19 0 0 1-3 24z";
    return `<g transform="translate(${dx} ${dy})"><path d="${d}" fill="#000" opacity="0.2" transform="translate(0 8)"/><path d="${d}" fill="url(#${cor})"/><path d="M46 84a26 26 0 0 1 45-7" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity="0.75"/></g>`;
  }, gota = (x, y) => `<path d="M${x} ${y}c5 8 8 12 8 17a8 8 0 0 1-16 0c0-5 3-9 8-17z" fill="url(#paGo)"/><path d="M${x - 3} ${y + 14}a4 4 0 0 0 2 6" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity="0.8"/>`, crateras = '<g fill="#7471A0" opacity="0.32"><circle cx="66" cy="60" r="9"/><circle cx="96" cy="88" r="13"/><circle cx="92" cy="48" r="6"/><circle cx="62" cy="98" r="7"/></g>', estrelas = '<g fill="#fff"><circle cx="22" cy="36" r="2.4"/><circle cx="34" cy="126" r="1.8"/><circle cx="146" cy="30" r="2.4"/><circle cx="12" cy="84" r="1.5"/><circle cx="140" cy="126" r="1.6"/></g>', ARTES = {
    sol: svg(SOL + NUVEM2, `<circle cx="96" cy="70" r="43" fill="#000" opacity="0.14"/><circle cx="96" cy="62" r="43" fill="url(#paSol)"/><path d="M70 44a34 34 0 0 1 22-14" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity="0.6"/>${nuvem("paNu")}`),
    chuva: svg(SOL + NUVEM_CINZA + g("paGo", 0.2, 1, "#D9F0FF", "#4E9BE8"), `<circle cx="104" cy="42" r="30" fill="url(#paSol)"/>${nuvem("paNc", 0, -22)}${gota(50, 112)}${gota(80, 122)}${gota(110, 112)}`),
    lua: svg(LUA2, `${estrelas}<circle cx="80" cy="84" r="49" fill="#000" opacity="0.22"/><circle cx="80" cy="76" r="49" fill="url(#paLua)"/>${crateras}<path d="M46 54a42 42 0 0 1 24-20" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity="0.65"/>`),
    cartas: svg(
      g("paC1", 0.4, 1, "#FFFFFF", "#D3CAF5") + g("paC2", 0.4, 1, "#BFAEF5", "#8F79DB") + g("paC3", 0.4, 1, "#927BDE", "#5F49B0"),
      '<rect x="52" y="30" width="84" height="104" rx="15" fill="#000" opacity="0.2" transform="rotate(13 94 82)"/><rect x="52" y="22" width="84" height="104" rx="15" fill="url(#paC3)" transform="rotate(13 94 74)"/><rect x="42" y="25" width="84" height="104" rx="15" fill="url(#paC2)" transform="rotate(4 84 77)"/><g transform="rotate(-6 71 81)"><rect x="28" y="34" width="86" height="106" rx="15" fill="#000" opacity="0.18"/><rect x="28" y="28" width="86" height="106" rx="15" fill="url(#paC1)"/><rect x="44" y="46" width="38" height="7" rx="3.5" fill="#B5A7E6"/><rect x="44" y="60" width="24" height="7" rx="3.5" fill="#D5CBF6"/><path d="M46 100c9-29 17-29 25 0s16 29 25 0" fill="none" stroke="#5B43B4" stroke-width="6" stroke-linecap="round"/></g>'
    ),
    livro: svg(
      g("paL1", 0.3, 1, "#FFFFFF", "#D9D0F4") + g("paL2", 0.3, 1, "#F6F1FF", "#C3B6EC") + g("paL3", 0.3, 1, "#FFB45E", "#E0702E"),
      '<ellipse cx="80" cy="130" rx="60" ry="8" fill="#000" opacity="0.26"/><path d="M14 46q34-10 66 6 32-16 66-6v76q-34-8-66 8-32-16-66-8z" fill="url(#paL3)"/><path d="M22 38q30-8 58 8v76q-28-14-58-8z" fill="url(#paL1)"/><path d="M138 38q-30-8-58 8v76q28-14 58-8z" fill="url(#paL2)"/><path d="M80 46v76" stroke="#8F79DB" stroke-width="2.5" opacity="0.55"/><path d="M33 56q18-3 36 5M33 71q18-3 36 5M33 86q14-2 26 2" fill="none" stroke="#9A88DD" stroke-width="5" stroke-linecap="round"/><path d="M92 88q10-26 18-6t18-14" fill="none" stroke="#E0702E" stroke-width="5" stroke-linecap="round"/><path d="M110 40v28l8-6 8 7V39q-8-1-16 1z" fill="#FF7A59"/>'
    ),
    pc: svg(
      g("paMt", 0.3, 1, "#6B748B", "#1D212C") + g("paTl", 1, 1, "#6CBBFF", "#3445C6"),
      '<ellipse cx="80" cy="144" rx="52" ry="7" fill="#000" opacity="0.28"/><path d="M68 106h24l5 26H63z" fill="#343A49"/><rect x="46" y="128" width="68" height="10" rx="5" fill="url(#paMt)"/><rect x="14" y="26" width="132" height="86" rx="13" fill="url(#paMt)"/><path d="M27 28h106" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity="0.35"/><rect x="21" y="33" width="118" height="69" rx="7" fill="url(#paTl)"/><path d="M21 88l31-26 22 19 25-28 40 34v8a7 7 0 0 1-7 7H28a7 7 0 0 1-7-7z" fill="#141C5C" opacity="0.55"/><path d="M27 38h62L55 70 27 70z" fill="#fff" opacity="0.15"/>'
    ),
    calendario: svg(
      g("paPa", 0.3, 1, "#FFFFFF", "#F0DDBB") + g("paTo", 0.3, 1, "#FF9F62", "#CC4D24") + g("paAr", 0, 1, "#F5F6FA", "#8C93A3"),
      '<g transform="rotate(5 80 82)"><rect x="24" y="38" width="112" height="104" rx="20" fill="#000" opacity="0.22"/><rect x="24" y="30" width="112" height="104" rx="20" fill="url(#paPa)"/><path d="M24 62V50a20 20 0 0 1 20-20h72a20 20 0 0 1 20 20v12z" fill="url(#paTo)"/><path d="M36 40a14 14 0 0 1 10-5h50" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity="0.6"/><rect x="48" y="20" width="11" height="26" rx="5.5" fill="url(#paAr)"/><rect x="101" y="20" width="11" height="26" rx="5.5" fill="url(#paAr)"/><g fill="#D9BE90"><rect x="40" y="76" width="17" height="14" rx="5"/><rect x="66" y="76" width="17" height="14" rx="5"/><rect x="40" y="100" width="17" height="14" rx="5"/></g><circle cx="104" cy="102" r="20" fill="#000" opacity="0.14"/><circle cx="104" cy="98" r="20" fill="url(#paTo)"/><path d="M95 98l7 7 12-14" fill="none" stroke="#fff" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round"/></g>'
    )
  }, RAIO2 = '<path d="M84 92L58 126h17l-9 28 33-40H81l12-22z" fill="#000" opacity="0.18" transform="translate(0 4)"/><path d="M84 88L58 122h17l-9 28 33-40H81l12-22z" fill="url(#paRa)"/>', ARTES_DO_TEMPO = {
    sol: svg(SOL, `<g stroke="#FFD76A" stroke-width="5" stroke-linecap="round" opacity="0.6">${[0, 45, 90, 135, 180, 225, 270, 315].map((a) => `<path d="M80 20v-5" transform="rotate(${a} 80 80)"/>`).join("")}</g><circle cx="80" cy="86" r="46" fill="#000" opacity="0.13"/><circle cx="80" cy="80" r="46" fill="url(#paSol)"/><path d="M52 62a36 36 0 0 1 22-16" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity="0.6"/>`),
    solNuvem: ARTES.sol,
    lua: ARTES.lua,
    luaNuvem: svg(LUA2 + NUVEM2, `${estrelas}<circle cx="96" cy="60" r="40" fill="url(#paLua)"/><g transform="translate(16 -14)">${crateras}</g>${nuvem("paNu")}`),
    nuvem: svg(NUVEM2 + NUVEM_CINZA, `<g transform="translate(34 -26) scale(0.8)">${nuvem("paNc")}</g>${nuvem("paNu")}`),
    chuva: ARTES.chuva,
    chuvaNoite: svg(LUA2 + NUVEM_CINZA + g("paGo", 0.2, 1, "#D9F0FF", "#4E9BE8"), `<circle cx="104" cy="42" r="28" fill="url(#paLua)"/>${nuvem("paNc", 0, -22)}${gota(50, 112)}${gota(80, 122)}${gota(110, 112)}`),
    raio: svg(NUVEM_CINZA + g("paGo", 0.2, 1, "#D9F0FF", "#4E9BE8") + g("paRa", 0.2, 1, "#FFF0A8", "#F5A623"), `${nuvem("paNc", 0, -26)}${RAIO2}${gota(46, 110)}${gota(116, 110)}`)
  };
  function tempoDaInicio(icone, descricao, minuto, nascer, porDoSol) {
    let cond = condicaoDoTempo(icone, descricao, Math.floor(minuto / 60)), fase = faseDoCeu(minuto, minutosDe(nascer, 360), minutosDe(porDoSol, 1080)), noite = fase === "noite" || fase === "madrugada" || fase === "crepusculo", parcial = /parcial|poucas|entre nuvens/i.test(descricao);
    if (cond === "tempestade") return { arte: "raio", cores: ["#5D5C9C", "#37386E", "#1C1D42"] };
    if (cond === "chuva") return noite ? { arte: "chuvaNoite", cores: ["#3F5A8C", "#263862", "#141E3C"] } : { arte: "chuva", cores: ["#5F93C8", "#3A6299", "#223F6B"] };
    let arte = cond === "nublado" || cond === "neblina" || cond === "neve" ? parcial ? noite ? "luaNuvem" : "solNuvem" : noite ? "luaNuvem" : "nuvem" : noite ? "lua" : "sol";
    return noite ? { arte, cores: ["#4A4C9E", "#2B2C68", "#15163A"] } : fase === "aurora" || fase === "por" ? { arte, cores: ["#F2935C", "#B4527A", "#57337C"] } : { arte, cores: arte === "nuvem" ? ["#7FA6D2", "#5079AB", "#30527F"] : ["#4EA6F2", "#2877D4", "#174C9C"] };
  }
  function relogioArte(ms) {
    let d = new Date(ms), m = d.getMinutes(), h = d.getHours() % 12 + m / 60, marcas = [0, 90, 180, 270].map((a) => `<circle cx="80" cy="38" r="3.4" transform="rotate(${a} 80 80)" fill="#C9B68F"/>`).join(""), ponteiro = (ang, y, l, cor) => `<path d="M80 84V${y}" transform="rotate(${ang.toFixed(1)} 80 80)" stroke="${cor}" stroke-width="${l}" stroke-linecap="round"/>`;
    return svg(
      g("paAro", 0.7, 1, "#FFD98C", "#F08B45", "#B9481F") + bola("paMo", "#FFFFFF", "#FFF6E3", "#E9D3AC") + bola("paPi", "#FFD98C", "#F0904A", "#B9481F"),
      `<g stroke="#8E3517" stroke-width="10" stroke-linecap="round"><path d="M38 134l-10 14M122 134l10 14"/></g><g fill="url(#paPi)"><path d="M20 47a22 22 0 0 1 34-26z"/><path d="M140 47a22 22 0 0 0-34-26z"/></g><circle cx="80" cy="87" r="64" fill="#000" opacity="0.2"/><circle cx="80" cy="80" r="64" fill="url(#paAro)"/><circle cx="80" cy="80" r="53" fill="#8E3517" opacity="0.35"/><circle cx="80" cy="81" r="52" fill="url(#paMo)"/>${marcas}<g opacity="0.16" transform="translate(2 4)">${ponteiro(h * 30, 54, 8, "#000")}${ponteiro(m * 6, 42, 6, "#000")}</g>${ponteiro(h * 30, 54, 8, "#3A3042")}${ponteiro(m * 6, 42, 5.5, "#D65A2C")}<circle cx="80" cy="80" r="6.5" fill="#3A3042"/><circle cx="78.500" cy="78" r="2.200" fill="#fff" opacity="0.7"/><path d="M30 60a54 54 0 0 1 26-28" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity="0.55"/>`
    );
  }
  var faixa = (d, o, cor = "#fff") => `<path d="${d}" fill="${cor}" opacity="${o}"/>`, traco = (d, o, l = 2, cor = "#fff") => `<path d="${d}" fill="none" stroke="${cor}" stroke-width="${l}" stroke-linecap="round" opacity="${o}"/>`, ONDAS = faixa("M0 262q150-52 300-12t300-30v140H0z", 0.1) + faixa("M0 312q170-40 330-6t270-24v78H0z", 0.1), raios = (x, y, n, de, passo, abre, o) => Array.from({ length: n }, (_, i) => {
    let a = Math.PI * (de + i * passo), q = (k) => `${(x + Math.cos(a + k) * 780).toFixed(0)} ${(y + Math.sin(a + k) * 780).toFixed(0)}`;
    return faixa(`M${x} ${y}L${q(-abre)}L${q(abre)}z`, o);
  }).join(""), FUNDOS = {
    // Dois feixes de luz do teto do ginásio.
    treino: faixa("M330 0h90L330 360H130z", 0.06) + faixa("M470 0h80L600 300v60H420z", 0.07),
    // Folhas grandes, uma sobre a outra.
    estudo: faixa("M250 90l330-60 60 330H296z", 0.06) + faixa("M380 160l260-30v230H400z", 0.07),
    // Chuva fina e o chão molhado.
    chuva: Array.from({ length: 16 }, (_, i) => {
      let x = i * 97 % 640, y = i * 83 % 300;
      return traco(`M${x} ${y}l-${8 + i % 3 * 4} ${26 + i % 3 * 9}`, 0.13);
    }).join("") + faixa("M0 322q80-16 160 0t160 0 160 0 160 0v40H0z", 0.16, "#000"),
    manha: raios(452, 190, 5, 1.02, 0.2, 0.12, 0.045) + faixa("M0 300q150-46 300-14t300-26v100H0z", 0.2, "#3A1E46") + faixa("M0 332q170-34 330-8t270-18v54H0z", 0.24, "#3A1E46"),
    // A luz da tela na mesa.
    pc: faixa("M300 360L420 90h120L640 360z", 0.07) + faixa("M0 306h600v54H0z", 0.18, "#000"),
    // Céu com estrelas e a serra.
    noite: Array.from({ length: 18 }, (_, i) => `<circle cx="${i * 137 % 600}" cy="${i * 53 % 210}" r="${1 + i % 3 * 0.6}" fill="#fff" opacity="${0.3 + i % 4 * 0.12}"/>`).join("") + faixa("M0 290l70-46 60 34 90-70 84 62 70-40 92 58 60-34 74 44v62H0z", 0.2, "#05061A") + faixa("M0 326l90-34 80 26 110-46 100 42 90-28 130 38v36H0z", 0.34, "#05061A"),
    dia: ONDAS
  }, fundoDaCena = (cena) => `<svg viewBox="0 0 600 360" preserveAspectRatio="xMaxYMid slice" xmlns="http://www.w3.org/2000/svg">${FUNDOS[cena]}</svg>`, NUVENS_DO_FUNDO = faixa("M0 292c40-40 96-36 118-6 34-34 96-26 112 10 40-24 88-10 100 20 46-26 104-18 126 14 44-22 100-14 144 18v12H0z", 0.13) + faixa("M0 330c60-30 120-22 150-2 60-28 130-22 170 4 70-26 150-20 280 6v22H0z", 0.16), RAIOS_DO_SOL = raios(500, 96, 5, 0.5, 0.24, 0.075, 0.04);
  function fundoDoTempo(arte) {
    return `<svg viewBox="0 0 600 360" preserveAspectRatio="xMaxYMid slice" xmlns="http://www.w3.org/2000/svg">${arte === "chuvaNoite" || arte === "chuva" || arte === "raio" ? FUNDOS.chuva : arte === "lua" || arte === "luaNuvem" ? FUNDOS.noite : `${arte === "nuvem" ? "" : RAIOS_DO_SOL}${NUVENS_DO_FUNDO}`}</svg>`;
  }
  var arteDoPalco = (o) => o.arte === "corpo" ? "" : o.arte === "calendario" ? relogioArte(o.ceu ?? Date.now()) : ARTES[o.arte], COR_DA_MATERIA = {
    port: { escuro: "#FF9DB0", claro: "#B23A58" },
    lit: { escuro: "#E7A6F2", claro: "#8B3F9E" },
    mat: { escuro: "#8FB4FF", claro: "#2F5FBF" },
    fis: { escuro: "#B9A2FF", claro: "#6243C4" },
    qui: { escuro: "#7FE0C2", claro: "#17795D" },
    bio: { escuro: "#A6DD7E", claro: "#4B7A1E" },
    hist: { escuro: "#F2B679", claro: "#A05A12" },
    geo: { escuro: "#7DD3EE", claro: "#17708E" },
    ing: { escuro: "#FF9F8A", claro: "#B3452C" },
    filo: { escuro: "#E8CD7A", claro: "#856407" }
  }, corDaMateria = (id) => COR_DA_MATERIA[id ?? ""] ?? { escuro: "#CFC1FF", claro: "#5B43B4" };

  // ../elysium-m/src/lib/desenhos.ts
  var g2 = (id, x2, y2, ...cores) => `<linearGradient id="${id}" x1="0" y1="0" x2="${x2}" y2="${y2}">${cores.map((c, i) => `<stop offset="${i / (cores.length - 1)}" stop-color="${c}"/>`).join("")}</linearGradient>`, svg2 = (defs, corpo) => `<svg viewBox="0 0 160 160" xmlns="http://www.w3.org/2000/svg"><defs>${defs}</defs>${corpo}</svg>`, chao = (rx = 50, y = 140) => `<ellipse cx="80" cy="${y}" rx="${rx}" ry="8" fill="#000" opacity="0.24"/>`, brilho = (d, w = 4) => `<path d="${d}" fill="none" stroke="#fff" stroke-width="${w}" stroke-linecap="round" opacity="0.6"/>`, ESTRELA2 = "M80 20l17 36 39 5-29 27 8 39-35-19-35 19 8-39-29-27 39-5z", DESENHOS2 = {
    claquete: svg2(
      g2("deQ1", 0.3, 1, "#5A6382", "#1F2438") + g2("deQ2", 0.3, 1, "#FFFFFF", "#C9D0E4"),
      `${chao(56)}<rect x="20" y="58" width="120" height="78" rx="12" fill="url(#deQ1)"/><path d="M34 92h92M34 114h52" stroke="#fff" stroke-width="6" stroke-linecap="round" opacity="0.28"/><g transform="rotate(-9 26 54)"><rect x="20" y="28" width="122" height="27" rx="7" fill="url(#deQ1)"/><path d="M38 28h20L46 55H26zM78 28h20L86 55H66zM118 28h20l-12 27h-20z" fill="url(#deQ2)"/></g><rect x="20" y="58" width="120" height="16" rx="6" fill="#FF7A59"/>${brilho("M30 63h60", 3)}`
    ),
    tv: svg2(
      g2("deT1", 0.3, 1, "#FFA07A", "#C4462B") + g2("deT2", 1, 1, "#8FE3FF", "#2C5FC4"),
      `${chao(48)}<path d="M58 14l22 26 24-26" fill="none" stroke="#8D95AA" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/><path d="M48 128l-8 12M112 128l8 12" stroke="#7A2A1A" stroke-width="9" stroke-linecap="round"/><rect x="16" y="38" width="128" height="94" rx="22" fill="url(#deT1)"/><rect x="28" y="50" width="82" height="70" rx="16" fill="url(#deT2)"/><path d="M61 70v30l25-15z" fill="#fff"/><path d="M36 60h42L54 84 36 88z" fill="#fff" opacity="0.18"/><circle cx="126" cy="66" r="7" fill="#FFE3C8"/><circle cx="126" cy="88" r="7" fill="#7A2A1A" opacity="0.55"/>${brilho("M34 44h52", 4)}`
    ),
    sacola: svg2(
      g2("deS1", 0.3, 1, "#7FE3B4", "#1E8A5E") + g2("deS2", 0.2, 1, "#1E7F57", "#0F4F36"),
      `${chao(48)}<path d="M54 60V44a26 26 0 0 1 52 0v16" fill="none" stroke="#0F5A3D" stroke-width="8" stroke-linecap="round"/><path d="M34 50h92l10 78a10 10 0 0 1-10 11H34a10 10 0 0 1-10-11z" fill="url(#deS1)"/><path d="M34 50h92l2 14H32z" fill="url(#deS2)" opacity="0.4"/><path d="M54 62V44a26 26 0 0 1 52 0v18" fill="none" stroke="#46C28D" stroke-width="7" stroke-linecap="round"/><path d="M62 98l13 13 25-28" fill="none" stroke="#fff" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/>${brilho("M42 74l-5 44", 4)}`
    ),
    caderno: svg2(
      g2("deN1", 0.3, 1, "#8FB6FF", "#2F55B8") + g2("deN2", 0.3, 1, "#FFFFFF", "#D6DFF6") + g2("deN3", 1, 0, "#FFD98A", "#F0932B"),
      `${chao(48)}<rect x="26" y="22" width="92" height="116" rx="14" fill="url(#deN1)"/><rect x="40" y="30" width="72" height="100" rx="8" fill="url(#deN2)"/><path d="M52 54h44M52 72h44M52 90h26" stroke="#8FA6DC" stroke-width="6" stroke-linecap="round"/><g fill="#DCE6FF"><rect x="20" y="42" width="22" height="8" rx="4"/><rect x="20" y="76" width="22" height="8" rx="4"/><rect x="20" y="110" width="22" height="8" rx="4"/></g><g transform="rotate(38 116 92)"><rect x="106" y="36" width="21" height="74" fill="url(#deN3)"/><path d="M106 110h21l-10 24z" fill="#FFE9C9"/><path d="M113 126h7l-3 8z" fill="#33384D"/><rect x="106" y="24" width="21" height="16" rx="6" fill="#FF7A8A"/></g>`
    ),
    maleta: svg2(
      g2("deM1", 0.3, 1, "#E0A56A", "#7C4520") + g2("deM2", 0.3, 1, "#FFE6B0", "#D09A3C"),
      `${chao(56)}<path d="M58 48V36a12 12 0 0 1 12-12h20a12 12 0 0 1 12 12v12" fill="none" stroke="#5B3015" stroke-width="10"/><rect x="16" y="46" width="128" height="90" rx="17" fill="url(#deM1)"/><path d="M16 76c40 20 88 20 128 0v14c-40 20-88 20-128 0z" fill="#4A260F" opacity="0.4"/><rect x="66" y="80" width="28" height="24" rx="7" fill="url(#deM2)"/><path d="M80 88v8" stroke="#7C4520" stroke-width="5" stroke-linecap="round"/>${brilho("M32 56h64", 4)}`
    ),
    estrela: svg2(
      g2("deE1", 0.4, 1, "#FFF3B8", "#FFC23D", "#E2801E"),
      `${chao(40)}<path d="${ESTRELA2}" fill="url(#deE1)" stroke="url(#deE1)" stroke-width="12" stroke-linejoin="round"/><path d="M80 34l12 27 29 4" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" opacity="0.55"/>`
    ),
    pastas: svg2(
      g2("deP1", 0.3, 1, "#FFE08A", "#E89A2C") + g2("deP2", 0.3, 1, "#C98122", "#8E5510") + g2("deP3", 0.3, 1, "#FFFFFF", "#D5DCEE"),
      `${chao(56)}<path d="M18 46a12 12 0 0 1 12-12h32l13 14h55a12 12 0 0 1 12 12v66H18z" fill="url(#deP2)"/><rect x="32" y="50" width="96" height="60" rx="8" fill="url(#deP3)"/><path d="M46 62h48" stroke="#A9B6D6" stroke-width="6" stroke-linecap="round"/><path d="M14 74h132l-8 54a11 11 0 0 1-11 9H33a11 11 0 0 1-11-9z" fill="url(#deP1)"/>${brilho("M26 82h72", 4)}`
    ),
    degraus: svg2(
      g2("deD1", 0.2, 1, "#C9B5FF", "#6A47C9") + g2("deD2", 0.2, 1, "#FF9E7A", "#D2472B"),
      `${chao(58)}<path d="M18 138v-24a8 8 0 0 1 8-8h108v32z" fill="url(#deD1)" opacity="0.72"/><path d="M56 106V88a8 8 0 0 1 8-8h70v26z" fill="url(#deD1)" opacity="0.88"/><path d="M96 80V62a8 8 0 0 1 8-8h30a8 8 0 0 1 8 8v68a8 8 0 0 1-8 8H96z" fill="url(#deD1)"/><path d="M26 111h42M64 85h26M104 59h26" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity="0.65"/><path d="M116 54V14" stroke="#A9AFC6" stroke-width="6" stroke-linecap="round"/><path d="M116 14h-34l9 12-9 12h34z" fill="url(#deD2)"/>`
    ),
    feito: svg2(
      g2("deF1", 0.4, 1, "#A8F5CB", "#35B77A", "#157048"),
      `${chao(44)}<rect x="24" y="22" width="112" height="112" rx="34" fill="url(#deF1)"/><path d="M53 81l20 20 36-42" fill="none" stroke="#0C4A2F" stroke-width="15" stroke-linecap="round" stroke-linejoin="round" opacity="0.32" transform="translate(0 5)"/><path d="M53 79l20 20 36-42" fill="none" stroke="#fff" stroke-width="15" stroke-linecap="round" stroke-linejoin="round"/>${brilho("M38 56a22 22 0 0 1 18-20", 5)}`
    ),
    prancheta: svg2(
      g2("deR1", 0.3, 1, "#7FD3F0", "#1F7698") + g2("deR2", 0.3, 1, "#FFFFFF", "#D3E4EC") + g2("deR3", 0.2, 1, "#F5F6FA", "#8C93A3"),
      `${chao(46)}<rect x="28" y="26" width="104" height="114" rx="16" fill="url(#deR1)"/><rect x="40" y="42" width="80" height="86" rx="8" fill="url(#deR2)"/><rect x="56" y="16" width="48" height="30" rx="10" fill="url(#deR3)"/><path d="M52 66l6 6 10-11M52 94l6 6 10-11" fill="none" stroke="#2FA36B" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/><path d="M80 68h28M80 96h28" stroke="#8FB4C4" stroke-width="6" stroke-linecap="round"/>`
    ),
    fogo: svg2(
      g2("deO1", 0.3, 1, "#FFC25A", "#FF7A2E", "#D13A22") + g2("deO2", 0.3, 1, "#FFF7CF", "#FFC43D"),
      `${chao(34, 144)}<path d="M84 12c6 24 40 40 40 78a44 44 0 0 1-88 2c0-20 10-30 18-42 4 10 8 14 14 16 0-20 2-38 16-54z" fill="url(#deO1)"/><path d="M82 72c4 14 20 22 20 40a22 22 0 0 1-44 0c0-12 6-16 10-24 4 6 6 8 9 9 0-10 1-17 5-25z" fill="url(#deO2)"/>${brilho("M46 92c0-10 3-17 7-23", 5)}`
    ),
    sino: svg2(
      g2("deB1", 0.3, 1, "#FFE9A6", "#F2AE35", "#B86A14"),
      `${chao(40, 146)}<circle cx="80" cy="128" r="14" fill="#8E4F10"/><path d="M80 16a11 11 0 0 1 11 11c22 6 33 24 33 46 0 26 6 34 14 42a7 7 0 0 1-5 12H27a7 7 0 0 1-5-12c8-8 14-16 14-42 0-22 11-40 33-46a11 11 0 0 1 11-11z" fill="url(#deB1)"/><path d="M26 116h108" stroke="#8E4F10" stroke-width="5" stroke-linecap="round" opacity="0.4"/>${brilho("M49 78c0-17 6-29 18-35", 6)}`
    ),
    taca: svg2(
      g2("deA1", 0.4, 1, "#FFF3B8", "#FFC23D", "#D0761A") + g2("deA2", 0.2, 1, "#7A6BD0", "#3B2F86"),
      `${chao(42, 144)}<path d="M44 34H20c0 28 12 42 32 44M116 34h24c0 28-12 42-32 44" fill="none" stroke="#D98A22" stroke-width="10" stroke-linecap="round"/><path d="M71 92h18v24H71z" fill="#C06A14"/><rect x="46" y="114" width="68" height="28" rx="9" fill="url(#deA2)"/><path d="M40 20h80v28c0 32-16 52-40 52S40 80 40 48z" fill="url(#deA1)"/>${brilho("M53 32v20c0 12 3 20 8 27", 6)}`
    ),
    calculadora: svg2(
      g2("deK1", 0.3, 1, "#6E7896", "#232941") + g2("deK2", 0.3, 1, "#D6F5C9", "#8CC98A") + g2("deK3", 0.2, 1, "#FFFFFF", "#C4CCE0") + g2("deK4", 0.2, 1, "#FFB36B", "#E8622C"),
      `${chao(44)}<rect x="32" y="16" width="96" height="124" rx="18" fill="url(#deK1)"/><rect x="44" y="28" width="72" height="30" rx="8" fill="url(#deK2)"/><path d="M84 36v14M96 36h12M96 50h12" stroke="#2F6B45" stroke-width="5" stroke-linecap="round"/><g fill="url(#deK3)"><rect x="44" y="68" width="20" height="17" rx="6"/><rect x="70" y="68" width="20" height="17" rx="6"/><rect x="44" y="90" width="20" height="17" rx="6"/><rect x="70" y="90" width="20" height="17" rx="6"/><rect x="44" y="112" width="46" height="17" rx="6"/></g><rect x="96" y="68" width="20" height="17" rx="6" fill="url(#deK4)"/><rect x="96" y="90" width="20" height="39" rx="6" fill="url(#deK4)"/>${brilho("M40 40V34a10 10 0 0 1 9-11", 3)}`
    ),
    cronometro: svg2(
      g2("deC1", 0.3, 1, "#7FE3C0", "#17795A") + g2("deC2", 0.3, 1, "#FFFFFF", "#D8E6E4") + g2("deC3", 0.2, 1, "#F5F6FA", "#8C93A3"),
      `${chao(42, 146)}<rect x="70" y="10" width="20" height="18" rx="6" fill="url(#deC3)"/><rect x="120" y="34" width="16" height="20" rx="6" fill="url(#deC3)" transform="rotate(45 128 44)"/><circle cx="80" cy="84" r="58" fill="url(#deC1)"/><circle cx="80" cy="84" r="44" fill="url(#deC2)"/><path d="M80 84V44a40 40 0 0 1 35 60z" fill="#FF8A5B" opacity="0.9"/><path d="M80 48v5M80 115v5M44 84h5M111 84h5" stroke="#7F9B95" stroke-width="5" stroke-linecap="round"/><path d="M80 84l20 12" stroke="#1F3B34" stroke-width="7" stroke-linecap="round"/><circle cx="80" cy="84" r="7" fill="#1F3B34"/>${brilho("M34 66a50 50 0 0 1 24-26", 5)}`
    ),
    refazer: svg2(
      g2("deX1", 0.3, 1, "#FFFFFF", "#DAD6EE") + g2("deX2", 0.3, 1, "#FF9A8A", "#C93B3B") + g2("deX3", 0.4, 1, "#CDB6FF", "#6A47C9"),
      `${chao(46)}<g transform="rotate(-6 70 78)"><rect x="24" y="20" width="84" height="112" rx="13" fill="url(#deX1)"/><path d="M42 44h44M42 62h32" stroke="#B3A9D8" stroke-width="7" stroke-linecap="round"/><path d="M46 86l22 22M68 86l-22 22" stroke="url(#deX2)" stroke-width="10" stroke-linecap="round"/><path d="M46 86l22 22M68 86l-22 22" stroke="#D24A45" stroke-width="10" stroke-linecap="round"/></g><circle cx="110" cy="104" r="34" fill="url(#deX3)"/><path d="M125 97a17 17 0 1 0 1 14" fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round"/><path d="M129 84v16h-16z" fill="#fff"/>${brilho("M84 92a28 28 0 0 1 14-13", 4)}`
    ),
    camera: svg2(
      g2("deG1", 0.3, 1, "#7FD3F0", "#1C5F86") + g2("deG2", 0.5, 1, "#5B6486", "#151A2C") + g2("deG3", 1, 1, "#A8E6FF", "#3445C6"),
      `${chao(56)}<path d="M54 46l8-16a8 8 0 0 1 7-4h22a8 8 0 0 1 7 4l8 16z" fill="#1C5F86"/><rect x="14" y="42" width="132" height="94" rx="22" fill="url(#deG1)"/><circle cx="80" cy="90" r="36" fill="url(#deG2)"/><circle cx="80" cy="90" r="24" fill="url(#deG3)"/><circle cx="71" cy="80" r="7" fill="#fff" opacity="0.8"/><rect x="116" y="54" width="18" height="12" rx="5" fill="#FFE3A6"/>${brilho("M30 52h28", 4)}`
    ),
    haltere: svg2(
      g2("deH1", 0.2, 1, "#8FF0BE", "#187A50") + g2("deH2", 0, 1, "#F5F6FA", "#7F879B") + g2("deH3", 0.2, 1, "#4DC88D", "#0F5237"),
      `${chao(58, 134)}<g transform="rotate(-18 80 80)"><rect x="34" y="71" width="92" height="18" rx="7" fill="url(#deH2)"/><rect x="8" y="58" width="16" height="44" rx="8" fill="url(#deH3)"/><rect x="136" y="58" width="16" height="44" rx="8" fill="url(#deH3)"/><rect x="22" y="42" width="26" height="76" rx="11" fill="url(#deH1)"/><rect x="112" y="42" width="26" height="76" rx="11" fill="url(#deH1)"/><path d="M30 54v36M120 54v36" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity="0.55"/></g>`
    ),
    engrenagem: svg2(
      g2("deJ1", 0.4, 1, "#C5CEE4", "#7B87A8", "#3B4460") + g2("deJ2", 0.3, 1, "#FFE08A", "#F0932B"),
      `${chao(46, 146)}<g fill="url(#deJ1)">${[0, 45, 90, 135].map((a) => `<rect x="66" y="12" width="28" height="132" rx="10" transform="rotate(${a} 80 78)"/>`).join("")}<circle cx="80" cy="78" r="50"/></g><circle cx="80" cy="78" r="30" fill="#2B3148"/><path d="M86 52L64 82h14l-6 24 24-32H82z" fill="url(#deJ2)" stroke="url(#deJ2)" stroke-width="3" stroke-linejoin="round"/>${brilho("M42 64a42 42 0 0 1 22-24", 5)}`
    ),
    // 23/12: os do tour (`destaques.ts`).
    microfone: svg2(
      g2("deMi1", 0.3, 1, "#FFB199", "#E0533A", "#8E2416") + g2("deMi2", 0.3, 1, "#EEF1F8", "#8089A3"),
      `${chao(38, 146)}<path d="M44 74a36 36 0 0 0 72 0" fill="none" stroke="url(#deMi2)" stroke-width="10" stroke-linecap="round"/><path d="M80 110v24" stroke="#8089A3" stroke-width="10" stroke-linecap="round"/><rect x="50" y="128" width="60" height="13" rx="6.5" fill="url(#deMi2)"/><rect x="54" y="14" width="52" height="86" rx="26" fill="url(#deMi1)"/><path d="M72 40h16M72 56h16M72 72h16" stroke="#5E1409" stroke-width="6" stroke-linecap="round" opacity="0.45"/><path d="M22 58q-8 16 0 32M138 58q8 16 0 32" fill="none" stroke="#FFD0C2" stroke-width="7" stroke-linecap="round"/>${brilho("M65 38a16 16 0 0 1 8-11", 5)}`
    ),
    celular: svg2(
      g2("deCe1", 0.4, 1, "#6B7696", "#1B2038") + g2("deCe2", 0.6, 1, "#8FE3FF", "#3A6BE0", "#5B2FB0") + g2("deCe3", 0.4, 1, "#FFFFFF", "#C9D3EE"),
      `${chao(44, 146)}<g transform="rotate(-7 80 80)"><rect x="40" y="10" width="78" height="130" rx="18" fill="url(#deCe1)"/><rect x="48" y="20" width="62" height="110" rx="11" fill="url(#deCe2)"/><rect x="68" y="24" width="22" height="6" rx="3" fill="#0E1226" opacity="0.6"/><path d="M48 56l62-28v-0a11 11 0 0 0-8-8H59a11 11 0 0 0-11 11z" fill="#fff" opacity="0.16"/></g><path d="M86 74l46 26-20 5 10 20-13 6-10-20-15 14z" fill="url(#deCe3)" stroke="#2A3354" stroke-width="5" stroke-linejoin="round"/>`
    ),
    aparelhos: svg2(
      g2("deAp1", 0.3, 1, "#7D89AB", "#262D49") + g2("deAp2", 0.6, 1, "#A8F0D0", "#1E8A7A", "#14506B") + g2("deAp3", 0.6, 1, "#FFD98A", "#F0832B"),
      `${chao(58, 142)}<rect x="10" y="26" width="112" height="80" rx="12" fill="url(#deAp1)"/><rect x="18" y="34" width="96" height="62" rx="6" fill="url(#deAp2)"/><path d="M54 106h24l5 20H49z" fill="#4A5474"/><rect x="38" y="122" width="56" height="10" rx="5" fill="#7D89AB"/><rect x="98" y="58" width="50" height="82" rx="12" fill="#1B2038"/><rect x="104" y="66" width="38" height="66" rx="7" fill="url(#deAp3)"/><path d="M114 90h18l-6-7M132 106h-18l6 7" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>${brilho("M28 44h40", 4)}`
    ),
    balao: svg2(
      g2("deBa1", 0.3, 1, "#FFD0E6", "#E0559A", "#8C2566") + g2("deBa2", 0.3, 1, "#FFFFFF", "#E6D6F4"),
      `${chao(48)}<path d="M36 22h84a22 22 0 0 1 22 22v40a22 22 0 0 1-22 22H76l-30 26v-26H36a22 22 0 0 1-22-22V44a22 22 0 0 1 22-22z" fill="url(#deBa1)"/><path d="M78 92C52 74 50 62 50 54a14 14 0 0 1 28-5 14 14 0 0 1 28 5c0 8-2 20-28 38z" fill="url(#deBa2)"/>${brilho("M30 48a14 14 0 0 1 12-13", 5)}`
    ),
    cadeado: svg2(
      g2("deCa1", 0.3, 1, "#FFE79A", "#F0A52B", "#A85E10") + g2("deCa2", 0.4, 1, "#F2F4FA", "#7F889F"),
      `${chao(48)}<path d="M50 74V52a30 30 0 0 1 60 0v22" fill="none" stroke="url(#deCa2)" stroke-width="15" stroke-linecap="round"/><rect x="28" y="66" width="104" height="74" rx="20" fill="url(#deCa1)"/><circle cx="80" cy="98" r="11" fill="#5A300A"/><path d="M80 100v18" stroke="#5A300A" stroke-width="9" stroke-linecap="round"/>${brilho("M42 82h48", 5)}`
    ),
    tela: svg2(
      g2("deTe1", 0.3, 1, "#FFFFFF", "#D3DBF2") + g2("deTe2", 0.3, 1, "#A58BFF", "#5A35C4") + g2("deTe3", 0.2, 1, "#FFC27A", "#EE6F3A") + g2("deTe4", 0.2, 1, "#7FE8C0", "#1E9A74"),
      `${chao(56)}<rect x="14" y="26" width="132" height="110" rx="18" fill="url(#deTe1)"/><path d="M14 44a18 18 0 0 1 18-18h96a18 18 0 0 1 18 18v10H14z" fill="url(#deTe2)"/><g fill="#fff" opacity="0.85"><circle cx="32" cy="40" r="4.5"/><circle cx="46" cy="40" r="4.5"/></g><rect x="28" y="90" width="18" height="32" rx="6" fill="url(#deTe4)"/><rect x="52" y="74" width="18" height="48" rx="6" fill="url(#deTe3)"/><rect x="76" y="98" width="18" height="24" rx="6" fill="url(#deTe2)"/><circle cx="121" cy="84" r="15" fill="url(#deTe4)"/><path d="M114 84l5 5 9-10" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/><path d="M106 114h28" stroke="#A9B6D6" stroke-width="7" stroke-linecap="round"/>`
    ),
    paleta: svg2(
      g2("dePa1", 0.3, 1, "#F3C48F", "#B4703A") + g2("dePa2", 1, 0.3, "#FFE3A6", "#E89A2C"),
      `${chao(52)}<path d="M80 24c-36 0-62 24-62 54s26 54 54 54c12 0 15-8 11-16-5-10 1-20 13-20h20c16 0 26-10 26-24 0-28-28-48-62-48z" fill="url(#dePa1)"/><circle cx="50" cy="62" r="11" fill="#4D8DF6"/><circle cx="78" cy="48" r="11" fill="#E0559A"/><circle cx="108" cy="58" r="11" fill="#2FB889"/><circle cx="44" cy="92" r="11" fill="#FFC23D"/><g fill="#fff" opacity="0.55"><circle cx="46" cy="58" r="3.5"/><circle cx="74" cy="44" r="3.5"/><circle cx="104" cy="54" r="3.5"/><circle cx="40" cy="88" r="3.5"/></g>${brilho("M34 56a46 46 0 0 1 24-22", 4)}`
    ),
    // 23/12: os das teclas do Modo Mesa, da aba PC e da Central de controle (`teclas.ts`).
    copiar: svg2(
      g2("deCo1", 0.3, 1, "#BFD0F5", "#7288C4") + g2("deCo2", 0.3, 1, "#FFFFFF", "#CFDAF5"),
      `${chao(46)}<rect x="24" y="18" width="78" height="96" rx="14" fill="url(#deCo1)"/><rect x="54" y="42" width="82" height="98" rx="14" fill="url(#deCo2)"/><path d="M72 70h46M72 90h46M72 110h26" stroke="#7F95CF" stroke-width="8" stroke-linecap="round"/>${brilho("M36 34h38", 4)}`
    ),
    desfazer: svg2(
      g2("deDe1", 0.4, 1, "#FFE08A", "#F29A2E", "#B85A12"),
      `${chao(44)}<path d="M54 64h40a30 30 0 0 1 0 60H52" fill="none" stroke="#8A3F0A" stroke-width="22" stroke-linecap="round" opacity="0.55" transform="translate(0 6)"/><path d="M54 64h40a30 30 0 0 1 0 60H52" fill="none" stroke="#F5A83A" stroke-width="22" stroke-linecap="round"/><path d="M66 22L18 64l48 42z" fill="url(#deDe1)" stroke="url(#deDe1)" stroke-width="10" stroke-linejoin="round"/>${brilho("M56 40L34 60", 6)}${brilho("M74 60h22a26 26 0 0 1 20 10", 4)}`
    ),
    janelas: svg2(
      g2("deJa1", 0.3, 1, "#9AD8FF", "#3A7FD6") + g2("deJa2", 0.3, 1, "#FFFFFF", "#CFDDF6") + g2("deJa3", 0.2, 1, "#FFB07A", "#EC6A3A"),
      `${chao(56)}<rect x="46" y="20" width="98" height="76" rx="13" fill="url(#deJa1)"/><rect x="16" y="48" width="104" height="88" rx="14" fill="url(#deJa2)"/><path d="M16 62a14 14 0 0 1 14-14h76a14 14 0 0 1 14 14v10H16z" fill="url(#deJa3)"/><g fill="#fff"><circle cx="32" cy="60" r="4.5"/><circle cx="46" cy="60" r="4.5"/></g><path d="M34 92h50M34 110h32" stroke="#9DB2DC" stroke-width="8" stroke-linecap="round"/>${brilho("M60 32h50", 4)}`
    ),
    video: svg2(
      g2("deVi1", 0.3, 1, "#FFFFFF", "#E3D8DC") + g2("deVi2", 0.4, 1, "#FF8A7A", "#E0302E", "#9C1418"),
      `${chao(54, 136)}<rect x="12" y="32" width="136" height="98" rx="30" fill="url(#deVi1)"/><path d="M64 56l44 25-44 25z" fill="url(#deVi2)" stroke="url(#deVi2)" stroke-width="10" stroke-linejoin="round"/>${brilho("M34 46h52", 5)}`
    ),
    musica: svg2(
      g2("deMu1", 0.3, 1, "#FFFFFF", "#D8E8DE") + g2("deMu2", 0.4, 1, "#FFFFFF", "#B9D6C6"),
      `${chao(46)}<path d="M56 40v72M124 26v72" stroke="url(#deMu1)" stroke-width="13" stroke-linecap="round"/><path d="M50 34l80-18v26L50 60z" fill="url(#deMu1)" stroke="#fff" stroke-width="6" stroke-linejoin="round"/><ellipse cx="42" cy="116" rx="23" ry="18" transform="rotate(-16 42 116)" fill="url(#deMu2)"/><ellipse cx="110" cy="102" rx="23" ry="18" transform="rotate(-16 110 102)" fill="url(#deMu2)"/><path d="M28 112a15 11 0 0 1 14-10M96 98a15 11 0 0 1 14-10" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round"/>`
    ),
    mensagem: svg2(
      g2("deMe1", 0.3, 1, "#FFFFFF", "#CDEBDD"),
      `${chao(48)}<path d="M80 18c36 0 64 23 64 53s-28 53-64 53c-8 0-16-1-23-3l-35 15 11-30C22 96 16 84 16 71c0-30 28-53 64-53z" fill="url(#deMe1)"/><g fill="#23A06A"><circle cx="50" cy="72" r="10"/><circle cx="80" cy="72" r="10"/><circle cx="110" cy="72" r="10"/></g>${brilho("M34 54c6-12 18-19 32-22", 5)}`
    ),
    alvo: svg2(
      g2("deAl1", 0.4, 1, "#FF9A86", "#E03A35", "#9A1C20") + g2("deAl2", 0.4, 1, "#FFFFFF", "#E4DADF") + g2("deAl3", 1, 0.3, "#FFE08A", "#F0932B"),
      `${chao(46, 146)}<circle cx="74" cy="84" r="58" fill="url(#deAl1)"/><circle cx="74" cy="84" r="42" fill="url(#deAl2)"/><circle cx="74" cy="84" r="27" fill="url(#deAl1)"/><circle cx="74" cy="84" r="12" fill="url(#deAl2)"/><path d="M74 84l46-46" stroke="#6B2A10" stroke-width="8" stroke-linecap="round"/><path d="M112 46l2-24 20-12 2 14 14 2-12 20z" fill="url(#deAl3)" stroke="url(#deAl3)" stroke-width="4" stroke-linejoin="round"/>${brilho("M28 66a50 50 0 0 1 22-26", 5)}`
    ),
    telaCheia: svg2(
      g2("deTc1", 0.3, 1, "#6B7696", "#1D2340") + g2("deTc2", 0.4, 1, "#FFFFFF", "#D3DCF5"),
      `${chao(52)}<rect x="14" y="22" width="132" height="112" rx="24" fill="url(#deTc1)"/><g fill="none" stroke="url(#deTc2)" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"><path d="M40 66V48h20M120 66V48h-20M40 90v18h20M120 90v18h-20"/></g>${brilho("M34 32h44", 4)}`
    ),
    grafico: svg2(
      g2("deGr1", 0.3, 1, "#FFFFFF", "#D3DCF2") + g2("deGr2", 0, 1, "#8FF0BE", "#1E9A66") + g2("deGr3", 0, 1, "#FFD98A", "#EE8A2A") + g2("deGr4", 0, 1, "#FF9E8A", "#D5423A"),
      `${chao(54)}<rect x="16" y="20" width="128" height="118" rx="24" fill="url(#deGr1)"/><rect x="38" y="82" width="22" height="36" rx="8" fill="url(#deGr2)"/><rect x="69" y="60" width="22" height="58" rx="8" fill="url(#deGr3)"/><rect x="100" y="42" width="22" height="76" rx="8" fill="url(#deGr4)"/>`
    ),
    raio: svg2(
      g2("deRa1", 0.3, 1, "#FFF6B8", "#FFC83D", "#E07A14"),
      `${chao(34, 146)}<path d="M92 12L34 88h36l-10 60 66-82H86z" fill="#7A3A06" opacity="0.4" transform="translate(4 6)"/><path d="M92 12L34 88h36l-10 60 66-82H86z" fill="url(#deRa1)" stroke="url(#deRa1)" stroke-width="8" stroke-linejoin="round"/>${brilho("M82 34L54 72", 5)}`
    ),
    globo: svg2(
      g2("deGl1", 0.5, 1, "#A9ECFF", "#2F8FE0", "#17408F") + g2("deGl2", 0.4, 1, "#B8F5B0", "#2FA35E"),
      `${chao(42, 146)}<circle cx="80" cy="78" r="60" fill="url(#deGl1)"/><path d="M40 40c18-8 30 2 28 14s-20 8-22 22-20 8-24-2 6-28 18-34zM92 24c18 2 34 14 42 32-8 4-18 0-22 8s6 14 0 26-18 20-22 8 4-18-6-28-14-14-6-24 6-20 14-22zM64 108c10-4 22 4 20 12s-10 14-16 14-14-22-4-26z" fill="url(#deGl2)"/>${brilho("M34 58a50 50 0 0 1 20-24", 5)}`
    ),
    terminal: svg2(
      g2("deTr1", 0.3, 1, "#59638A", "#141830"),
      `${chao(56)}<rect x="12" y="24" width="136" height="112" rx="20" fill="url(#deTr1)"/><path d="M12 44a20 20 0 0 1 20-20h96a20 20 0 0 1 20 20v6H12z" fill="#7D89AB"/><g><circle cx="32" cy="37" r="5" fill="#FF7A6B"/><circle cx="48" cy="37" r="5" fill="#FFC94F"/><circle cx="64" cy="37" r="5" fill="#5FE0A0"/></g><path d="M36 72l20 16-20 16M70 108h36" fill="none" stroke="#7FF0B0" stroke-width="11" stroke-linecap="round" stroke-linejoin="round"/>`
    ),
    codigo: svg2(
      g2("deCd1", 0.3, 1, "#FFFFFF", "#D6DEF6") + g2("deCd2", 0.3, 1, "#8F7BFF", "#4B2FB8"),
      `${chao(54)}<rect x="14" y="22" width="132" height="114" rx="26" fill="url(#deCd1)"/><path d="M56 58L34 80l22 22M104 58l22 22-22 22" fill="none" stroke="url(#deCd2)" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/><path d="M88 50L72 110" stroke="#F0832B" stroke-width="11" stroke-linecap="round"/>`
    ),
    carta: svg2(
      g2("deCt1", 0.3, 1, "#FFFFFF", "#CBD6F2") + g2("deCt2", 0.2, 1, "#F4F7FF", "#B4C3EA"),
      `${chao(56, 136)}<rect x="12" y="34" width="136" height="96" rx="18" fill="url(#deCt1)"/><path d="M18 122l50-44M142 122L92 78" stroke="#A9B9E2" stroke-width="6" stroke-linecap="round"/><path d="M14 46a18 18 0 0 1 16-12h100a18 18 0 0 1 16 12L90 88a16 16 0 0 1-20 0z" fill="url(#deCt2)" stroke="#9FB0DE" stroke-width="4" stroke-linejoin="round"/><circle cx="130" cy="40" r="17" fill="#EE4B45"/>`
    ),
    cafe: svg2(
      g2("deCf1", 0.3, 1, "#FFFFFF", "#E2D3C6") + g2("deCf2", 0.3, 1, "#8A5230", "#472310"),
      `${chao(54, 144)}<path d="M112 66h12a20 20 0 0 1 0 40h-14" fill="none" stroke="#D9C6B6" stroke-width="12"/><path d="M24 54h92v44a38 38 0 0 1-38 38H62a38 38 0 0 1-38-38z" fill="url(#deCf1)"/><ellipse cx="70" cy="56" rx="46" ry="12" fill="#F6EDE4"/><ellipse cx="70" cy="57" rx="38" ry="8" fill="url(#deCf2)"/><path d="M52 36c-6-8 6-12 0-22M76 36c-6-8 6-12 0-22" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round" opacity="0.6"/>${brilho("M36 78v18a26 26 0 0 0 8 18", 5)}`
    ),
    coracao: svg2(
      g2("deCr1", 0.4, 1, "#FFB0B8", "#EE4460", "#9C1638"),
      `${chao(42, 146)}<path d="M80 136C28 100 16 76 16 54a33 33 0 0 1 64-12 33 33 0 0 1 64 12c0 22-12 46-64 82z" fill="url(#deCr1)"/>${brilho("M32 56a19 19 0 0 1 16-20", 7)}`
    ),
    fone: svg2(
      g2("deFo1", 0.3, 1, "#F5F6FA", "#8D95AA") + g2("deFo2", 0.3, 1, "#C6A8FF", "#6636C8"),
      `${chao(48, 146)}<path d="M28 96V80a52 52 0 0 1 104 0v16" fill="none" stroke="url(#deFo1)" stroke-width="13" stroke-linecap="round"/><rect x="16" y="82" width="36" height="56" rx="17" fill="url(#deFo2)"/><rect x="108" y="82" width="36" height="56" rx="17" fill="url(#deFo2)"/>${brilho("M28 98v20", 5)}${brilho("M120 98v20", 5)}`
    ),
    energia: svg2(
      g2("deEn1", 0.4, 1, "#FF9A86", "#DE3A34", "#8F181C"),
      `${chao(42, 146)}<circle cx="80" cy="80" r="62" fill="url(#deEn1)"/><path d="M56 58a34 34 0 1 0 48 0" fill="none" stroke="#fff" stroke-width="13" stroke-linecap="round"/><path d="M80 40v36" stroke="#fff" stroke-width="13" stroke-linecap="round"/>${brilho("M30 66a52 52 0 0 1 18-26", 5)}`
    ),
    altofalante: svg2(
      g2("deAf1", 0.3, 1, "#FFFFFF", "#C7D2EE") + g2("deAf2", 0.3, 1, "#E8EDFA", "#94A3C8"),
      `${chao(48, 140)}<rect x="14" y="56" width="40" height="50" rx="12" fill="url(#deAf2)"/><path d="M44 58l38-32a6 6 0 0 1 10 5v98a6 6 0 0 1-10 5l-38-32z" fill="url(#deAf1)"/><path d="M110 60q12 20 0 42M126 44q24 36 0 74" fill="none" stroke="#FFD98A" stroke-width="11" stroke-linecap="round"/>${brilho("M60 58l18-15", 5)}`
    ),
    disco: svg2(
      g2("deDi1", 0.3, 1, "#EDF1FB", "#8C98B8") + g2("deDi2", 0.5, 1, "#FFFFFF", "#A9B4D0", "#D9E0F2") + g2("deDi3", 0.3, 1, "#7FE3B4", "#1E8A5E"),
      `${chao(48)}<rect x="24" y="14" width="112" height="126" rx="22" fill="url(#deDi1)"/><circle cx="80" cy="66" r="40" fill="url(#deDi2)" stroke="#7B88AA" stroke-width="4"/><circle cx="80" cy="66" r="11" fill="#4A5676"/><path d="M118 110L88 74" stroke="#4A5676" stroke-width="9" stroke-linecap="round"/><rect x="40" y="116" width="44" height="11" rx="5.500" fill="url(#deDi3)"/><circle cx="118" cy="112" r="8" fill="#4A5676"/>${brilho("M50 52a34 34 0 0 1 16-16", 4)}`
    ),
    agua: svg2(
      g2("deAg1", 0.2, 1, "#FFFFFF", "#B9D4F2") + g2("deAg2", 0.3, 1, "#8FE3FF", "#2B8FE0"),
      `${chao(40)}<path d="M42 30h76l-9 96c-1 8-6 12-13 12H64c-7 0-12-4-13-12z" fill="url(#deAg1)" opacity="0.75"/><path d="M47 62c12-8 22 6 34 0s20-6 32 0l-6 62c-1 6-4 8-9 8H62c-5 0-8-2-9-8z" fill="url(#deAg2)"/><ellipse cx="80" cy="30" rx="38" ry="7" fill="#fff" opacity="0.9"/><circle cx="70" cy="92" r="5" fill="#fff" opacity="0.6"/><circle cx="88" cy="108" r="4" fill="#fff" opacity="0.5"/>${brilho("M56 44l6 70")}`
    ),
    cursor: svg2(
      g2("deCu1", 0.5, 1, "#FFFFFF", "#C6D4F2") + g2("deCu2", 0.3, 1, "#FFE08A", "#F0902A"),
      `${chao(38, 142)}<path d="M54 26c-4-4-10-1-10 4v80c0 6 7 8 11 4l17-17 14 32c1 4 5 5 9 4l9-4c4-2 5-6 4-9l-14-31h23c6 0 8-7 4-11z" fill="url(#deCu1)"/><path d="M58 98L72 83l18 41-6 3z" fill="#7F92C4" opacity="0.45"/><circle cx="120" cy="42" r="11" fill="url(#deCu2)"/>${brilho("M54 42v44")}`
    ),
    apps: svg2(
      g2("deAs1", 0.3, 1, "#8FD0FF", "#2F6BD6") + g2("deAs2", 0.3, 1, "#FFC79A", "#EE6A30") + g2("deAs3", 0.3, 1, "#A8F5CB", "#22935F") + g2("deAs4", 0.3, 1, "#D9B8FF", "#7A3FD0"),
      `${chao(54, 146)}<rect x="16" y="16" width="58" height="58" rx="18" fill="url(#deAs1)"/><rect x="86" y="16" width="58" height="58" rx="18" fill="url(#deAs2)"/><rect x="16" y="86" width="58" height="58" rx="18" fill="url(#deAs3)"/><rect x="86" y="86" width="58" height="58" rx="18" fill="url(#deAs4)"/>${brilho("M30 28h18", 5)}${brilho("M100 28h18", 5)}${brilho("M30 98h18", 5)}${brilho("M100 98h18", 5)}`
    ),
    bateria: svg2(
      g2("deBt1", 0.3, 1, "#F2F5FC", "#8E9ABA") + g2("deBt2", 0.2, 1, "#A8F5B8", "#27A05C"),
      `${chao(44, 148)}<rect x="62" y="8" width="36" height="18" rx="7" fill="#8E9ABA"/><rect x="38" y="20" width="84" height="122" rx="22" fill="url(#deBt1)"/><rect x="50" y="32" width="60" height="98" rx="13" fill="#2A3350"/><rect x="50" y="56" width="60" height="74" rx="13" fill="url(#deBt2)"/><path d="M86 62L64 96h14l-6 26 24-34H82z" fill="#fff"/>`
    ),
    /** O controle da área Jogos, em prata: serve em cima de qualquer cor. */
    controle: '<svg viewBox="0 0 160 160"><defs><linearGradient id="ctrl_corpo" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c3cad8"/><stop offset="1" stop-color="#6f7890"/></linearGradient><linearGradient id="ctrl_brilho" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#eef1f7"/><stop offset="1" stop-color="#c3cad8"/></linearGradient><linearGradient id="ctrl_tecla" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3a4052"/><stop offset="1" stop-color="#1f2432"/></linearGradient></defs><ellipse cx="80" cy="136" rx="52" ry="7" opacity=".18"/><path d="M52 47h56c21 0 37 12 41 32l7 33c3 14-6 24-18 24-8 0-14-4-19-11l-10-14H51l-10 14c-5 7-11 11-19 11-12 0-21-10-18-24l7-33c4-20 20-32 41-32z" fill="#454c60"/><path d="M52 40h56c21 0 37 12 41 32l7 33c3 14-6 24-18 24-8 0-14-4-19-11l-10-14H51l-10 14c-5 7-11 11-19 11-12 0-21-10-18-24l7-33c4-20 20-32 41-32z" fill="url(#ctrl_corpo)"/><path d="M52 43h56c17 0 31 8 37 22-8-9-20-14-37-14H52c-17 0-29 5-37 14 6-14 20-22 37-22z" fill="url(#ctrl_brilho)" opacity=".8"/><path d="M48 58h12v10h10v12H60v10H48V80H38V68h10z" fill="url(#ctrl_tecla)" stroke="url(#ctrl_tecla)" stroke-width="4" stroke-linejoin="round"/><circle cx="110" cy="62" r="7" fill="#ffd45e"/><circle cx="110" cy="88" r="7" fill="#7fe0ae"/><circle cx="97" cy="75" r="7" fill="#8fc4ff"/><circle cx="123" cy="75" r="7" fill="#fff"/></svg>',
    chip: svg2(
      g2("deCh1", 0.3, 1, "#8D7BFF", "#3D2A9E") + g2("deCh2", 0.3, 1, "#FFE08A", "#E8932B"),
      `${chao(48, 148)}<g stroke="#E9B95A" stroke-width="9" stroke-linecap="round"><path d="M56 14v14M80 14v14M104 14v14M56 128v14M80 128v14M104 128v14M14 56h14M14 80h14M14 104h14M132 56h14M132 80h14M132 104h14"/></g><rect x="26" y="26" width="108" height="104" rx="22" fill="url(#deCh1)"/><rect x="54" y="52" width="52" height="52" rx="13" fill="url(#deCh2)"/><path d="M68 78h24M80 66v24" stroke="#8A4A10" stroke-width="6" stroke-linecap="round"/>${brilho("M42 40h32", 5)}`
    )
  }, DAS_ROTINAS = [
    [/dormir|noite|boa noite/, "lua", "roxo"],
    [/bom dia|manha|acordar|resumo do dia/, "sol", "laranja"],
    [/agua|beber/, "agua", "azul"],
    [/semana|metas|habito/, "calendario", "verde"],
    [/expediente|trabalho/, "maleta", "petroleo"],
    [/lembrete/, "sino", "rosa"],
    [/tempo|clima|chuva/, "chuva", "azul"],
    [/estud|aula|prova/, "livro", "verde"],
    [/trein|academia/, "haltere", "verde"],
    [/foco|jogo/, "alvo", "azul"],
    [/music|spotify|tocar/, "musica", "verde"],
    [/volume|som/, "altofalante", "grafite"],
    [/\bpc\b|computador/, "pc", "grafite"]
  ];
  function desenhoDaRotina(nome, texto = "") {
    for (let t of [nome, texto].map((x) => x.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase())) {
      let achou = DAS_ROTINAS.find(([re]) => re.test(t));
      if (achou) return { figura: achou[1], cor: achou[2] };
    }
    return { figura: "raio", cor: "petroleo" };
  }
  var DO_EMOJI = {
    "🎬": DESENHOS2.claquete,
    "📺": DESENHOS2.tv,
    "📚": ARTES.livro,
    "📖": ARTES.livro,
    "🛒": DESENHOS2.sacola,
    "🛍": DESENHOS2.sacola,
    "📝": DESENHOS2.caderno,
    "✏": DESENHOS2.caderno,
    "💼": DESENHOS2.maleta,
    "✨": DESENHOS2.estrela,
    "⭐": DESENHOS2.estrela,
    "🗂": DESENHOS2.pastas,
    "📁": DESENHOS2.pastas,
    "🪜": DESENHOS2.degraus,
    "✅": DESENHOS2.feito,
    "📋": DESENHOS2.prancheta,
    "🔥": DESENHOS2.fogo,
    "🔔": DESENHOS2.sino,
    "🎉": DESENHOS2.taca,
    "🏆": DESENHOS2.taca,
    "📅": ARTES.calendario,
    "🗓": ARTES.calendario,
    "💻": ARTES.pc,
    "🖥": ARTES.pc,
    "🌙": ARTES.lua,
    "☀": ARTES.sol
  }, desenhoDoEmoji = (emoji) => DO_EMOJI[(emoji ?? "").replace(/\uFE0F/g, "").trim()] ?? null;

  // ../elysium-m/src/lib/destaques.ts
  var DESTAQUES = [
    {
      id: "fazer",
      desenho: "pc",
      cores: ["#2C5BB8", "#1A2F6E"],
      titulo: "Você fala, ela faz",
      texto: "Abre programas, mexe nas janelas, escreve onde está o cursor e procura no navegador. Sem decorar comando.",
      fala: "Abre o Chrome no YouTube e procura lo-fi"
    },
    {
      id: "aovivo",
      desenho: "microfone",
      cores: ["#A83E2A", "#5E1C22"],
      titulo: "Conversa ao vivo",
      texto: "Fale por cima, mude de ideia no meio. Ela responde na hora e mexe no PC enquanto vocês conversam.",
      tela: { celular: "chat", pc: "chat" },
      precisa: "Precisa da chave do Gemini, que é gratuita."
    },
    {
      id: "telas",
      desenho: "tela",
      cores: ["#6140C0", "#321D73"],
      titulo: "A resposta vira tela",
      texto: "Quiz, gráfico, tabela ou simulador para mexer, criado na hora dentro da conversa.",
      fala: "Monta um quiz de 5 perguntas sobre a Revolução Francesa"
    },
    {
      id: "controle",
      desenho: "celular",
      cores: ["#17697F", "#0E3550"],
      titulo: "O PC na palma da mão",
      texto: "Veja a tela do computador no celular e use mouse, teclado, programas e energia, em casa ou na rua.",
      tela: { celular: "pc", pc: "ajustes/conexao" }
    },
    {
      id: "trabalhos",
      desenho: "maleta",
      cores: ["#8A4B1C", "#472411"],
      titulo: "Ela adianta o trabalho",
      texto: "Documento, planilha, apresentação ou pesquisa longa em segundo plano. Ela avisa quando fica pronto.",
      fala: "Faz um documento com o resumo da Revolução Francesa",
      precisa: "Precisa do Hermes instalado no PC."
    },
    {
      id: "aparelhos",
      desenho: "aparelhos",
      cores: ["#1B7360", "#0E3D3F"],
      titulo: "A mesma Ely nos dois",
      texto: "Conversa, planos, estudo e treino começam num e continuam no outro. Com o PC desligado, o celular segue sozinho.",
      tela: { celular: "conversas", pc: "chat" }
    },
    {
      id: "memoria",
      desenho: "balao",
      cores: ["#A83873", "#571B4C"],
      titulo: "Ela lembra de você",
      texto: "Guarda o que você conta e às vezes puxa assunto. Você vê, corrige e apaga tudo o que ela sabe.",
      tela: { celular: "ajustes/memoria", pc: "ajustes/voce" }
    },
    {
      id: "hoje",
      desenho: "calendario",
      cores: ["#A34A1A", "#5C2415"],
      titulo: "Seu dia já montado",
      texto: "Planos, hábitos, listas e lembretes num lugar só, criados numa frase.",
      fala: "Cria um plano para eu ler 12 livros este ano"
    },
    {
      id: "academia",
      desenho: "haltere",
      cores: ["#23754A", "#113F2C"],
      titulo: "Academia completa",
      texto: "Mande a foto da ficha e treine com descanso, recordes e séries por músculo.",
      tela: { celular: "academia", pc: "academia" }
    },
    {
      id: "estudo",
      desenho: "livro",
      cores: ["#3E4FB8", "#1F2768"],
      titulo: "Vestibular no app",
      texto: "Fuvest, Enem e Provão Paulista com questões, simulado, redação e cartões que voltam no dia certo.",
      tela: { celular: "estudo", pc: "estudo" }
    },
    {
      id: "jeito",
      desenho: "paleta",
      cores: ["#87502A", "#44254B"],
      titulo: "Com a sua cara",
      texto: "Uma Início que muda com o seu dia, widgets que mudam de tamanho e temas claros e escuros.",
      tela: { celular: "ajustes/aparencia", pc: "ajustes/aparencia" }
    },
    {
      id: "privacidade",
      desenho: "cadeado",
      cores: ["#4A5678", "#232A42"],
      titulo: "Seus dados com você",
      texto: "Sem conta do ELYSIUM: memória e conversas moram nos seus aparelhos, as chaves de IA são suas e o código é aberto.",
      tela: { celular: "ajustes/pareamento", pc: "ajustes/conexao" }
    }
  ], resumoDoTour = (vistos) => {
    let n = DESTAQUES.filter((d) => vistos.includes(d.id)).length;
    return n === 0 ? `${DESTAQUES.length} coisas que ele faz` : n === DESTAQUES.length ? "Você já viu tudo" : `${n} de ${DESTAQUES.length} vistos`;
  };

  // ../elysium-m/src/lib/layoutInicio.ts
  var CARDS_PADRAO_V2 = ["sugestoes", "hoje", "computador", "musica", "atalhos"], CARDS_PADRAO_V3 = ["clima", "musica", "dia", "academia", "rapida", "computador", "jogos"], TROCADOS = ["sugestoes", "hoje"];
  function layoutV3(salvo, padrao = CARDS_PADRAO_V3, trocados = TROCADOS) {
    if (salvo.versao === 3) return salvo;
    let novos = [...padrao], { clima: _c, musica: _m, ...tamanhos } = salvo.tamanhos ?? {};
    return {
      ordem: [...novos, ...salvo.ordem.filter((id) => !novos.includes(id))],
      ocultos: [.../* @__PURE__ */ new Set([...salvo.ocultos.filter((id) => !novos.includes(id)), ...trocados])],
      fixos: (salvo.fixos ?? []).filter((id) => !novos.includes(id) && !trocados.includes(id)),
      tamanhos,
      versao: 3
    };
  }
  var CHAVE_LAYOUT_V2 = "inicio.layoutV2Aplicado";
  function migrarLayout(flag, salvo) {
    return flag ? { usar: salvo, gravarFlag: !1, apagarSalvo: !1 } : { usar: null, gravarFlag: !0, apagarSalvo: salvo !== null };
  }
  function resumoDaInicio(lembretes, temperatura) {
    let partes = [];
    return lembretes > 0 && partes.push(`${lembretes} lembrete${lembretes > 1 ? "s" : ""}`), temperatura !== null && Number.isFinite(temperatura) && partes.push(`${Math.round(temperatura)}° lá fora`), partes.length ? ` · ${partes.join(" · ")}` : "";
  }

  // ../elysium-m/src/lib/semanaDeTreino.ts
  function diasTreinados(historico, agora) {
    let hoje = new Date(agora), doDia = (hoje.getDay() + 6) % 7, chave2 = (d) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`, feitos = new Set(historico.map((h) => chave2(new Date(h.inicio))));
    return Array.from({ length: 7 }, (_, i) => {
      let d = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() - doDia + i);
      return { treinou: feitos.has(chave2(d)), hoje: i === doDia };
    });
  }

  // ../elysium-m/src/lib/gradeInicio.ts
  var FORMA = {
    p: { col: 1, lin: 1 },
    m: { col: 1, lin: 2 },
    l: { col: 2, lin: 1 },
    g: { col: 2, lin: 2 },
    a: { col: 2, lin: 0 }
  }, NOME_DO_TAM = { p: "pequeno", m: "alto", l: "largo", g: "grande", a: "completo" };
  function encaixar(itens, vao) {
    let fim = [0, 0], lugar = {};
    for (let i of itens) {
      let col = i.col === 1 && fim[1] < fim[0] ? 1 : 0, y = i.col === 2 ? Math.max(fim[0], fim[1]) : fim[col];
      lugar[i.id] = { col, y, largo: i.col, alt: Math.max(0, i.alt) }, !(i.alt <= 0) && (i.col === 2 ? fim[0] = fim[1] = y + i.alt + vao : fim[col] = y + i.alt + vao);
    }
    return { lugar, altura: Math.max(0, Math.max(fim[0], fim[1]) - vao) };
  }
  var larguraDe = (l, m) => l === 2 ? m.largura : (m.largura - m.vao) / 2, centro = (l, m) => ({ x: l.col * ((m.largura + m.vao) / 2) + larguraDe(l.largo, m) / 2, y: l.y + l.alt / 2 });
  function levarPara(itens, id, dedo, m) {
    let eu = itens.find((i) => i.id === id), resto = itens.filter((i) => i.id !== id), hoje = itens.map((i) => i.id);
    if (!eu) return hoje;
    let longe = (ordem) => {
      let c = centro(encaixar(ordem, m.vao).lugar[id], m);
      return Math.hypot(c.x - dedo.x, c.y - dedo.y);
    }, melhor = hoje, menor = longe(itens) - 14;
    for (let n = 0; n <= resto.length; n++) {
      let ordem = [...resto.slice(0, n), eu, ...resto.slice(n)], d = longe(ordem);
      d < menor && (menor = d, melhor = ordem.map((i) => i.id));
    }
    return melhor;
  }
  function tamPorPerto(permitidos, w, h, medida) {
    return permitidos.reduce((a, b) => {
      let x = medida(a), y = medida(b);
      return Math.hypot(y.w - w, y.h - h) < Math.hypot(x.w - w, x.h - h) ? b : a;
    });
  }
  var proximoTam = (permitidos, t) => permitidos[(permitidos.indexOf(t) + 1) % permitidos.length] ?? t;
  function lerArranjo(salvo, tams, padrao) {
    let existe = (id) => id in tams, fixos = salvo.versao === 4 ? [] : (salvo.fixos ?? []).filter(existe), ordem = [.../* @__PURE__ */ new Set([...fixos, ...(salvo.ordem ?? []).filter(existe)])], novos = Object.keys(tams).filter((id) => !ordem.includes(id));
    for (let id of novos) {
      let i = padrao.indexOf(id), antes = i > 0 ? padrao.slice(0, i).reverse().find((v) => ordem.includes(v)) : void 0;
      i < 0 ? ordem.push(id) : antes ? ordem.splice(ordem.indexOf(antes) + 1, 0, id) : ordem.unshift(id);
    }
    let tam = {};
    for (let [id, t] of Object.entries(salvo.tam ?? {})) tams[id]?.includes(t) && (tam[id] = t);
    if (salvo.versao !== 4)
      for (let [id, t] of Object.entries(salvo.tamanhos ?? {})) {
        let baixo = (t.alt ?? 200) < 150, quer = t.col === 0.5 ? baixo ? "p" : "m" : baixo ? "l" : "g";
        tams[id]?.includes(quer) && (tam[id] = quer);
      }
    return { versao: 4, ordem, ocultos: [.../* @__PURE__ */ new Set([...(salvo.ocultos ?? []).filter(existe), ...novos.filter((id) => !padrao.includes(id))])], tam };
  }

  // ../elysium-m/src/lib/teclas.ts
  var CORES_TECLA = {
    roxo: ["#8A6BEE", "#4B32A3"],
    azul: ["#4C90F0", "#20489A"],
    verde: ["#35B47A", "#14603D"],
    vermelho: ["#EC6358", "#96241F"],
    laranja: ["#F0904A", "#97410F"],
    rosa: ["#E265A4", "#8C2A62"],
    petroleo: ["#33AFC2", "#115663"],
    grafite: ["#6C789A", "#2C3450"]
  }, TECLAS = {
    camera: ["camera", "roxo"],
    mic: ["microfone", "petroleo"],
    "mic-off": ["microfone", "petroleo"],
    lock: ["cadeado", "azul"],
    monitor: ["pc", "grafite"],
    copy: ["copiar", "laranja"],
    download: ["copiar", "laranja"],
    clipboard: ["prancheta", "rosa"],
    upload: ["prancheta", "rosa"],
    "rotate-ccw": ["desfazer", "roxo"],
    layers: ["janelas", "verde"],
    youtube: ["video", "vermelho"],
    music: ["musica", "laranja"],
    "message-circle": ["mensagem", "petroleo"],
    folder: ["pastas", "azul"],
    target: ["alvo", "azul"],
    clock: ["cronometro", "laranja"],
    maximize: ["telaCheia", "rosa"],
    activity: ["grafico", "grafite"],
    zap: ["raio", "roxo"],
    globe: ["globo", "grafite"],
    chrome: ["globo", "laranja"],
    terminal: ["terminal", "verde"],
    code: ["codigo", "azul"],
    film: ["claquete", "laranja"],
    mail: ["carta", "azul"],
    command: ["engrenagem", "petroleo"],
    moon: ["lua", "roxo"],
    sun: ["sol", "azul"],
    coffee: ["cafe", "laranja"],
    book: ["livro", "petroleo"],
    "shopping-cart": ["sacola", "roxo"],
    list: ["prancheta", "verde"],
    eye: ["alvo", "roxo"],
    repeat: ["engrenagem", "laranja"],
    calendar: ["calendario", "azul"],
    bookmark: ["caderno", "roxo"],
    inbox: ["carta", "verde"],
    "alert-circle": ["sino", "laranja"],
    star: ["estrela", "azul"],
    heart: ["coracao", "grafite"],
    headphones: ["fone", "laranja"],
    gamepad: ["controle", "rosa"],
    // Só da Central do PC e da aba PC.
    "volume-x": ["altofalante", "verde"],
    power: ["energia", "grafite"],
    cpu: ["chip", "verde"],
    "hard-drive": ["disco", "azul"],
    "battery-charging": ["bateria", "laranja"],
    grid: ["apps", "grafite"],
    bell: ["sino", "roxo"],
    send: ["aparelhos", "petroleo"]
  };
  function teclaDe(icone) {
    let [arte, cor] = TECLAS[icone] ?? TECLAS.zap;
    return { xml: arte in DESENHOS2 ? DESENHOS2[arte] : ARTES[arte], cores: CORES_TECLA[cor] };
  }
  var CURTOS = { "Área de trabalho": "Desktop", "Copiar do PC": "Copiar", "Colar no PC": "Colar", "Foco 25 min": "Foco", "Timer 5 min": "Timer" }, nomeNaTecla = (rotulo) => CURTOS[rotulo] ?? rotulo;
  return __toCommonJS(stdin_exports);
})();
