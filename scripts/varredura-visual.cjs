// Fotografa todas as telas do PC (dashboard, janela e cápsula do Lume) numa janela escondida, com
// dados inventados, e lista o que está torto. Precisa do `npm run build` antes.
//   node scripts/varredura-visual.cjs                                   tudo, uma passada por vez
//   node scripts/varredura-visual.cjs --tela=chat --pele=basico --modo=claro --tam=1280x800
//   node scripts/varredura-visual.cjs --relatorio                       só junta o que já foi medido
// `--tela=ajustes*` pega um grupo; `--lista` mostra os nomes; SAIDA muda a pasta das fotos.
const M = require("./varredura/motor.cjs"), { app } = require("electron"), path = require("path"), fs = require("fs");

const TAMANHOS = [{ id: "900x640", w: 900, h: 640 }, { id: "1280x800", w: 1280, h: 800 }, { id: "1920x1080", w: 1920, h: 1080 }];
const CARTAO = (t) => `estadoCards = { ordem: Object.keys(CARDS), ocultos: [], fixos: [], tamanhos: {}, versao: 3, tam: Object.fromEntries(Object.keys(CARDS).map((id) => [id, "${t}"])) }; inicioAtualizadoEm = Date.now(); switchView("inicio"); await atualizarInicio();`;
const est = (...rotas) => `await estCarregar(); est.pilha = ${JSON.stringify([{ nome: "inicio" }, ...rotas])}; switchView("estudo");`;
const quiz = `await estCarregar(); est.sessao = null; est.pilha = [{ nome: "inicio" }]; switchView("estudo"); await espera(250); await estComecar(...EST_COMECOS.conta); await espera(250);`;
const treino = `switchView("academia"); await espera(300); if (!acad.ativo) acadComecar(acad.copia.treinos[0]); acadIr({ t: "treino" }); await espera(200);`;
const aj = (id, aba) => `switchView("ajustes"); mostrarPagina("${id}"${aba ? `, "${aba}"` : ""});`;
const T = (id, js, mais) => ({ id, js, ...mais });

const PAINEL = [
  T("inicio", `estadoCards = estadoDeFabrica(); inicioAtualizadoEm = Date.now(); switchView("inicio"); await atualizarInicio();`),
  ...["p", "m", "l", "g", "a"].map((t) => T("inicio-widgets-" + t, CARTAO(t))),
  T("inicio-personalizar", `switchView("inicio"); abrirPersonalizar();`),
  T("chat-presets", `switchView("chat"); abrirPresets(true);`, { raiz: "#preset-pop" }),
  T("clima", `switchView("inicio"); document.getElementById("home-clima-chip").click();`),
  T("musica", `abrirMusica("sugestoes");`),
  T("paleta", `abrirPaleta();`), T("paleta-atalhos", `abrirAjudaDeAtalhos();`),
  T("chat-vazio", `switchView("chat"); switchChatMode("ai"); mostrarChatVazio();`),
  T("chat", `switchView("chat"); switchChatMode("ai"); await openConversation("c1", true);`, { comDado: true }),
  T("chat-mudo", `switchView("chat"); switchChatMode("ai"); await openConversation("c1", true); pintarMudo(true);`, { comDado: true }),
  T("chat-busca", `switchView("chat"); switchChatMode("ai"); await openConversation("c1", true); abrirBuscaNoChat();`, { comDado: true }),
  T("chat-anexos", `switchView("chat"); switchChatMode("ai"); anexosPendentes = [{ nome: "foto-do-quadro-da-aula-de-hoje.png", tipo: "arquivo" }, { nome: "lista.txt", tipo: "texto" }]; desenharAnexos();`),
  T("chat-modos", `switchView("chat"); switchChatMode("ai"); abrirListaModos();`, { raiz: "#modo-pop" }),
  T("chat-pensando", `switchView("chat"); switchChatMode("ai"); mostrarPensando(true); mostrarStop();`),
  T("conversas", `switchView("chat"); switchChatMode("ai"); abrirConversas(true);`, { raiz: "#conv-pop" }),
  T("recados", `switchView("chat"); switchChatMode("self");`),
  T("voz", `switchView("chat"); switchChatMode("ai"); abrirZonaDeVoz();`),
  T("hoje", `switchView("hoje");`), T("hoje-tarefas", `switchView("hoje"); await abrirTarefasCheia();`),
  T("hoje-tarefa-nova", `switchView("hoje"); await abrirTarefasCheia(); formTarefaCheia(null);`),
  T("hoje-habito-novo", `switchView("hoje"); formHabito();`), T("hoje-meta-nova", `switchView("hoje"); formMeta();`), T("hoje-semana", `switchView("hoje"); await abrirRevisaoSemana();`),
  T("plano", `switchView("hoje"); await carregarHoje(); abrirPlano(planosHoje.find((p) => p.tipo === "compras").id);`, { comDado: true }), T("plano-filmes", `switchView("hoje"); await carregarHoje(); abrirPlano(planosHoje.find((p) => p.tipo === "filmes").id);`, { comDado: true }), T("plano-novo", `switchView("hoje"); novoPlano();`),
  T("rotinas", `abrirRotinas();`), T("rotina-nova", `abrirRotinas(); await espera(200); abrirFormRotina();`),
  T("estudo", est()), T("estudo-materias", est({ nome: "materias" })), T("estudo-materia", est({ nome: "materia", id: "hist" })), T("estudo-tema", est({ nome: "materia", id: "port" }, { nome: "tema", id: "port-interpretacao-de-texto" })),
  T("estudo-matematica", est({ nome: "matematica" })), T("estudo-questao", quiz), T("estudo-questao-respondida", quiz + `estEscolher(0); estSeguir();`), T("estudo-resultado", quiz + `est.sessao.questoes.forEach((q, i) => { est.sessao.resp[q.id] = i % 2 ? q.c : 0; }); await estTerminar();`),
  T("estudo-cartoes", est({ nome: "cartoes", i: 0, certos: 0 })), T("estudo-desempenho", est({ nome: "desempenho" })), T("estudo-leituras", est({ nome: "leituras" })), T("estudo-obra", est({ nome: "leituras" }, { nome: "obra", id: "conselhos-a-minha-filha" })),
  T("estudo-provas", est({ nome: "provas" })), T("estudo-redacao", est({ nome: "redacao" })), T("estudo-escrever", est({ nome: "redacao" }, { nome: "escrever", prova: "enem", tema: "Os desafios da mobilidade nas grandes cidades" })), T("estudo-criterios", est({ nome: "criterios", prova: "enem" })),
  T("estudo-cartao-novo", `switchView("estudo"); formCartao();`), T("estudo-plano-novo", `switchView("estudo"); formPlanoDeEstudo("Física");`),
  T("academia", `acad.ativo = null; acad.tela = { t: "inicio" }; switchView("academia");`), T("academia-previa", `switchView("academia"); await espera(300); acadPrevia(acad.copia.treinos[0]);`, { comDado: true }),
  T("academia-historico", `switchView("academia"); await espera(300); acadIr({ t: "historico", h: acad.copia.historico[0] });`, { comDado: true }), T("academia-ficha", `switchView("academia"); await espera(300); acadIr({ t: "ficha" });`),
  T("academia-editar-ficha", `switchView("academia"); await espera(300); acadEditarFicha(acad.copia.treinos[0].id);`, { comDado: true }), T("academia-biblioteca", `switchView("academia"); await espera(300); void acadBiblioteca("Escolher exercício", []);`), T("academia-exercicio", `switchView("academia"); await espera(300); acadComoFazer("Supino sentado na máquina");`),
  T("academia-treino", treino, { comDado: true }), T("academia-resumo", treino + `acadIr({ t: "resumo", fim: Date.now() + 3e6 });`, { comDado: true }),
  T("jogos", `jg.oferta = ""; switchView("jogos"); await espera(400);`), T("jogos-promocoes", `switchView("jogos"); await espera(400); if (jg.r) { jg.oferta = "promo"; jgPintarOfertas(); jgEl("loja-topo").scrollIntoView(); }`), T("jogos-lista", `switchView("jogos"); await espera(400); if (jg.r) { jg.oferta = "lista"; jgPintarOfertas(); jgEl("loja-topo").scrollIntoView(); }`),
  T("jogos-ficha", `switchView("jogos"); await espera(400); jgAbrirFicha("j1");`, { comDado: true }), T("jogos-lume", `switchView("jogos"); await espera(400); jgAbrirLume("xadrez");`), T("jogos-procurar", `switchView("jogos"); await espera(400); jgProcurarNaLoja();`),
  T("central", `abrirCentral();`),
  ...["programas", "processos", "energia", "transferencia", "lembretes", "memoria", "presets", "janelas", "armazenamento", "rede"].map((p) => T("pc-" + p, `abrirCentral(); await abrirPainelPc("${p}");`)),
  T("ajustes", `switchView("ajustes"); document.getElementById("aj").classList.remove("dentro");`),
  ...[["voce"], ["ely", "conversa"], ["ely", "voz"], ["ely", "ouvir"], ["ely", "modos"], ["ely", "comandos"], ["lume", "jeito"], ["lume", "dados"], ["lume", "senhas"], ["lume", "ensinar"], ["aparencia"], ["avisos"], ["pc", "cerebro"], ["pc", "chaves"], ["pc", "atalhos"], ["pc", "windows"], ["conexao"], ["sobre"], ["perigo"]]
    .map(([id, aba]) => T(`ajustes-${id}${aba ? "-" + aba : ""}`, aj(id, aba))),
  T("conheca", `abrirConheca(false);`), T("conheca-destaque", `abrirConheca(false); mostrarDestaque(0);`),
  T("confirmar", `switchView("hoje"); void uConfirmar("Apagar a conversa?", "Ela some daqui e do celular. Não dá para desfazer.", { sim: "Apagar", perigo: true });`), T("aviso-curto", `switchView("inicio"); showToast("Recado mandado para o celular.");`),
];
const PRIMEIRA = [0, 1, 2, 3].map((p) => T("primeira-abertura-" + (p + 1), `abrirPrimeiraVez(${p});`));
/** O que sobra de uma tela não pode aparecer na foto da próxima. */
const LIMPAR = `const espera = (ms) => new Promise((ok) => setTimeout(ok, ms)); fecharGaveta(); fecharPaleta(); fecharTarefasCheia(); fecharListaModos(); fecharBuscaNoChat(); abrirConversas(false); abrirPresets(false); document.querySelectorAll("#pvez,#cnh,.u-veu,.confirma-veu").forEach((e) => e.remove());
  if (document.getElementById("home-personalizar")?.childElementCount) document.getElementById("home-personalizar").classList.remove("aberto", "open"); acad.ativo = null; anexosPendentes = []; desenharAnexos(); mostrarPensando(false);`;

const MANDAR = { tema: (c) => ({ tema: "basico-elisio", design: c.pele, claro: c.modo === "claro", movimento: "nunca", cor: "#f0b955", ms: 250 }) };
const TAREFA = { trabalhando: true, pedido: "Abrir o boletim da escola", agora: "Clicando em Notas", parte: { de: 1, total: 2 }, passos: ["Abrir o navegador", "Entrar no site da escola", "Clicar em Notas"].map((texto) => ({ texto })), pergunta: "", confirma: "", fim: null };
const LUME = [
  T("lume-janela", "", {}), T("lume-janela-vivo", "", { canais: [["lume:aovivo-estado", true]] }), T("lume-janela-olho", "", { canais: [["lume:aovivo-estado", true], ["lume:olho-estado", true]] }),
  T("lume-janela-trabalhando", "", { canais: [["lume:tarefa", TAREFA]] }),
  T("lume-janela-vigia", "", { canais: [["lume:tarefa", { ...TAREFA, trabalhando: false, passos: [], vigias: [{ id: "a", condicao: "o download terminar", em: 0 }, { id: "b", condicao: "a partida for encontrada", em: 0 }] }]] }),
  T("lume-janela-conversa", "", { canais: [["lume:tarefa", { ...TAREFA, trabalhando: false, passos: [] }], ["voice:transcript", "O que tem na minha tela?"], ["chat:reply", "Um documento aberto com o trabalho de história e uma aba de vídeo pausada."], ["lume:confirmar", { id: "x", texto: "Posso fechar o vídeo?" }]] }),
  ...["jeito", "dados", "senhas", "tarefas"].map((a) => T("lume-ajustes-" + a, `if (!document.body.classList.contains("ajustando")) document.getElementById("abrir-ajustes").click(); document.querySelector('[data-aba="${a}"]').click();`)),
];
const CAPSULA = [
  T("capsula", ""), T("capsula-ideias", "", { canais: [["lume:sugestoes", { app: "Classroom", pedidos: ["O que eu tenho que entregar?", "Abre a tarefa mais próxima", "Resume o último aviso"] }]] }), T("capsula-ouvindo", "", { canais: [["voice:state", "listening"], ["voice:parcial", "Abre o boletim da escola"]] }), T("capsula-trabalhando", "", { canais: [["lume:tarefa", TAREFA]] }),
  T("capsula-resposta", "", { canais: [["voice:state", "idle"], ["voice:transcript", "Vai chover hoje?"], ["voice:reply", "Vai sim, no fim da tarde. Leve guarda-chuva."]] }), T("capsula-confirmar", "", { canais: [["lume:confirmar", { id: "x", texto: "Posso apagar os 3 arquivos da pasta Trabalhos?" }]] }),
].map((t) => ({ ...t, raiz: "body" })); // a cápsula é pequena de propósito: o resto da janela é vazio mesmo

async function rodar() {
  const f = M.filtros(), pasta = path.join(process.env.SAIDA ?? M.pastaPadrao, "pc"), partes = [["painel", PAINEL], ["primeira", PRIMEIRA], ["lume", LUME], ["capsula", CAPSULA]];
  if (f.lista) { console.log(partes.flatMap(([, l]) => l.map((t) => t.id)).join("\n")); return; }
  if (!f.relatorio) {
    const pc = require("./varredura/pc-de-mentira.cjs"); await pc.ligar(); pc.ligarIpc();
    const { ipcMain } = require("electron"), R = path.join(pc.RAIZ, "dist", "renderer");
    const combos = [];
    for (const pele of ["basico", "colorido"]) for (const modo of ["claro", "escuro"]) combos.push({ pele, modo, estado: "cheio" });
    for (const estado of ["vazio", "carregando", "erro"]) for (const pele of ["basico", "colorido"]) combos.push({ pele, modo: "escuro", estado });
    for (const combo of combos) for (const [parte, lista] of partes) {
      const telas = lista.filter((t) => f.quer("tela", t.id)); if (!telas.length || !f.quer("pele", combo.pele) || !f.quer("modo", combo.modo) || !f.quer("estado", combo.estado) || (parte !== "painel" && combo.estado !== "cheio" && !(parte === "lume" && combo.estado === "vazio"))) continue;
      const doLume = parte === "lume" || parte === "capsula", tamanhos = (combo.estado === "cheio" ? TAMANHOS : [TAMANHOS[1]]).filter((t) => f.quer("tam", t.id) && (parte !== "capsula" || t.id === "1280x800"));
      const jan = await M.abrirJanela({ preload: path.join(R, `preload-${doLume ? "lume" : "dashboard"}.js`), relogio: pc.RELOGIO }), manda = (c, ...a) => jan.j.webContents.send(c, ...a);
      pc.janelas.set(jan.j.webContents.id, { estado: combo.estado, troca: {}, config: { temaModo: combo.modo, designInicio: combo.pele, designCentral: combo.pele, designIcones: combo.pele, lumeDesign: combo.pele } });
      await jan.j.loadFile(path.join(R, parte === "lume" ? "lume-janela.html" : parte === "capsula" ? "lume.html" : "dashboard.html"));
      if (!doLume) { manda("dash:telemetry", pc.TELE); await jan.assentar(900); }
      await M.passada({ jan, pasta, combo: { ...combo, parte: f.tela ? parte + "-" + f.tela.join("_").replace(/\*/g, "").slice(0, 80) : parte }, telas, tamanhos, alvoMinimo: 28, paginasEm: "1280x800", irPara: async (t) => {
        if (doLume) {
          await jan.j.webContents.reload(); await new Promise((ok) => jan.j.webContents.once("did-finish-load", ok));
          manda("lume:tema", MANDAR.tema(combo)); if (parte === "capsula") manda("lume:abrir", { ...MANDAR.tema(combo), cursor: { x: 640, y: 400 }, tela: { w: 1280, h: 800 } });
          await M.pausa(150); for (const [c, ...a] of t.canais ?? []) manda(c, ...a); await M.pausa(450);
        }
        await jan.js(`(async () => { ${doLume ? "" : LIMPAR} ${t.js} })()`);
      } });
      jan.fechar();
    }
  }
  const js = path.join(__dirname, "..", "src", "renderer"), arquivos = fs.readdirSync(path.join(js, "dashboard", "js")).filter((a) => a.endsWith(".js")).map((a) => path.join("dashboard", "js", a)).concat(["dashboard.html", "lume.html", "lume-janela.html"]).map((a) => ({ a: a.replace(/\\/g, "/"), t: fs.readFileSync(path.join(js, a), "utf8") })), achado = new Map();
  /** O arquivo que mais fala da classe mais funda do seletor. */
  const arquivoDe = (sel) => {
    if (achado.has(sel)) return achado.get(sel);
    let melhor = "";
    for (const nome of (sel.match(/[#.][\w-]+/g) ?? []).reverse()) {
      const re = new RegExp(`[^\\w-]${nome.slice(1)}(?![\\w-])`, "g"), por = arquivos.map((x) => ({ a: x.a, n: (x.t.match(re) ?? []).length })).filter((x) => x.n).sort((x, y) => y.n - x.n);
      if (por.length && !/^\.u-/.test(nome)) { melhor = por.slice(0, 2).map((x) => x.a).join(", "); break; }
    }
    achado.set(sel, melhor || "dashboard/js/ui.js"); return achado.get(sel);
  };
  M.relatorio({ app: "PC", pasta, comando: "node scripts/varredura-visual.cjs", origem: (d) => ({ chave: d.seletor, arquivo: d.tipo === "erro no console" ? "" : arquivoDe(d.seletor) }) });
}
app.whenReady().then(rodar).then(() => app.exit(0), (e) => { console.error(e); app.exit(1); });
app.on("window-all-closed", () => {});
