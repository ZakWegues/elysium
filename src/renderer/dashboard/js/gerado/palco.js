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
    COR_DA_MATERIA: () => COR_DA_MATERIA,
    LUZ_DA_CENA: () => LUZ_DA_CENA,
    MEMORIA_VAZIA: () => MEMORIA_VAZIA,
    NOME_DO_PALCO: () => NOME_DO_PALCO,
    agendaDeHoje: () => agendaDeHoje,
    anelSvg: () => anelSvg,
    arteDoPalco: () => arteDoPalco,
    ceuDaHora: () => ceuDaHora,
    condicaoDoTempo: () => condicaoDoTempo,
    corDaMateria: () => corDaMateria,
    desenho: () => desenho,
    diasTreinados: () => diasTreinados,
    duracao: () => duracao,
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
    lerMemoria: () => lerMemoria,
    linhaDoDia: () => linhaDoDia,
    luminancia: () => luminancia,
    manterOrdem: () => manterOrdem,
    menosPalco: () => menosPalco,
    migrarLayout: () => migrarLayout,
    minutosDe: () => minutosDe,
    mistura: () => mistura,
    nivelUv: () => nivelUv,
    paletaViva: () => paletaViva,
    pontoCardeal: () => pontoCardeal,
    pontosDoUso: () => pontosDoUso,
    posicaoDoSol: () => posicaoDoSol,
    relogioArte: () => relogioArte,
    resumoDaInicio: () => resumoDaInicio,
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

  // ../elysium-m/src/widgets/icones.ts
  var svg = (corpo, tam = 24) => `<svg xmlns="http://www.w3.org/2000/svg" width="${tam}" height="${tam}" viewBox="0 0 24 24">${corpo}</svg>`;
  function condicaoDoTempo(icone, descricao, hora) {
    let d = descricao.toLowerCase();
    return icone === "zap" || /tempestade|trovoada/.test(d) ? "tempestade" : /neve|granizo/.test(d) ? "neve" : icone === "droplet" || /chuva|garoa|chuvisco/.test(d) ? "chuva" : /neblina|nevoeiro|bruma/.test(d) ? "neblina" : icone === "cloud" || /nublado|nuvens/.test(d) ? "nublado" : hora >= 18 || hora < 6 ? "noite" : "sol";
  }
  function iconeTempo(c, cor = "#FFFFFF", tam = 24) {
    let nuvem2 = `<path d="M7 18.5h10a4 4 0 0 0 .6-7.96A5.5 5.5 0 0 0 7.1 9.6 4.5 4.5 0 0 0 7 18.5z" fill="${cor}"/>`;
    switch (c) {
      case "sol":
        return svg(`<circle cx="12" cy="12" r="4.6" fill="${cor}"/>${[0, 45, 90, 135, 180, 225, 270, 315].map((a) => `<rect x="11.1" y="1.6" width="1.8" height="3.4" rx=".9" fill="${cor}" transform="rotate(${a} 12 12)"/>`).join("")}`, tam);
      case "noite":
        return svg(`<path d="M20 14.6A8.4 8.4 0 0 1 9.4 4a8.4 8.4 0 1 0 10.6 10.6z" fill="${cor}"/>`, tam);
      case "nublado":
        return svg(nuvem2, tam);
      case "chuva":
        return svg(`<g transform="translate(0 -2.5)">${nuvem2}</g>${[8, 12, 16].map((x) => `<rect x="${x - 0.8}" y="18" width="1.6" height="4" rx=".8" fill="${cor}" transform="rotate(15 ${x} 20)"/>`).join("")}`, tam);
      case "tempestade":
        return svg(`<g transform="translate(0 -3)">${nuvem2}</g><path d="M12.6 14.5 9.6 19h2.6l-1.2 4 4-5.3h-2.6l1.4-3.2z" fill="${cor}"/>`, tam);
      case "neve":
        return svg(`<g transform="translate(0 -3)">${nuvem2}</g>${[8, 12, 16].map((x, i) => `<circle cx="${x}" cy="${19 + i % 2 * 2}" r="1.3" fill="${cor}"/>`).join("")}`, tam);
      case "neblina":
        return svg([8, 12, 16].map((y, i) => `<rect x="${3 + i}" y="${y}" width="${18 - 2 * i}" height="1.8" rx=".9" fill="${cor}"/>`).join(""), tam);
    }
  }
  function hexParaHsv(hex) {
    let m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
    if (!m) return null;
    let n = parseInt(m[1], 16), r = (n >> 16 & 255) / 255, g2 = (n >> 8 & 255) / 255, b = (n & 255) / 255, max = Math.max(r, g2, b), min = Math.min(r, g2, b), d = max - min, h = 0;
    return d && (h = max === r ? (g2 - b) / d % 6 : max === g2 ? (b - r) / d + 2 : (r - g2) / d + 4), { h: (h * 60 + 360) % 360, s: max ? d / max : 0, v: max };
  }
  function hsvParaHex({ h, s, v }) {
    let c = v * s, x = c * (1 - Math.abs(h / 60 % 2 - 1)), mm = v - c, [r, g2, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
    return `#${[r, g2, b].map((k) => Math.round((k + mm) * 255).toString(16).padStart(2, "0")).join("")}`.toUpperCase();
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
  var DESENHOS = {
    cadeado: '<rect x="4" y="10.5" width="16" height="10.5" rx="3" fill="C"/><path d="M7.5 10.5V8a4.5 4.5 0 0 1 9 0v2.5" fill="none" stroke="C" stroke-width="2.4"/>',
    camera: '<path d="M4 7h3.2L9 4.5h6L16.8 7H20a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2z" fill="C"/><circle cx="12" cy="13" r="3.6" fill="none" stroke="#000000" stroke-opacity="0.5" stroke-width="2"/>',
    tocar: '<path d="M3 5.500v13a1 1 0 0 0 1.5.9l9.5-6.500a1 1 0 0 0 0-1.700L4.5 4.600A1 1 0 0 0 3 5.500z" fill="C"/><rect x="16" y="4.5" width="2.6" height="15" rx="1.3" fill="C"/><rect x="20" y="4.5" width="2.6" height="15" rx="1.3" fill="C"/>',
    mudo: '<path d="M3 9.500v5a1 1 0 0 0 1 1h3l4.5 3.800a1 1 0 0 0 1.5-.8v-13a1 1 0 0 0-1.5-.8L7 8.500H4a1 1 0 0 0-1 1z" fill="C"/><path d="M16.5 9.500l5 5M21.5 9.500l-5 5" stroke="C" stroke-width="2.3" stroke-linecap="round"/>',
    lupa: '<circle cx="10.5" cy="10.5" r="6.5" fill="none" stroke="C" stroke-width="2.5"/><path d="M15.5 15.500L21 21" stroke="C" stroke-width="2.8" stroke-linecap="round"/>',
    feito: '<path d="M4.5 12.500l5 5 10-11" fill="none" stroke="C" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>'
  }, desenho = (d, cor) => `<svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">${DESENHOS[d].replace(/"C"/g, `"${cor}"`)}</svg>`;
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
  }, rgbHex = (r, g2, b) => `#${[r, g2, b].map((k) => Math.round(Math.max(0, Math.min(255, k))).toString(16).padStart(2, "0")).join("")}`.toUpperCase();
  function mistura(a, b, t) {
    let [r1, g1, b1] = hexRgb(a), [r2, g2, b2] = hexRgb(b);
    return rgbHex(r1 + (r2 - r1) * t, g1 + (g2 - g1) * t, b1 + (b2 - b1) * t);
  }
  var cinza = (h) => {
    let [r, g2, b] = hexRgb(h), y = 0.3 * r + 0.59 * g2 + 0.11 * b;
    return rgbHex(y, y, y);
  }, tirarCor = (h, t) => mistura(h, cinza(h), t), escurecer = (h, t) => mistura(h, "#000000", t);
  function ceuDaHora(agoraMin, nascer, porDoSol, cond, temp) {
    let n = minutosDe(nascer, 360), p = minutosDe(porDoSol, 1080), fase = faseDoCeu(agoraMin, n, p), dia = fase === "manha" || fase === "meiodia" || fase === "tarde", fundo = CEUS[fase].map((c) => {
      let x = c;
      return cond === "nublado" && (x = tirarCor(x, 0.5)), cond === "neblina" && (x = mistura(tirarCor(x, 0.6), "#9AA3AE", 0.35)), cond === "chuva" && (x = escurecer(tirarCor(x, 0.55), 0.25)), cond === "tempestade" && (x = mistura(escurecer(tirarCor(x, 0.5), 0.45), "#2A1F4A", 0.25)), cond === "neve" && (x = mistura(x, "#DCE8F4", dia ? 0.45 : 0.2)), cond !== "tempestade" && temp <= 14 && (x = mistura(x, "#8FC0EA", dia ? 0.18 : 0.08)), dia && temp >= 31 && (cond === "sol" || cond === "nublado") && (x = mistura(x, "#F08A3C", 0.22)), x;
    }), claro = fundo.reduce((s, c) => s + luminancia(c), 0) / 4 > 0.42;
    return claro || (fundo = fundo.map((c) => {
      let x = c;
      for (; luminancia(x) > 0.3; ) x = escurecer(x, 0.08);
      return x;
    })), {
      fase,
      fundo,
      brilho: [mistura(fundo[3], "#FFFFFF", 0.35), mistura(fundo[1], "#FFFFFF", 0.3)],
      texto: claro ? "#0B2540" : "#FFFFFF",
      suave: claro ? "#0B2540B3" : "#FFFFFFC7"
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
  var g = (id, x2, y2, ...cores) => `<linearGradient id="${id}" x1="0" y1="0" x2="${x2}" y2="${y2}">${cores.map((c, i) => `<stop offset="${i / (cores.length - 1)}" stop-color="${c}"/>`).join("")}</linearGradient>`, bola = (id, claro, meio, fundo) => `<radialGradient id="${id}" cx="0.35" cy="0.3" r="0.75"><stop offset="0" stop-color="${claro}"/><stop offset="0.55" stop-color="${meio}"/><stop offset="1" stop-color="${fundo}"/></radialGradient>`, svg2 = (defs, corpo) => `<svg viewBox="0 0 160 160" xmlns="http://www.w3.org/2000/svg"><defs>${defs}</defs>${corpo}</svg>`, SOL = bola("paSol", "#FFF6CF", "#FFC94F", "#E8861B"), LUA = bola("paLua", "#FFFDF2", "#DAD7E8", "#8582AC"), NUVEM = g("paNu", 0.2, 1, "#FFFFFF", "#AFC2DC"), NUVEM_CINZA = g("paNc", 0.2, 1, "#F1F5FB", "#8296B5"), nuvem = (cor, dx = 0, dy = 0) => {
    let d = "M34 122a22 22 0 0 1 3-44 31 31 0 0 1 58-5 25 25 0 0 1 31 25 19 19 0 0 1-3 24z";
    return `<g transform="translate(${dx} ${dy})"><path d="${d}" fill="#000" opacity="0.2" transform="translate(0 8)"/><path d="${d}" fill="url(#${cor})"/><path d="M46 84a26 26 0 0 1 45-7" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity="0.75"/></g>`;
  }, gota = (x, y) => `<path d="M${x} ${y}c5 8 8 12 8 17a8 8 0 0 1-16 0c0-5 3-9 8-17z" fill="url(#paGo)"/><path d="M${x - 3} ${y + 14}a4 4 0 0 0 2 6" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity="0.8"/>`, crateras = '<g fill="#7471A0" opacity="0.32"><circle cx="66" cy="60" r="9"/><circle cx="96" cy="88" r="13"/><circle cx="92" cy="48" r="6"/><circle cx="62" cy="98" r="7"/></g>', estrelas = '<g fill="#fff"><circle cx="22" cy="36" r="2.4"/><circle cx="34" cy="126" r="1.8"/><circle cx="146" cy="30" r="2.4"/><circle cx="12" cy="84" r="1.5"/><circle cx="140" cy="126" r="1.6"/></g>', ARTES = {
    sol: svg2(SOL + NUVEM, `<circle cx="96" cy="70" r="43" fill="#000" opacity="0.14"/><circle cx="96" cy="62" r="43" fill="url(#paSol)"/><path d="M70 44a34 34 0 0 1 22-14" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity="0.6"/>${nuvem("paNu")}`),
    chuva: svg2(SOL + NUVEM_CINZA + g("paGo", 0.2, 1, "#D9F0FF", "#4E9BE8"), `<circle cx="104" cy="42" r="30" fill="url(#paSol)"/>${nuvem("paNc", 0, -22)}${gota(50, 112)}${gota(80, 122)}${gota(110, 112)}`),
    lua: svg2(LUA, `${estrelas}<circle cx="80" cy="84" r="49" fill="#000" opacity="0.22"/><circle cx="80" cy="76" r="49" fill="url(#paLua)"/>${crateras}<path d="M46 54a42 42 0 0 1 24-20" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity="0.65"/>`),
    cartas: svg2(
      g("paC1", 0.4, 1, "#FFFFFF", "#D3CAF5") + g("paC2", 0.4, 1, "#BFAEF5", "#8F79DB") + g("paC3", 0.4, 1, "#927BDE", "#5F49B0"),
      '<rect x="52" y="30" width="84" height="104" rx="15" fill="#000" opacity="0.2" transform="rotate(13 94 82)"/><rect x="52" y="22" width="84" height="104" rx="15" fill="url(#paC3)" transform="rotate(13 94 74)"/><rect x="42" y="25" width="84" height="104" rx="15" fill="url(#paC2)" transform="rotate(4 84 77)"/><g transform="rotate(-6 71 81)"><rect x="28" y="34" width="86" height="106" rx="15" fill="#000" opacity="0.18"/><rect x="28" y="28" width="86" height="106" rx="15" fill="url(#paC1)"/><rect x="44" y="46" width="38" height="7" rx="3.5" fill="#B5A7E6"/><rect x="44" y="60" width="24" height="7" rx="3.5" fill="#D5CBF6"/><path d="M46 100c9-29 17-29 25 0s16 29 25 0" fill="none" stroke="#5B43B4" stroke-width="6" stroke-linecap="round"/></g>'
    ),
    livro: svg2(
      g("paL1", 0.3, 1, "#FFFFFF", "#D9D0F4") + g("paL2", 0.3, 1, "#F6F1FF", "#C3B6EC") + g("paL3", 0.3, 1, "#FFB45E", "#E0702E"),
      '<ellipse cx="80" cy="130" rx="60" ry="8" fill="#000" opacity="0.26"/><path d="M14 46q34-10 66 6 32-16 66-6v76q-34-8-66 8-32-16-66-8z" fill="url(#paL3)"/><path d="M22 38q30-8 58 8v76q-28-14-58-8z" fill="url(#paL1)"/><path d="M138 38q-30-8-58 8v76q28-14 58-8z" fill="url(#paL2)"/><path d="M80 46v76" stroke="#8F79DB" stroke-width="2.5" opacity="0.55"/><path d="M33 56q18-3 36 5M33 71q18-3 36 5M33 86q14-2 26 2" fill="none" stroke="#9A88DD" stroke-width="5" stroke-linecap="round"/><path d="M92 88q10-26 18-6t18-14" fill="none" stroke="#E0702E" stroke-width="5" stroke-linecap="round"/><path d="M110 40v28l8-6 8 7V39q-8-1-16 1z" fill="#FF7A59"/>'
    ),
    pc: svg2(
      g("paMt", 0.3, 1, "#6B748B", "#1D212C") + g("paTl", 1, 1, "#6CBBFF", "#3445C6"),
      '<ellipse cx="80" cy="144" rx="52" ry="7" fill="#000" opacity="0.28"/><path d="M68 106h24l5 26H63z" fill="#343A49"/><rect x="46" y="128" width="68" height="10" rx="5" fill="url(#paMt)"/><rect x="14" y="26" width="132" height="86" rx="13" fill="url(#paMt)"/><path d="M27 28h106" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity="0.35"/><rect x="21" y="33" width="118" height="69" rx="7" fill="url(#paTl)"/><path d="M21 88l31-26 22 19 25-28 40 34v8a7 7 0 0 1-7 7H28a7 7 0 0 1-7-7z" fill="#141C5C" opacity="0.55"/><path d="M27 38h62L55 70 27 70z" fill="#fff" opacity="0.15"/>'
    ),
    calendario: svg2(
      g("paPa", 0.3, 1, "#FFFFFF", "#F0DDBB") + g("paTo", 0.3, 1, "#FF9F62", "#CC4D24") + g("paAr", 0, 1, "#F5F6FA", "#8C93A3"),
      '<g transform="rotate(5 80 82)"><rect x="24" y="38" width="112" height="104" rx="20" fill="#000" opacity="0.22"/><rect x="24" y="30" width="112" height="104" rx="20" fill="url(#paPa)"/><path d="M24 62V50a20 20 0 0 1 20-20h72a20 20 0 0 1 20 20v12z" fill="url(#paTo)"/><path d="M36 40a14 14 0 0 1 10-5h50" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity="0.6"/><rect x="48" y="20" width="11" height="26" rx="5.5" fill="url(#paAr)"/><rect x="101" y="20" width="11" height="26" rx="5.5" fill="url(#paAr)"/><g fill="#D9BE90"><rect x="40" y="76" width="17" height="14" rx="5"/><rect x="66" y="76" width="17" height="14" rx="5"/><rect x="40" y="100" width="17" height="14" rx="5"/></g><circle cx="104" cy="102" r="20" fill="#000" opacity="0.14"/><circle cx="104" cy="98" r="20" fill="url(#paTo)"/><path d="M95 98l7 7 12-14" fill="none" stroke="#fff" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round"/></g>'
    )
  }, RAIO = '<path d="M84 92L58 126h17l-9 28 33-40H81l12-22z" fill="#000" opacity="0.18" transform="translate(0 4)"/><path d="M84 88L58 122h17l-9 28 33-40H81l12-22z" fill="url(#paRa)"/>', ARTES_DO_TEMPO = {
    sol: svg2(SOL, `<g stroke="#FFD76A" stroke-width="5" stroke-linecap="round" opacity="0.6">${[0, 45, 90, 135, 180, 225, 270, 315].map((a) => `<path d="M80 20v-5" transform="rotate(${a} 80 80)"/>`).join("")}</g><circle cx="80" cy="86" r="46" fill="#000" opacity="0.13"/><circle cx="80" cy="80" r="46" fill="url(#paSol)"/><path d="M52 62a36 36 0 0 1 22-16" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity="0.6"/>`),
    solNuvem: ARTES.sol,
    lua: ARTES.lua,
    luaNuvem: svg2(LUA + NUVEM, `${estrelas}<circle cx="96" cy="60" r="40" fill="url(#paLua)"/><g transform="translate(16 -14)">${crateras}</g>${nuvem("paNu")}`),
    nuvem: svg2(NUVEM + NUVEM_CINZA, `<g transform="translate(34 -26) scale(0.8)">${nuvem("paNc")}</g>${nuvem("paNu")}`),
    chuva: ARTES.chuva,
    chuvaNoite: svg2(LUA + NUVEM_CINZA + g("paGo", 0.2, 1, "#D9F0FF", "#4E9BE8"), `<circle cx="104" cy="42" r="28" fill="url(#paLua)"/>${nuvem("paNc", 0, -22)}${gota(50, 112)}${gota(80, 122)}${gota(110, 112)}`),
    raio: svg2(NUVEM_CINZA + g("paGo", 0.2, 1, "#D9F0FF", "#4E9BE8") + g("paRa", 0.2, 1, "#FFF0A8", "#F5A623"), `${nuvem("paNc", 0, -26)}${RAIO}${gota(46, 110)}${gota(116, 110)}`)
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
    return svg2(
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

  // ../elysium-m/src/lib/layoutInicio.ts
  var CARDS_PADRAO_V2 = ["sugestoes", "hoje", "computador", "musica", "atalhos"], CARDS_PADRAO_V3 = ["clima", "musica", "dia", "academia", "rapida", "computador"], TROCADOS = ["sugestoes", "hoje"];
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
  return __toCommonJS(stdin_exports);
})();
