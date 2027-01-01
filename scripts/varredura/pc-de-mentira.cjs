// O PC de mentira da varredura visual. Roda dentro do Electron escondido: usa os serviços de verdade
// do `dist/` numa pasta temporária, com dados inventados e num mundo fechado (sem rede e sem abrir
// programa). O dashboard fala com ele por IPC; o celular, por HTTP (uma porta para cada estado).
const { app, ipcMain } = require("electron");
const { EventEmitter } = require("events");
const fs = require("fs"), os = require("os"), path = require("path"), http = require("http");

const RAIZ = path.resolve(__dirname, "..", ".."), H = 3600e3, DIA = 24 * H;
const VERSAO = JSON.parse(fs.readFileSync(path.join(RAIZ, "package.json"), "utf8")).version;

// O relógio parado às 14:20 (e andando dali): a foto de hoje bate com a de amanhã. Vale aqui e na página.
const RELOGIO = `(() => { const R = Date, d = new R(${JSON.stringify(process.env.AGORA || "")} || R.now()); if (!${!!process.env.AGORA}) d.setHours(14, 20, 0, 0); const s = d - R.now();
  globalThis.Date = class Date extends R { constructor(...a) { if (a.length) super(...a); else super(R.now() + s); } static now() { return R.now() + s; } }; })();`;
(0, eval)(RELOGIO);

// ── o mundo fechado ──
if (!app.getPath("userData").startsWith(os.tmpdir())) throw new Error("abra pelo motor.cjs: ele põe os dados numa pasta temporária");
const cp = require("child_process"), fechado = () => Object.assign(new Error("mundo fechado"), { code: "ENOENT" });
for (const k of ["spawn", "exec", "execFile", "fork"]) cp[k] = (...a) => {
  const p = new EventEmitter(), cano = () => Object.assign(new EventEmitter(), { setEncoding() {}, write() {}, end() {} });
  Object.assign(p, { stdin: cano(), stdout: cano(), stderr: cano(), kill: () => true, unref() {} });
  const cb = a.find((x) => typeof x === "function");
  setImmediate(() => { if (cb) cb(fechado(), "", ""); else if (p.listenerCount("error")) p.emit("error", fechado()); p.emit("exit", 1); p.emit("close", 1); });
  return p;
};
for (const k of ["spawnSync", "execSync", "execFileSync"]) cp[k] = () => { throw fechado(); };
globalThis.fetch = async () => { throw new Error("sem rede"); };

// ── os dados inventados ──
const agora = () => Date.now(), as = (h, dia = 0) => { const d = new Date(); d.setHours(0, 0, 0, 0); return +d + dia * DIA + h * H; };
const data = (dia) => { const d = new Date(as(12, dia)); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
const CAPA = "data:image/svg+xml," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" fill="#7a4fe0"/><circle cx="32" cy="32" r="18" fill="#ffc93d"/></svg>');
const TOCANDO = { isPlaying: true, track: "Uma música de nome comprido para ver onde ela corta (ao vivo)", artist: "Banda de Exemplo, Outra Banda", album: "Disco de Teste", albumArt: CAPA, cor: "#7a4fe0", cores: ["#7a4fe0", "#ffc93d"], progressMs: 61000, durationMs: 245000, device: "PC-TESTE", volumePercent: 40, shuffle: false, repeat: "off" };
const DISCOS = [{ name: "C:", freeGB: 41, totalGB: 476, usedPct: 91 }, { name: "D:", freeGB: 800, totalGB: 1863, usedPct: 57 }];
const PROCESSOS = [["chrome.exe", "Google Chrome", 14, 3900], ["Code.exe", "Visual Studio Code", 6, 1400], ["MsMpEng.exe", "Antivírus do Windows (Defender)", 4, 410, true], ["Discord.exe", "Discord", 2, 620], ["Spotify.exe", "Spotify", 1, 380], ["explorer.exe", "Explorador de Arquivos", 1, 210, true]]
  .map(([name, nome, cpu, ramMB, isSystem = false], i) => ({ name, app: nome, pid: 1000 + i, cpu, ramMB, isSystem }));
const TELE = { cpu_pct: 31, ram_pct: 58, battery_pct: null, battery_charging: false, cpu_temp: 54, disks: DISCOS, processes: PROCESSOS, uptime_sec: 18000, ram_total_gb: 16, ram_used_gb: 9.3 };
const HORAS = (n) => Array.from({ length: n }, (_, i) => ({ hora: (15 + i) % 24, temp: Math.round(24 + 5 * Math.cos(i / 4)), icone: i > 4 && i < 9 ? "cloud-rain" : i > 9 ? "moon" : "sun", chuva: i > 4 && i < 9, chuvaProb: i > 4 && i < 9 ? 70 : 5 }));
const CLIMA = { cidade: "São José dos Campos", temperatura: 27, max: 31, min: 18, descricao: "parcialmente nublado", icone: "cloud", chuvaHoje: true, sensacao: 29, umidade: 62, ventoKmh: 14, uv: 8, ventoDir: 120, horas: HORAS(6), dia24: HORAS(24), amanha: { max: 29, min: 17, icone: "cloud-rain" }, nascer: "05:21", porDoSol: "19:02",
  dias: Array.from({ length: 6 }, (_, i) => ({ data: data(i + 1), max: 29 + (i % 3), min: 16 + (i % 2), icone: ["cloud-rain", "cloud", "sun"][i % 3], chuvaProb: [80, 30, 5][i % 3] })) };
const MESA = { estado: { midia: { app: "spotify", nomeApp: "Spotify", titulo: TOCANDO.track, artista: TOCANDO.artist, album: TOCANDO.album, tocando: true, pos: 61, posEm: agora(), dur: 245, podeVoltar: true, podeAvancar: true, podePular: true, capa: "", capaUrl: "", cor: "#7a4fe0" }, som: { volume: 40, mudo: false, micMudo: false } } };
const CONEXOES = [["celular", "Celular", "ok", "Falou há 2 min"], ["groq", "Groq", "ok", "Respondeu em 0,4 s"], ["gemini", "Gemini", "parado", "A cota de hoje acabou. Volta às 04:00"], ["openrouter", "OpenRouter", "ok", "Respondeu em 1,2 s"], ["spotify", "Spotify", "parado", "O acesso venceu"], ["clima", "Clima", "ok", "São José dos Campos"], ["classroom", "Google Sala de Aula", "desligado", "Sem conta"], ["ponte", "Fora de casa", "desligado", "Sem ponte configurada"]]
  .map(([id, titulo, estado, detalhe]) => ({ id, titulo, estado, detalhe, ...(estado === "ok" ? {} : { desde: agora() - 5 * H, resolver: { rotulo: "Resolver", tipo: "ajuste", valor: "chaves" } }) }));
const SUGERIDAS = ["Canção de Exemplo", "Outra canção com um nome bem mais comprido", "Terceira", "Quarta faixa", "Quinta faixa do disco"].map((titulo, i) => ({ id: i + 1, titulo, artista: "Banda de Exemplo", capa: null, motivo: "Parece com o que você ouve" }));
const ENTREGAS = [["rotina", "Resumo da manhã", "Hoje tem prova de física às 16:00 e treino às 18:30.", 7], ["lembrete", "Levar o trabalho de história", "Era para as 12:00", 12], ["aviso", "Disco C: quase cheio", "Sobraram 41 GB de 476 GB", 13]].map(([tipo, titulo, corpo, h], i) => ({ id: "n" + i, tipo, titulo, corpo, em: as(h), entregueEm: as(h) }));
const ESCOLA = { classroom: { configurado: true, conectado: true, conta: "aluno@exemplo.com", lidoEm: agora() - H, pendentes: [["História", "Trabalho sobre a Revolução Industrial e as cidades", 1], ["Matemática", "Lista 7", 3], ["Redes de Computadores", "Relatório da aula prática", -1]].map(([materia, titulo, d]) => ({ materia, titulo, prazo: as(23, d), quando: d < 0 ? "venceu ontem" : d === 1 ? "amanhã" : `em ${d} dias`, link: "https://exemplo.com", atrasada: d < 0 })) },
  nsa: { endereco: "https://exemplo.com/", entrou: true, lidoEm: agora() - H, avisos: [], materias: [["Matemática", ["MB", "B"], 4, 80], ["Língua Portuguesa e Literatura", ["B", "B"], 9, 80], ["Redes de Computadores", ["R"], 14, 60]].map(([nome, mencoes, faltas, aulas]) => ({ nome, mencoes, faltas, aulas, frequencia: Math.round(100 - (100 * faltas) / aulas), cabem: Math.round(aulas / 4 - faltas) })) } };
const CAMPOS = [["nome", "Nome completo"], ["nascimento", "Data de nascimento"], ["email", "E-mail"], ["telefone", "Telefone"], ["escola", "Escola"], ["serie", "Série ou turma"], ["cep", "CEP"], ["endereco", "Rua e número"], ["bairro", "Bairro"], ["cidade", "Cidade"], ["estado", "Estado"]];
const LUME = { trabalhando: false, pedido: "", agora: "", passos: [], pergunta: "", confirma: "", fim: null };
const TAREFAS_LUME = [{ id: "e1", nome: "Abrir o boletim da escola", passos: [{ texto: "Abrir o navegador" }, { texto: "Entrar no site da escola" }, { texto: "Clicar em Notas" }] }];

/** A aba Jogos: jogos inventados, com capa desenhada. O último não tem capa nenhuma. */
const JOGOS = [["Castelo de Vidro", "steam", 0, 42, 6, "#7a4fe0", "#ff8a5c"], ["Corrida do Vale Encantado: Edição Completa", "epic", 1, 18, 2, "#1f8f6a", "#ffd75e"], ["Bloco a Bloco", "xbox", 3, 130, 0, "#2f6bdd", "#7de0c8"], ["Ilha do Farol", "steam", 6, 9, 0, "#d43a6e", "#ffc36b"], ["Última Estação", "riot", 12, 61, 0, "#30384f", "#6ee7f5"], ["Mestre das Peças", "steam", 25, 4, 0, "#e0562f", "#ffe08a"], ["Jardim Suspenso", "steam", 40, 2, 0, "#4b8f2f", "#d9f59a"], ["Noite no Museu Antigo", "pasta", null, 0, 0, "#5b3f8f", "#f59ad9"], ["Sem Capa Nenhuma", "pasta", null, 0, 0]]
  .map(([nome, loja, dias, total, semana, ...cores], i) => ({ id: "j" + i, nome, loja, bytes: (3 + i * 7) * 1e9, ultimaVez: dias === null ? null : agora() - dias * DIA - H, total: total * H, semana: semana * H, maior: 3 * H, favorito: i === 2, escondido: false, aberto: false, cores }));
const capaDe = (cores, w = 60, h = 90) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}"><defs><linearGradient id="g" x2="0" y2="1"><stop stop-color="${cores[0]}"/><stop offset="1" stop-color="${cores[1]}"/></linearGradient></defs><rect width="${w}" height="${h}" fill="url(#g)"/><circle cx="${w * 0.6}" cy="${h * 0.35}" r="${h * 0.16}" fill="#fff" opacity=".85"/><path d="M0 ${h}V${h * 0.75}L${w * 0.35} ${h * 0.5}L${w * 0.65} ${h * 0.78}L${w} ${h * 0.6}V${h}z" fill="#120c22" opacity=".55"/></svg>`;
const foto = (...cores) => "data:image/svg+xml," + encodeURIComponent(capaDe(cores, 90, 60));
const OFERTAS = { em: agora() - H, velha: false, gratis: [{ nome: "Aventura no Gelo", de: 57.99, inicio: agora() - 2 * DIA, fim: agora() + 5 * DIA, imagem: foto("#2f6bdd", "#d9f5ff"), url: "https://exemplo.com/a", surpresa: false }, { nome: "Pequenas Oficinas de Relógio", de: 89.9, inicio: agora() - 2 * DIA, fim: agora() + 5 * DIA, imagem: foto("#8a5a1f", "#ffd75e"), url: "https://exemplo.com/b", surpresa: false }],
  emBreve: [{ nome: "Mystery Game 3", de: null, inicio: agora() + 5 * DIA, fim: agora() + 12 * DIA, imagem: null, url: "https://exemplo.com/c", surpresa: true }],
  promocoes: [["Guerra dos Planetas Distantes: A Coleção Definitiva", 24.9, 124.5, 80], ["Fazenda Feliz", 12.49, 24.99, 50], ["Trilha", 1299, 1599, 18], ["Espadas e Sombras", 39.9, 199.5, 80], ["Quebra-gelo", 5.79, 28.95, 80]].map(([nome, preco, de, desconto], i) => ({ appid: 10 + i, nome, preco, de, desconto, ate: i % 2 ? null : agora() + 3 * DIA, imagem: foto(["#d43a6e", "#1f8f6a", "#30384f", "#7a4fe0", "#e0562f"][i], "#ffd75e") })) };
const DESEJOS = [{ appid: 11, nome: "Fazenda Feliz", imagem: foto("#1f8f6a", "#ffd75e"), alvo: 15, preco: 12.49, de: 24.99, desconto: 50, em: agora() }, { appid: 30, nome: "Reinos do Norte, Parte Dois", imagem: null, alvo: null, preco: 199.9, de: 199.9, desconto: 0, em: agora() }];

/** O que o PC de verdade responderia olhando para fora (Windows, internet, contas): [cheio, vazio]. */
/** A tela do PC, desenhada: nunca a de verdade. */
const TELA_FALSA = (() => {
  const w = 480, h = 270, b = Buffer.alloc(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const janela = x > 70 && x < 410 && y > 40 && y < 215, c = y > 250 ? [40, 32, 30] : janela ? (y < 58 ? [210, 205, 200] : [250, 250, 250]) : [150 - (y >> 2), 90 + (x >> 4), 50]; b.set([...c, 255], (y * w + x) * 4); }
  return { base64: require("electron").nativeImage.createFromBitmap(b, { width: w, height: h }).toJPEG(80).toString("base64"), width: w, height: h, capturedAt: 0, sourceId: "1", sourceName: "Tela 1" };
})();
const FIXO = {
  "jogos.estado": [{ jogando: null, destaque: { tipo: "ultimo", id: "j0" }, jogos: JOGOS.map(({ cores: _, ...j }) => j), achados: [{ id: "a1", nome: "Projeto Antigo", pasta: "D:\\Jogos\\Projeto Antigo" }], desejos: DESEJOS, ofertas: OFERTAS, contaDesde: agora() - 40 * DIA }, { jogando: null, destaque: null, jogos: [], achados: [], desejos: [], ofertas: { gratis: [], emBreve: [], promocoes: [], em: null, velha: true }, contaDesde: null }],
  "jogos.ofertas": [OFERTAS, { gratis: [], emBreve: [], promocoes: [], em: null, velha: true }], "jogos.capa": [({ id }) => { const { cores = [] } = JOGOS.find((j) => j.id === id) ?? {}; return cores.length ? { mime: "image/svg+xml", base64: Buffer.from(capaDe(cores)).toString("base64"), cores } : { mime: null, base64: null, cores: [] }; }],
  "jogos.placarDoLume": [{ placares: { xadrez: { partidas: 5, vitorias: 3, derrotas: 2, recorde: null, ultima: { em: agora() - DIA, texto: "Ganhou em 34 lances" } }, 2048: { partidas: 4, vitorias: 1, derrotas: 3, recorde: 1024, ultima: { em: agora() - 3 * DIA, texto: "Chegou em 1024" } } } }, { placares: {} }],
  "system.telemetry": [TELE], "system.disks": [{ disks: DISCOS }], "system.processes": [{ processes: PROCESSOS }],
  "system.saude": [{ itens: [{ id: "a", titulo: "Voz", nivel: "ok", detalhe: "respondeu em 0,4 s" }, { id: "b", titulo: "Disco C:", nivel: "aviso", detalhe: "91% cheio, sobraram 41 GB", conserto: { rotulo: "Ver o que ocupa", tipo: "painel", valor: "armazenamento" } }] }, { itens: [] }],
  "system.avisos": [{ avisos: ["O disco C: está com 91% cheio"] }, { avisos: [] }], "system.conexoes": [{ itens: CONEXOES }],
  "storage.info": [{ discos: DISCOS, downloads: 21e9, temp: 3.4e9, lixeira: 1.2e9, grandes: [["filme-da-aula-de-historia-completo.mkv", 4.1e9], ["jogo-instalador.zip", 2.2e9], ["backup.7z", 9e8]].map(([nome, bytes]) => ({ nome, bytes, em: agora() - 9 * DIA })), medidoEm: agora() }],
  "weather.now": [CLIMA, { erro: "sem-cidade" }], "clima.lugares": [{ atual: { cidade: "São José dos Campos", lat: -23.2, lon: -45.9 }, salvos: [{ cidade: "Santos", lat: -23.9, lon: -46.3 }] }, { atual: null, salvos: [] }],
  "mare.estado": [{ instalado: true, aberto: true, url: "https://exemplo.com/" }, { instalado: true, aberto: false, url: null }],
  "spotify.status": [{ connected: true }, { connected: false }], "spotify.nowPlaying": [{ nowPlaying: TOCANDO }, { nowPlaying: null }],
  "mesa.estado": [MESA, { estado: { midia: null, som: { volume: 40, mudo: false, micMudo: false } } }], "volume.get": [{ nivel: 40, mudo: false }],
  "saida.listar": [{ saidas: [{ id: "1", nome: "Fone de ouvido (USB Audio Device)", padrao: true }, { id: "2", nome: "Caixa de som", padrao: false }] }],
  "window.list": [{ janelas: PROCESSOS.slice(0, 5).map((p, i) => ({ hwnd: String(i), pid: p.pid, processo: p.name, titulo: i ? p.app : "Trabalho de história, Revolução Industrial e as cidades - Google Chrome", minimizada: i === 3, maximizada: !i, emFoco: !i })) }, { janelas: [] }],
  "apps.list": [{ apps: ["Bloco de notas", "Calculadora", "Google Chrome"].map((key) => ({ key, command: key })), instalados: ["Calculadora", "Discord", "Google Chrome", "Paint", "Spotify", "Visual Studio Code"].map((nome) => ({ nome, appId: nome })) }, { apps: [], instalados: [] }],
  "apps.running": [{ apps: PROCESSOS.map((p) => ({ name: p.name, pid: p.pid, title: p.app })) }, { apps: [] }], "clipboard.get": [{ text: "https://exemplo.com/receita-de-pao-de-queijo" }, { text: "" }],
  "gostos.sugestoes": [{ pronto: true, momento: "geral", itens: SUGERIDAS }], "gostos.musicas": [{ musicas: SUGERIDAS }], "gostos.artistas": [{ artistas: ["Banda de Exemplo", "Outra Banda", "Cantora de Teste"].map((nome) => ({ nome, foto: null })) }],
  "musica.playlists": [{ conectado: true, playlists: ["Para estudar", "Treino pesado de segunda", "Viagem"].map((nome, i) => ({ nome, uri: "x" + i, total: 20 + i * 13, capa: null })) }],
  "agenda.status": [{ configurado: true, conectado: true, conta: "exemplo@exemplo.com" }], "agenda.dia": [{ frase: "", eventos: [{ id: "e1", titulo: "Prova de física", inicio: as(16), fim: as(17), diaInteiro: false, local: "Sala 12" }, { id: "e2", titulo: "Dentista", inicio: as(18.5), fim: as(19), diaInteiro: false }] }, { frase: "", eventos: [] }],
  "escola.status": [ESCOLA], "update.status": [{ pc: VERSAO, verificadoEm: agora(), erro: null, semToken: false, desktop: null, celular: null }],
  "notify.history": [{ entregas: ENTREGAS }], "pairing.endpoints": [{ endpoints: [{ iface: "Wi-Fi", address: "127.0.0.1" }], hasTunnel: false, hostname: "PC-TESTE", port: 4200, conectados: 1, nome: "Beto", tratamento: "", acessoRemoto: false }],
  "ponte.info": [{ ponte: null }], "tls.info": [{ tls: null }],
  "lume.estado": [LUME], "lume.ajustes": [{ lumeVelocidade: 50, lumeFalaNoJogo: true, lumeCor: "#f0b955", lumeBloqueados: ["WhatsApp"], lumeAprende: true, lumePesquisa: true, lumeResgata: true }], "lume.caminhos": [[{ app: "YouTube", pedido: "muda a qualidade", passos: ["Mais opções", "Qualidade"], em: 0, vezes: 3 }, { app: "Classroom", pedido: "ver o que falta entregar", passos: ["Atividades"], em: 0, vezes: 1 }], []], "lume.sugestoes": [{ app: "", pedidos: [] }], "lume.tarefas": [TAREFAS_LUME, []],
  "lume.dados": [{ ficha: { conferida: true, campos: { nome: "Beto Exemplo", cidade: "Santos" }, outros: [{ nome: "Número do uniforme", valor: "7" }] }, campos: CAMPOS, sugestoes: {} }, { ficha: { conferida: false, campos: {}, outros: [] }, campos: CAMPOS, sugestoes: { nome: "Beto Exemplo" } }],
  "aoVivo.instrucoes": [{ instrucoes: "" }], "screen.capture": [TELA_FALSA, TELA_FALSA], "screen.list": [{ screens: [{ id: "1", name: "Tela 1", width: 1920, height: 1080, isPrimary: true }] }], "suggestions.list": [null, { suggestions: [] }], "resumo.dia": [{ texto: "Hoje tem prova de física às 16:00 e treino às 18:30. Leve guarda-chuva." }],
};
const LEITURA = /\.(list|listar|get|getPrefs|status|estado|painel|revisao|ideia|agora|copia|andamento|preferencias|edital|atalhos|sugestoes|dica|ajustes|starters|history|pending|resumo|fundo)$/;

/** O que olha ou mexe no computador de verdade só responde se tiver resposta pronta. */
const MEXE_NO_PC = /^(screen|clipboard|window|apps|power|input|mouse|media|audio|system|files|shell|voice|mesa|lume|storage|network)\./;

let rpc, vazio = {};
const dist = (m) => require(path.join(RAIZ, "dist", m + ".js"));
const real = (m, p) => rpc.handleRpc(m, p ?? {}, { confirmed: true });

async function semear() {
  const tenta = async (m, p) => { try { return await real(m, p); } catch (e) { console.error(`[pc de mentira] ${m}: ${e.message}`); } };
  // A Academia: ficha de três treinos e seis semanas de histórico.
  const ex = (nome, tipo, reps) => ({ nome, tipo, aquecimento: tipo === "composto" ? 1 : 0, series: 3, reps });
  const FICHA = [["Peito, ombro e tríceps", [ex("Supino sentado na máquina", "composto", "6–10"), ex("Desenvolvimento com halteres", "composto", "8–10"), ex("Elevação lateral", "isolador", "12–15"), ex("Tríceps na corda", "isolador", "10–12")]],
    ["Costas e bíceps", [ex("Puxada frontal", "composto", "8–10"), ex("Remada baixa", "composto", "8–10"), ex("Rosca direta", "isolador", "10–12")]], ["Pernas", [ex("Leg press", "composto", "8–12"), ex("Cadeira extensora", "isolador", "12–15"), ex("Panturrilha em pé", "isolador", "15–20")]]].map(([nome, exercicios]) => ({ nome, exercicios }));
  await tenta("academia.salvarFicha", { treinos: FICHA });
  const MES = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"], hora = (t) => { const d = new Date(t); return `${d.getDate()} ${MES[d.getMonth()]} ${d.getFullYear()}, ${d.getHours()}:${String(d.getMinutes()).padStart(2, "0")}`; };
  const csv = ["title,start_time,end_time,exercise_title,set_type,weight_kg,reps"];
  for (let i = 18; i >= 1; i--) { const t = FICHA[i % 3], ini = as(18.5, -i * 2); for (const [k, e] of t.exercicios.entries()) for (let s = 0; s < 3; s++) csv.push(`"${t.nome}","${hora(ini)}","${hora(ini + 3.3e6)}","${e.nome}",normal,${20 + k * 5 + Math.round((18 - i) / 2) * 2.5},${10 - s}`); }
  await tenta("academia.importar", { csv: csv.join("\n") });
  await tenta("corpo.perfil", { sexo: "m", idade: 17, altura: 175, atividade: "ativo", objetivo: "ganhar" }); await tenta("corpo.peso", { kg: 68.4 });
  // O dia.
  for (const [texto, quando, prioridade] of [["Terminar o trabalho de história sobre a Revolução Industrial", `${data(0)}T18:00`, "alta"], ["Comprar cartolina", `${data(0)}T17:00`], ["Prova de física", `${data(1)}T14:00`, "alta"], ["Marcar o dentista", null], ["Devolver o livro na biblioteca da escola", `${data(3)}T10:00`]]) await tenta("tarefas.criar", { texto, prioridade, interpretar: false, ...(quando ? { quando } : {}) });
  await tenta("reminders.create", { text: "Beber água", dueAt: as(15.5) });
  for (const [nome, icone] of [["Ler 10 páginas", "book"], ["Beber 2 litros de água", "droplet"], ["Dormir antes das 23h", "moon"]]) { const r = await tenta("habitos.save", { nome, icone }); if (r) for (const d of nome.startsWith("Ler") ? [-3, -2, -1, 0] : [-2, -1]) await tenta("habitos.marcar", { id: r.habito.id, dia: data(d) }); }
  await tenta("metas.save", { titulo: "Ler 12 livros no ano", alvo: 12, unidade: "livros", progresso: 7 });
  const P = dist("services/planos");
  P.criarPlano({ titulo: "Filmes para as férias", tipo: "filmes", itens: ["Um filme de exemplo", "Outro filme com um título bem comprido para testar a linha", "Terceiro filme"].map((titulo) => ({ titulo, resumo: "Uma aventura curta e bem contada." })) });
  const compras = P.criarPlano({ titulo: "Mercado da semana", tipo: "compras", modelo: "checklist", itens: [["Banana", 7.9], ["Aveia", 12.5], ["Ovos", 18], ["Peito de frango", 32]].map(([titulo, preco]) => ({ titulo, preco, secao: "Comida" })) });
  P.marcarItem(compras.id, compras.itens[0].id, true);
  P.criarPlano({ titulo: "Trabalho de história: Revolução Industrial e as cidades", tipo: "trabalho", modelo: "etapas", prazo: as(23, 2), itens: ["Escolher as fontes", "Escrever a introdução", "Montar os slides", "Ensaiar"].map((titulo) => ({ titulo })) });
  await tenta("listas.add", { lista: "Mercado", itens: ["Banana", "Aveia", "Ovos"] }); await tenta("timers.start", { minutos: 12, nome: "Macarrão" });
  for (const r of [["Resumo da manhã", "Faça o resumo do dia", "07:00", []], ["Lembrar do treino de segunda, quarta e sexta", "Lembre do treino", "17:45", [1, 3, 5]], ["Fechar o dia", "O que ficou para amanhã?", "21:30", []]]) await tenta("rotinas.save", { nome: r[0], texto: r[1], hora: r[2], dias: r[3], entregar: ["celular"], falar: true });
  // Conversas, recados e memória.
  const fala = (id, from, text, ts) => ({ id, from, text, ts });
  const SESSOES = [["c1", "Dúvida de física", ["Como calculo a força resultante?", "Some as forças que puxam para o mesmo lado e subtraia as do lado contrário.\n\n**F = m · a**\n\n- F em newtons\n- m em quilos\n- a em m/s²\n\n| Massa | Aceleração | Força |\n|---|---|---|\n| 2 kg | 3 m/s² | 6 N |\n| 5 kg | 2 m/s² | 10 N |", "E com atrito?", "Tire o atrito da conta: ele puxa contra o movimento. Quer um exercício para treinar?"]], ["c2", "Receita de pão de queijo para um lanche com a turma toda", ["Me passa uma receita", "Claro! Meio quilo de polvilho, dois ovos, um copo de leite e queijo ralado."]], ["c3", "Ideias para o trabalho", ["Me dá três ideias", "1. Uma linha do tempo\n2. Um mapa\n3. Uma entrevista"]]];
  for (const [i, [id, title, falas]] of SESSOES.entries()) await tenta("chat.save", { session: { id, title, createdAt: agora() - (i + 1) * 5 * H, updatedAt: agora() - (i * 20 + 1) * H, favorite: i === 1, messages: falas.map((t, k) => fala(id + k, k % 2 ? "reply" : "me", t, agora() - (i * 20 + 1) * H + k * 60e3)) } });
  const M = dist("services/mailboxStore");
  M.addMessage("mobile", { kind: "note", text: "Print da aula de hoje, a parte do quadro que faltou copiar" }); M.addMessage("pc", { kind: "link", text: "https://exemplo.com/artigo-sobre-cidades" });
  M.addMessage("mobile", { kind: "file", text: null, attachment: { name: "relatorio-da-aula-pratica-de-redes.txt", mimeType: "text/plain", base64: Buffer.from("exemplo").toString("base64") } });
  for (const t of ["Prefere estudar de manhã", "Joga vôlei às quintas", "Está lendo um livro sobre cidades"]) await tenta("memory.add", { text: t });
  for (const [frente, verso] of [["O que é atrito?", "A força contrária ao movimento entre duas superfícies."], ["Capital do Paraná", "Curitiba"]]) dist("services/cartoes").criarCartao(frente, verso, "manual", new Date(as(12, -9)));
  await tenta("gostos.marcar", { tipo: "estilo", id: "rock-alternativo", valor: 1 });
  // O Estudo, com desempenho de algumas semanas.
  const E = JSON.parse(fs.readFileSync(path.join(RAIZ, "src", "services", "conteudoEstudo.json"), "utf8"));
  const temas = Object.fromEntries(E.materias.flatMap((m) => m.temas.slice(0, 5)).map((t, i) => [t.id, { ok: 2 + (i * 3) % 7, n: 9, em: agora() - (i % 9) * DIA }]));
  const erros = E.materias.slice(0, 5).map((m, i) => ({ id: "q" + i, tema: m.temas[0].id, materia: m.id, prova: "enem", enunciado: "Leia o trecho e escolha a alternativa que resume a ideia principal do texto.", alternativas: ["A cidade cresceu sem planejamento", "O campo ficou vazio", "O comércio acabou", "Nada mudou", "O rio secou"], certa: 0, explicacao: "O texto fala do crescimento rápido e desordenado." }));
  dist("services/estudo")._zerarEstudo({ temas, erros, lidas: E.obras.slice(0, 2).map((o) => o.id), redacoes: [{ em: agora() - 6 * DIA, prova: "enem", nota: 720, max: 1000, resumo: "Boa tese. Falta detalhar a proposta." }], historico: Array.from({ length: 12 }, (_, i) => ({ tipo: i % 4 ? "tema" : "mini", prova: "enem", ok: 4 + (i % 5), n: 10, em: agora() - (12 - i) * DIA })) });
}

const esperando = [];
/** A resposta de um método, no estado pedido: cheio, vazio, carregando ou erro. */
async function responder(metodo, params, estado = "cheio", troca = {}) {
  if (metodo in troca) return troca[metodo];
  if (estado === "carregando") return new Promise((ok) => esperando.push(ok)); // guardada, senão o Electron acusa que ninguém respondeu
  if (estado === "erro") throw new Error("O PC não respondeu.");
  const f = FIXO[metodo], i = estado === "vazio" ? 1 : 0;
  if (f && f[i] !== null && f[0] !== null) { const r = f[Math.min(i, f.length - 1)]; return typeof r === "function" ? r(params ?? {}) : r; }
  if (f && i) return f[1];
  if (estado === "vazio" && metodo in vazio) return vazio[metodo];
  if (MEXE_NO_PC.test(metodo) && !LEITURA.test(metodo)) throw new Error("fora do mundo de mentira");
  const r = await real(metodo, params);
  if (metodo === "hoje.painel") Object.assign(r, { clima: CLIMA, amanha: r.amanha, alertas: [{ titulo: "Disco C:", detalhe: "91% cheio, sobraram 41 GB", nivel: "aviso" }], novidades: [{ tema: "Cinema", topicos: ["Um filme de exemplo estreia na quinta", "Outra estreia fica para janeiro"] }] });
  return r;
}

async function ligar() {
  dist("main/config").setOverride({ nomeDoUsuario: "Beto", climaCidade: "São José dos Campos", movimento: "nunca", tratamento: "" });
  rpc = dist("services/rpc");
  for (const { method } of rpc.listRpcMethods()) if (LEITURA.test(method) && !(method in FIXO) && !/^(aoVivo|escola|estudo\.(datas|leituras))/.test(method)) vazio[method] = await real(method).catch(() => undefined);
  for (const k of Object.keys(vazio)) if (vazio[k] === undefined) delete vazio[k];
  vazio = JSON.parse(JSON.stringify(vazio));
  vazio["hoje.painel"].alertas = [];
  await semear();
}

// ── o lado do dashboard (IPC) ──
/** Cada janela tem o seu jeito: { estado, config, troca }. Quem fotografa muda isto antes de abrir. */
const janelas = new Map();
function ligarIpc() {
  const S = dist("services/chatSessionsStore"), M = dist("services/mailboxStore"), config = (j) => ({ ...dist("main/config").getConfig(), theme: "basico-elisio", temaModo: "escuro", movimento: "nunca", ...j.config });
  const cheia = (j) => j.estado === "cheio", QR = "data:image/svg+xml," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 21 21"><rect width="21" height="21" fill="#fff"/><path d="M1 1h7v7H1zM13 1h7v7h-7zM1 13h7v7H1zM10 10h3v3h-3zM15 14h4v2h-4z"/></svg>');
  const CANAIS = {
    "rpc:call": async (j, m, p) => { try { return { result: await responder(m, p, j.estado, j.troca) }; } catch (e) { return { error: e.message, status: 500 }; } },
    "config:get-api-key": (j) => (j.semChave ? "" : "chave-de-mentira"), "config:get-all": config, "config:set-all": (j, p) => { j.config = { ...j.config, ...p }; return config(j); }, "config:gemini-status": () => ({ temChave: true, modelo: "gemini-flash" }),
    "app:version": () => VERSAO, "chat:starters": async () => (await real("chat.starters")).starters, "history:get": () => [], "presets:get": () => dist("services/presetsStore").getAllPresets(),
    "chat-sessions:list": (j) => (cheia(j) ? S.listSessions() : []), "chat-sessions:get": (j, id) => S.getSession(id),
    "mailbox:get-thread": (j, id) => (cheia(j) ? M.listMessagesForDesktop(id ?? null) : []), "mailbox:sessions-list": (j) => (cheia(j) ? M.listMailboxSessions() : []), "mailbox:sessions-active": () => M.getActiveMailboxSessionId(),
    "spotify:status": (j) => ({ connected: cheia(j) }), "spotify:now-playing": (j) => (cheia(j) ? TOCANDO : null), "telemetry:get-history": () => [], "telemetry:get-insights": (j) => (cheia(j) ? ["O Google Chrome pesou na memória 4 vezes nesta semana"] : []),
    "pairing:get-info": () => ({ ip: "127.0.0.1", port: 4200, token: "codigo-de-mentira", qrDataUrl: QR, endpoints: [{ address: "127.0.0.1", iface: "Wi-Fi" }], ponte: null, pareados: [{ id: "a1", nome: "Celular do Beto", em: agora() - 9 * DIA, vistoEm: agora() - H }] }), "aparelhos:lista": () => [{ ip: "127.0.0.1", cliente: "ELYSIUM no celular", pedidos: 40, recusas: 0, ultimaVez: agora() - 3 * 60e3 }],
    "atualizacao:estado": () => ({ atual: VERSAO, ...FIXO["update.status"][0], tokenProprio: false }), "agenda:estado": () => ({ configurado: true, conectado: true, conta: "exemplo@exemplo.com" }), "gemini:cota": () => ({ dia: data(0), virada: "04:00", modelos: [{ modelo: "gemini-flash", categoria: "voz", usos: 212, limite: 250, esgotado: false }, { modelo: "gemini-pro", categoria: "hermes", usos: 50, limite: 50, esgotado: true }] }),
    "cerebro:status": () => ({ chaves: { openrouter: true, tavily: false }, usos: { groq: { ok: 40, falhas: 1 } }, fora: [{ modelo: "gemini/gemini-pro", motivo: "cota", volta: agora() + 6 * H }], restam: [{ modelo: "groq/gpt-oss-120b", pedidos: 610, de: 1000 }], ultimo: { modelo: "groq/gpt-oss-120b", em: agora() - 60e3 } }),
    "lume:estado": (j) => j.lume ?? LUME, "lume:ajustes": () => FIXO["lume.ajustes"][0], "lume:dados": (j) => FIXO["lume.dados"][cheia(j) ? 0 : 1], "lume:senhas": (j) => ({ erro: "", lista: cheia(j) ? [{ onde: "portal-do-aluno.exemplo.com", usuario: "beto.exemplo" }, { onde: "steam", usuario: "" }] : [] }), "lume:caminhos": (j) => FIXO["lume.caminhos"][cheia(j) ? 0 : 1], "lume:tarefas": (j) => ({ lista: cheia(j) ? TAREFAS_LUME : [] }),
    "novidades:pendentes": (j) => j.novidades ?? null, "groq:modelos": () => [],
  };
  const canais = new Set(["dashboard", "lume"].flatMap((n) => [...fs.readFileSync(path.join(RAIZ, "dist", "renderer", `preload-${n}.js`), "utf8").matchAll(/invoke\("([^"]+)"/g)].map((m) => m[1])));
  // Sem resposta, o sendSync do painel segura a página por meio minuto.
  ipcMain.on("painel:pronto", (e) => { e.returnValue = { sessao: null, extras: [], telas: [], trabalhos: [] }; });
  for (const c of canais) ipcMain.handle(c, (e, ...a) => (CANAIS[c] ? CANAIS[c](janelas.get(e.sender.id) ?? { estado: "cheio" }, ...a) : null));
}

// ── o lado do celular (HTTP): a porta diz o estado ──
const ESTADOS = ["cheio", "vazio", "carregando", "erro"];
/** Respostas trocadas por aparelho (o código do pareamento): { metodo: resposta }. */
const trocas = {};
function ligarHttp(porta) {
  const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "*", "Access-Control-Allow-Methods": "*", "Content-Type": "application/json" };
  const M = dist("services/mailboxStore"), fio = new (require("ws").WebSocketServer)({ noServer: true });
  for (const [i, estado] of ESTADOS.entries()) http.createServer((q, s) => {
    const manda = (c, x) => { s.writeHead(c, cors); s.end(JSON.stringify(x)); };
    if (q.method === "OPTIONS") { s.writeHead(204, cors); return s.end(); }
    let corpo = ""; q.on("data", (x) => (corpo += x)).on("end", async () => {
      try {
        if (q.url.startsWith("/api/health")) return manda(200, { ok: true, version: VERSAO, versao: VERSAO, hostname: "PC-TESTE" });
        if (q.url.startsWith("/api/rpc")) { const { method, params } = JSON.parse(corpo); if (method === "academia.andamento") delete params?.treino; /* o treino aberto numa foto não segue para a próxima */ return manda(200, { result: await responder(method, params, estado, trocas[params?.aparelho] ?? trocas.todos) }); }
        if (q.url.startsWith("/api/mailbox") && q.method === "POST") return manda(200, { ok: true });
        if (q.url.startsWith("/api/mailbox/messages") && q.method === "GET") return manda(200, { items: estado === "cheio" ? M.listMessages(null) : [] });
        manda(404, { error: "não tem isso aqui" });
      } catch (e) { manda(e.status ?? 500, { error: e.message }); }
    });
  }).listen(porta + i, "127.0.0.1").on("upgrade", (q, soquete, comeco) => {
    if (estado !== "cheio" && estado !== "vazio") return soquete.destroy();
    fio.handleUpgrade(q, soquete, comeco, (w) => { const manda = () => w.send(JSON.stringify({ type: "telemetry", ...TELE })); manda(); const t = setInterval(manda, 3000); w.on("close", () => clearInterval(t)); });
  });
}

module.exports = { RAIZ, RELOGIO, ESTADOS, TELE, janelas, trocas, ligar, ligarIpc, ligarHttp, responder, real };
