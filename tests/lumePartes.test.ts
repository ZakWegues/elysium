import { describe, expect, it, vi } from "vitest";
vi.mock("electron", () => ({ app: { getPath: () => "." }, shell: {}, nativeImage: {} }));
import { acrescimo, dividir, emPartes, noPassado, resumir } from "../src/services/lume/partes";
import { entender, pesquisaDireta } from "../src/services/lume/rapido";
import { parteDaEly } from "../src/services/lume/ponte";
import { contaDe } from "../src/services/lume/conta";
import { jaFez, mensagemNaBusca, motivoParaConfirmar } from "../src/services/lume/regras";
import type { Fim } from "../src/services/lume/tipos";

const p = (t: string, programas: string[] = []) => dividir(t, programas).partes;
const ok = (texto: string): Fim => ({ fim: "feito", texto });

describe("um pedido com várias coisas vira uma lista (24/12)", () => {
  it("quem fala procura a palavra: 'o negócio, a Play Store' é uma coisa só", () => {
    const um: [string, string][] = [
      ["abre o negócio, a Play Store", "abre a Play Store"], ["abre o negócio a Play Store", "abre a Play Store"], ["abre aquele trem lá, o YouTube", "abre o YouTube"],
      ["abre o app, o Spotify", "abre o Spotify"], ["abre a coisa, como é que é, a Play Store", "abre a Play Store"], ["abre aí o negócio, é, a Play Store", "abre a Play Store"],
      ["abre o, a Play Store", "abre a Play Store"], ["abre a... a Play Store", "abre a Play Store"], ["abre, abre a Play Store", "abre a Play Store"], ["abre o negócio, abre a Play Store", "abre a Play Store"],
      ["abre o negócio, tipo, a Play Store", "abre a Play Store"], ["clica no negócio, no botão azul", "clica no botão azul"],
      ["eu tava vendo um vídeo agora, abre a Play Store", "abre a Play Store"], ["cara, eu não sei o que aconteceu aqui, abre a Play Store", "abre a Play Store"],
    ];
    for (const [dito, sai] of um) expect(p(dito), dito).toEqual([sai]);
    expect(p("abre o negócio, a Play Store, e pesquisa Roblox")).toEqual(["abre a Play Store", "pesquisa Roblox"]);
  });
  it("o que é pedido de verdade continua inteiro", () => {
    expect(p("abre o YouTube, a Play Store")).toEqual(["abre o YouTube", "abre a Play Store"]);
    expect(p("abre o jogo e a Play Store")).toEqual(["abre o jogo", "abre a Play Store"]);
    expect(p("escreve que eu vi o negócio, a loja nova")).toEqual(["escreve que eu vi o negócio, a loja nova"]);
    expect(p("pesquisa o negócio, a empresa do Musk")).toEqual(["pesquisa o negócio, a empresa do Musk"]);
    // O que ele contou antes faz falta: "ele" é o link.
    expect(p("eu recebi um link no WhatsApp, abre ele")).toEqual(["eu recebi um link no WhatsApp, abre ele"]);
  });
  it("abre X, Y e Z", () => {
    expect(p("abre a calculadora, as notas e o navegador")).toEqual(["abre a calculadora", "abre as notas", "abre o navegador"]);
    expect(p("Abre o YouTube e o GitHub")).toEqual(["Abre o YouTube", "abre o GitHub"]);
    expect(p("abre discord, spotify, brave", ["Discord", "Spotify", "Brave"])).toEqual(["abre discord", "abre spotify", "abre brave"]);
    expect(p("abre youtube e github")).toEqual(["abre youtube", "abre github"]);
  });
  it("coisas diferentes, do jeito que ele fala", () => {
    expect(p("abre as notas e escreve comprar pão, depois pesquisa receita de bolo no navegador, liga o modo noturno nos ajustes, cria uma pasta chamada Viagem nos arquivos e manda um oi pra Ana"))
      .toEqual(["abre as notas", "escreve comprar pão", "pesquisa receita de bolo no navegador", "liga o modo noturno nos ajustes", "cria uma pasta chamada Viagem nos arquivos", "manda um oi pra Ana"]);
    expect(p("abre o navegador aí pesquisa gatos aí abre as notas e escreve gatos são legais")).toEqual(["abre o navegador", "pesquisa gatos", "abre as notas", "escreve gatos são legais"]);
    expect(p("Abre a calculadora. Depois disso, faz 12 vezes 8 e escreve o resultado nas notas")).toEqual(["Abre a calculadora", "faz 12 vezes 8", "escreve o resultado nas notas"]);
    expect(p("abre o github e depois coloca uma música")).toEqual(["abre o github", "coloca uma música"]);
  });
  it("o que não se divide", () => {
    for (const t of ["abre aí o YouTube", "entra na parte do chat", "clica em Salvar e depois em Fechar", "preenche o nome com Zak e a cidade com Curitiba", "digita a senha 1234 e entra", "escreve pra Maria: chego às 8, mas não envia",
      "coloca o fone no carrinho, mas não compra", "desliga a vibração e a luz, deixa o som", "abre a pasta de fotos e vídeos", "escreve oi e manda", "fecha o documento salvando", "abre o arquivo que eu baixei ontem e hoje",
      'escreve "abre a porta, depois fecha a janela"', "escreve pro Pedro: compra pão, leva o cachorro e fecha a porta", "o que tem na minha tela?"]) expect(p(t), t).toEqual([t]);
  });
  it("a restrição sai da lista e vale para todas", () => {
    expect(dividir("abre as notas e a calculadora, mas não abre o navegador")).toEqual({ partes: ["abre as notas", "abre a calculadora"], restricao: "não abre o navegador" });
    expect(dividir("abre o gmail e escreve um e-mail pro professor, mas não envia").restricao).toBe("não envia");
  });
  it("jogo e o começo dele ficam juntos", () => {
    expect(p("abre o geoguessr e joga uma partida solo")).toHaveLength(1);
    expect(p("abre o spotify, abre o geoguessr e joga uma partida solo")).toEqual(["abre o spotify", "abre o geoguessr e joga uma partida solo"]);
  });
  it("mais uma coisa no meio da tarefa não é correção", () => {
    expect(acrescimo("e depois abre o YouTube")).toEqual(["abre o YouTube"]);
    expect(acrescimo("quando acabar, abre as notas e escreve pronto")).toEqual(["abre as notas", "escreve pronto"]);
    for (const t of ["não, o outro", "abre o outro", "depois da vírgula", "e o de baixo"]) expect(acrescimo(t), t).toBeNull();
  });
});

describe("uma parte por vez", () => {
  const rodar = (fila: string[], fazer: (t: string, c: string) => Fim, extra = {}) => emPartes({ fila, restricao: "", sinal: new AbortController().signal, fazer: async (t, c) => fazer(t, c), ...extra });
  it("faz todas, e a que falha não derruba as outras", async () => {
    const feitas: string[] = [], r = await rodar(["abre o Photoshop", "abre a calculadora"], (t) => { feitas.push(t); return /photo/i.test(t) ? { fim: "erro", texto: "Não achei o Photoshop." } : ok("Abri."); });
    expect(feitas).toHaveLength(2);
    expect(r.fim).toEqual({ fim: "feito", texto: "Abri a calculadora. Não deu: abre o Photoshop (Não achei o Photoshop)." });
  });
  it("a que depende da que falhou não é inventada", async () => {
    const r = await rodar(["vê o endereço da festa", "pesquisa ele no navegador", "abre as notas"], (t) => (/festa/.test(t) ? { fim: "erro", texto: "não achei" } : ok("Abri.")));
    expect(r.feitas.map((f) => f.r.fim)).toEqual(["erro", "erro", "feito"]);
  });
  it("a parte seguinte sabe o resultado da anterior", async () => {
    let visto = ""; await rodar(["faz 12 vezes 8", "escreve o resultado nas notas"], (t, c) => { if (/escreve/.test(t)) visto = c; return ok("Deu 96."); });
    expect(visto).toContain("Deu 96"); expect(visto).not.toContain("em separado");
  });
  it("parou no meio: diz o que ficou e continua dali", async () => {
    const fila = ["abre a", "abre b", "abre c"], r = await rodar(fila, (t) => (t === "abre b" ? { fim: "parado", texto: "Você mexeu no mouse, então parei." } : ok("Abri.")));
    expect(r.fim.texto).toContain("Faltou: abre b e abre c");
    const vistas: string[] = []; await rodar(fila, (t) => { vistas.push(t); return ok("Abri."); }, { feitas: r.feitas });
    expect(vistas).toEqual(["abre b", "abre c"]);
  });
  it("a fila cresce no meio; uma só responde como sempre", async () => {
    const fila = ["abre a"]; let n = 0; const r = await rodar(fila, () => { if (!n++) fila.push("abre b"); return ok("Abri."); });
    expect(r.fim.texto).toBe("Abri a e b.");
    expect((await rodar(["abre a"], () => ok("Feito assim."))).fim.texto).toBe("Feito assim.");
  });
  it("muitas: resumo curto, com as respostas", () => {
    const f = ["abre as notas", "escreve oi", "liga o modo noturno", "quanto é 2 mais 2?"].map((parte) => ({ parte, r: ok(/2/.test(parte) ? "Dá 4." : "Feito.") }));
    expect(resumir(f)).toBe("Pronto, fiz as 4 coisas. Dá 4.");
  });
});

it("\"ele\" vira o valor que já apareceu, nunca um inventado", async () => {
  const rodar = async (fala: string, parte: string, valor: string) => {
    const vistas: string[] = [];
    await emPartes({ fila: ["vê a mensagem", parte], restricao: "", sinal: new AbortController().signal, achar: async () => valor, fazer: async (p) => { vistas.push(p); return { fim: "feito", texto: vistas.length === 1 ? fala : "ok" }; } });
    return vistas[1];
  };
  expect(await rodar("A festa é na Rua das Flores, 120.", "pesquisa ele no navegador", "Rua das Flores, 120")).toBe("pesquisa Rua das Flores, 120 no navegador");
  expect(await rodar("12 × 8 = 96.", "escreve o resultado nas notas", "")).toBe("escreve 96 nas notas");
  expect(await rodar("A festa é na Rua das Flores, 120.", "pesquisa ele no navegador", "Rua Inventada, 9")).toBe("pesquisa ele no navegador");
  expect(await rodar("Abri.", "fecha ele", "Abri")).toBe("fecha ele");
});
it("cada parte vai para quem sabe fazer", () => {
  expect(parteDaEly("coloca uma música")).toBe(true); expect(parteDaEly("me lembra de estudar às 8")).toBe(true); expect(parteDaEly("abre o whatsapp no celular")).toBe(true);
  expect(parteDaEly("coloca Linkin Park", "abre o spotify")).toBe(true); expect(parteDaEly("coloca o fone no carrinho", "abre a amazon")).toBe(false);
  expect(parteDaEly("abre o spotify")).toBe(false); expect(parteDaEly("escreve a lista de tarefas nas notas")).toBe(false);
  expect(parteDaEly("abre a calculadora no pc", "", true)).toBe(true);
});

describe("o pedido simples já está feito", () => {
  it("escreveu ou pesquisou exatamente o que ele disse", () => {
    expect(jaFez("pesquisa gatos", ['escrevi "gatos"', "apertei enter → a tela mudou"])).toBe('Pesquisei "gatos".');
    expect(jaFez("pesquisa receita de bolo no navegador", ['escrevi "receita de bolo"', "apertei enter"])).toContain("receita de bolo");
    expect(jaFez("escreve comprar pão", ['escrevi "comprar pão" → "Nota" agora tem "comprar pão"'])).toBe('Escrevi "comprar pão".');
    expect(jaFez("escreve dois embaixo", ['escrevi "\ndois"'])).toContain("dois");
    expect(jaFez("cria uma pasta chamada Viagem nos arquivos", ['escrevi "Viagem"', "apertei enter"])).toContain("Viagem");
  });
  it("na dúvida, quem decide é o cérebro", () => {
    expect(jaFez("clica no botão vermelho de jogar", [`clicar em "botão vermelho escrito 'JOGAR' à direita" → a tela mudou`])).toContain("Cliquei");
    expect(jaFez("clica no círculo", ['clicar em "o círculo vermelho no centro" → a tela mudou'])).toContain("Cliquei");
    expect(jaFez("clica no círculo", ['clicar em "o círculo vermelho no centro" → a tela não mudou'])).toBe("");
    expect(jaFez("clica no círculo três vezes", ['clicar em "o círculo vermelho" → a tela mudou'])).toBe(""); expect(jaFez("clica no círculo e no quadrado", ['clicar em "o círculo vermelho" → a tela mudou'])).toBe("");
    expect(jaFez("clica em salvar", ['clicar em "Arquivo" → apareceu "Salvar"'])).toBe("");
    expect(jaFez("pesquisa gatos", ['escrevi "gatos"'])).toBe("");
    expect(jaFez("pesquisa gatos", ['escrevi "cachorros"', "apertei enter"])).toBe("");
    expect(jaFez("escreve um texto sobre gatos", ['escrevi "um texto sobre gatos"'])).toBe("");
    expect(jaFez("escreve o resultado nas notas", ['escrevi "96"'])).toContain("96");
    expect(jaFez("escreve bom dia no texto e traduz", ['escrevi "bom dia"'])).toBe(""); expect(jaFez("escreve o resultado nas notas e salva", ['escrevi "96"'])).toBe("");
    expect(jaFez("manda oi pra Ana", ['escrevi "oi"', "apertei enter"])).toBe("");
  });
});

describe("pesquisa vai direto para o resultado", () => {
  const u = (t: string, antes = "") => pesquisaDireta(t, antes)?.url ?? null;
  it("onde ele disse, ou onde acabou de abrir", () => {
    expect(u("pesquisa gatos")).toBe("https://www.google.com/search?q=gatos");
    expect(u("Pesquisa por receita de pão no YouTube.")).toBe("https://www.youtube.com/results?search_query=receita%20de%20p%C3%A3o");
    expect(u("pesquisa lofi", "abre o youtube")).toContain("youtube.com/results?search_query=lofi");
    expect(u("procura electron no github")).toContain("github.com/search?q=electron");
    expect(u("pesquisa preço do iPhone")).toContain("pre%C3%A7o%20do%20iPhone");
  });
  it("na tela dele ou em lugar que não conheço, não", () => {
    for (const t of ["procura o botão azul", "procura gatos", "pesquisa ele no navegador", "pesquisa o arquivo do trabalho", "pesquisa gatos aqui", "pesquisa gatos nessa página", "abre o youtube"]) expect(u(t), t).toBeNull();
    expect(u("pesquisa boletim", "abre o site da escola")).toBeNull();
  });
  it("volta pras notas é o programa, e não um botão Voltar", () => {
    expect(entender("volta pras notas")).toMatchObject({ alvo: "notas", ir: true, abrir: false });
    expect(entender("vai para o bloco de notas")).toMatchObject({ alvo: "bloco de notas", ir: true });
  });
});

it("contas do jeito que se fala", () => {
  const c = (t: string) => contaDe(t)?.valor ?? null;
  expect(c("faz 12 vezes 8")).toBe("96"); expect(c("quanto é 15% de 200?")).toBe("30"); expect(c("calcula 1.250,50 mais 2 vezes 3")).toBe("1256,5");
  expect(c("faz 12x8 na calculadora")).toBe("96"); expect(c("10 dividido por 4")).toBe("2,5"); expect(contaDe("faz 12 vezes 8")!.mostra).toBe("12 × 8");
  expect(contaDe("1.250,50 mais 2 vezes 3")!.digitar).toBe("2*3+1250,50"); expect(contaDe("2 vezes 3 mais 4 vezes 5")).toMatchObject({ digitar: "", valor: "26" });
  for (const t of ["faz 3 flexões", "faz um bolo", "liga para 3333-4444 e fala oi", "10 dividido por 0"]) expect(c(t), t).toBeNull();
});

it("mensagem não vai em campo de busca; o nome da pessoa vai", () => {
  expect(mensagemNaBusca("manda um oi pra Ana", "oi ana", "Pesquisar na internet")).toBe(true); expect(mensagemNaBusca("manda um oi pra Ana", "Ana", "Pesquisar conversa")).toBe(false);
  expect(mensagemNaBusca("manda um oi pra Ana", "oi", "Mensagem")).toBe(false); expect(mensagemNaBusca("pesquisa oi", "oi", "Pesquisar")).toBe(false);
});
it("entende o jeito que se fala", () => {
  const nomes = ["Paint", "Calculadora", "Discord", "Spotify", "Google Chrome", "Fortnite"], d = (t: string) => dividir(t, nomes);
  expect(d("primeiro abre o paint, depois a calculadora e por último o spotify").partes).toEqual(["abre o paint", "abre a calculadora", "abre o spotify"]);
  expect(d("quero que você abra o discord e o spotify pra mim").partes).toEqual(["abra o discord", "abre o spotify"]);
  expect(d("abre o paint a calculadora e o discord").partes).toEqual(["abre o paint", "abre a calculadora", "abre o discord"]);
  expect(d("quero fechar o discord e abrir o paint").partes).toEqual(["fechar o discord", "abrir o paint"]);
  expect(d("depois que abrir o discord, abre o spotify").partes).toEqual(["abrir o discord", "abre o spotify"]);
  expect(d("abre 3 abas no chrome: youtube, gmail e github").partes).toEqual(["abre o chrome", "abre youtube", "abre gmail", "abre github"]);
  expect(d("abre o discord e o chrome lado a lado").partes).toEqual(["abre o discord", "abre o chrome", "deixa os dois lado a lado"]);
  expect(d("desliga o wifi e liga de novo").partes).toEqual(["desliga o wifi", "liga o wifi"]);
  expect(d("cria uma pasta chamada Trabalho na área de trabalho e abre ela").partes[1]).toBe("abre a pasta Trabalho");
  expect(d("tira um print e abre no paint").partes).toEqual(["tira um print", "abre o paint", "cola"]);
  expect(d("coloca um vídeo de receita de bolo no youtube").partes).toEqual(["pesquisa receita de bolo no YouTube", "clica no primeiro vídeo dos resultados"]);
  expect(d("abre o discord mas não entra em nenhuma call")).toEqual({ partes: ["abre o discord"], restricao: "não entra em nenhuma call" });
});
it("mais jeitos de falar: menos, para dois, copiar e colar, outra tela", () => {
  const nomes = ["Paint", "Discord", "Google Chrome", "Bloco de Notas"], d = (t: string) => dividir(t, nomes).partes;
  expect(d("fecha tudo menos o chrome e o discord")).toEqual(["fecha tudo menos o chrome e o discord"]);
  expect(d("manda um oi pra Ana e pro Pedro no whatsapp")).toEqual(["manda um oi pra Ana no whatsapp", "manda um oi pro Pedro no whatsapp"]);
  expect(d("manda oi pra Ana e tudo bem pro Pedro")).toEqual(["manda oi pra Ana", "manda tudo bem pro Pedro"]);
  expect(d("manda pra Ana que eu fui pro mercado e volto pra casa")).toEqual(["manda pra Ana que eu fui pro mercado e volto pra casa"]);
  expect(d("seleciona tudo, copia e cola no bloco de notas")).toEqual(["seleciona tudo", "copia", "abre o bloco de notas", "cola"]);
  expect(d("abre o paint na outra tela")).toEqual(["abre o paint", "passa a janela pra outra tela"]);
  expect(d("vai no youtube e coloca a última do Matuê")).toEqual(["vai no youtube", "pesquisa a última do Matuê no YouTube", "clica no primeiro vídeo dos resultados"]);
  expect(d("vai no youtube e bota o segundo vídeo")).toEqual(["vai no youtube", "bota o segundo vídeo"]);
  expect(pesquisaDireta("pesquisa no google imagens foto de gato")?.busca).toBe("foto de gato");
  expect(entender("troca pra janela do discord")).toMatchObject({ alvo: "discord", ir: true }); expect(entender("abre ela")).toBeNull();
});
it("\"no YouTube pesquisa X\", aba nova, deixar minimizado", () => {
  const nomes = ["Paint", "Discord", "Spotify", "Google Chrome"], d = (t: string) => dividir(t, nomes).partes;
  expect(d("no youtube pesquisa lofi")).toEqual(["abre o youtube", "pesquisa lofi"]); expect(d("no paint, desenha uma casa")).toEqual(["abre o paint", "desenha uma casa"]);
  expect(d("abre uma aba nova e pesquisa receita de panqueca")).toEqual(["pesquisa receita de panqueca"]);
  expect(d("abre o spotify e o discord mas deixa o spotify minimizado")).toEqual(["abre o spotify", "abre o discord", "deixa o spotify minimizado"]);
  expect(d("abre o paint, desenha um círculo e salva")).toEqual(["abre o paint", "desenha um círculo", "salva"]);
  expect(d("pesquisa lofi no youtube e deixa tocando")).toEqual(["pesquisa lofi no youtube", "clica no primeiro vídeo dos resultados"]);
  expect(d("abre o chrome no site da etec e faz login")).toEqual(["abre o site da etec", "faz login"]);
  expect(d("no campo nome escreve Ana")).toEqual(["no campo nome escreve Ana"]);
});
it("falas no meio da tarefa entram na fila", () => {
  const nomes = ["Paint", "Discord", "Spotify"], a = (t: string, u = "") => acrescimo(t, nomes, u);
  expect(a("ah e abre o spotify também")).toEqual(["abre o spotify"]); expect(a("aproveita e abre o spotify")).toEqual(["abre o spotify"]); expect(a("agora abre o paint")).toEqual(["abre o paint"]);
  expect(a("e o discord também", "abre o paint")).toEqual(["abre o discord"]); expect(a("e o discord também", "escreve oi")).toBeNull(); expect(a("por último salva")).toEqual(["salva"]);
  for (const t of ["não, o outro", "mais pra baixo", "clica no outro", "agora não", "a de cima também"]) expect(a(t, "abre o paint")).toBeNull();
});
it("texto ditado continua inteiro", () => {
  for (const t of ["anota que eu preciso abrir a conta e fechar o contrato", "clica em salvar e fechar", "manda pra Ana: cheguei, abre a porta e desce", "pesquisa romeu e julieta no youtube", "escreve um texto sobre cães e gatos", "seleciona a opção sim e não mostrar de novo", "clica no botão copiar e colar"]) expect(dividir(t, ["Paint"]).partes).toEqual([t]);
  expect(dividir("escreve oi, tudo bem e aperta enter").partes).toEqual(["escreve oi, tudo bem", "aperta enter"]);
  expect(dividir("move o arquivo prova pra pasta escola e abre a pasta").partes[1]).toBe("abre a pasta escola");
  for (const t of ["escreve: lista de compras, arroz, feijão e macarrão", "escreve quero ir mas não posso", "manda pra Ana: quero que você venha, traz o bolo e a bebida"]) expect(dividir(t).partes).toEqual([t]);
  expect(dividir("abre o bloco de notas e escreve quero ir mas não posso").partes[1]).toBe("escreve quero ir mas não posso");
  expect(dividir("abre o whatsapp e escreve oi pra Ana mas não envia")).toEqual({ partes: ["abre o whatsapp", "escreve oi pra Ana"], restricao: "não envia" });
});
it("Enter na Calculadora e no bloco de notas não pede licença; numa conversa pede", () => {
  const enter = { acao: "tecla", tecla: "enter", fala: "", arriscado: false } as Parameters<typeof motivoParaConfirmar>[0];
  expect(motivoParaConfirmar(enter, { escreveu: true, focado: { nome: "A exibição é 8", processo: "ApplicationFrameHost" } })).toBe("");
  expect(motivoParaConfirmar(enter, { escreveu: true, focado: { nome: "Editor de texto", processo: "Notepad" } })).toBe("");
  expect(motivoParaConfirmar(enter, { escreveu: true, focado: { nome: "Mensagem", processo: "Discord" } })).toContain("pode enviar");
});
it.each([["Minimizando a pasta Documentos. Minimizando a pasta Imagens.", "Minimizei a pasta Documentos. Minimizei a pasta Imagens."], ["Abrindo o Paint.", "Abri o Paint."], ["Clicando em Salvar.", "Cliquei em Salvar."], ["Ligando o Bluetooth.", "Liguei o Bluetooth."], ["Escrevendo oi no campo.", "Escrevi oi no campo."], ["Fazendo a conta. Vendo o resultado.", "Fiz a conta. Vi o resultado."], ["Começando a partida.", "Comecei a partida."], ["Tocando Numb.", "Tocando Numb."], ["Achei o vídeo rodando na tela.", "Achei o vídeo rodando na tela."], ["Quando quiser, continuo.", "Quando quiser, continuo."]])("o fim conta no passado: %s", (t, r) => { expect(noPassado(t)).toBe(r); });
it("janelas iguais viram uma frase só", () => {
  const f = (parte: string, texto: string) => ({ parte, r: { fim: "feito" as const, texto } });
  expect(resumir([f("minimiza a pasta documentos", "Minimizei a pasta Documentos."), f("minimiza a pasta imagens", "Minimizei a pasta Imagens.")])).toBe("Minimizei as pastas Documentos e Imagens.");
  expect(resumir([f("fecha o paint", "Fechei Paint."), f("fecha o discord", "Fechei Discord."), f("abre o word", "Abri Word.")])).toBe("Fechei Paint e Discord. Abri Word.");
});
