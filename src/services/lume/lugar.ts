import { semAcento } from "./regras";
import type { Janela } from "./tipos";

/**
 * Onde o Lume está (01/01): que app ou site é este, de que tipo, e como as coisas costumam funcionar ali.
 * Vai junto com a tela para o cérebro, para ele procurar no lugar certo em vez de adivinhar. App que não
 * está na lista cai no tipo pelo que a tela mostra; sem tipo nenhum, vale o jeito geral de explorar.
 */
export type Tipo = "escola" | "conversa" | "email" | "reuniao" | "video" | "musica" | "rede" | "jogos" | "compras" | "comida" | "transporte" | "documento" | "planilha" | "slides" | "arquivos" | "ajustes" | "pesquisa" | "codigo" | "desenho" | "mapa" | "agenda" | "notas" | "fotos" | "apps" | "leitura" | "ia" | "governo" | "banco" | "saude" | "navegador" | "outro";
export interface Lugar { app: string; tipo: Tipo; guia: string }

/** Como cada tipo de app funciona, e os três pedidos que mais combinam com ele. */
const TIPOS: Record<Tipo, { nome: string; guia: string; pedidos: [string, string, string] | [] }> = {
  escola: { nome: "app de escola", guia: "O que falta entregar, de TODAS as turmas, fica num lugar só (menu, Pendentes, A fazer, Tarefas ou Atribuições); abrir uma turma mostra só a dela. Nota fica em Devolvidas, Concluídas, Notas ou dentro da atividade. Para entregar: abra a atividade, anexe o arquivo e só então Entregar. Marcar como concluída sem anexar não entrega o arquivo. Ao dizer o que falta, diga de cada uma o nome, a matéria e o dia com número (9 de janeiro).", pedidos: ["O que eu tenho para entregar?", "Qual entrega vence primeiro?", "Quais notas saíram?"] },
  conversa: { nome: "app de conversa", guia: "Ache a pessoa ou o grupo pela busca ou pela lista, e confira o nome no alto da conversa antes de escrever: há nomes parecidos. Silenciar, fixar, arquivar e dados do grupo ficam tocando no nome no alto, no menu de três pontinhos ou segurando a conversa.", pedidos: ["Escreve uma resposta para mim", "Silencia esta conversa", "Procura uma mensagem antiga"] },
  email: { nome: "e-mail", guia: "Para achar um e-mail, use a busca com uma palavra do assunto: a lista mostra só os últimos. Confira quem mandou, porque há propaganda e golpe com assunto parecido. Anexos ficam no fim da mensagem.", pedidos: ["O que chegou de importante?", "Acha um e-mail", "Escreve uma resposta"] },
  reuniao: { nome: "app de reunião", guia: "Ingressar fica na Agenda, no Calendário ou no aviso da reunião. Antes de entrar há uma tela com câmera e microfone: acerte os dois ali e só depois confirme. Dentro da reunião, mão, chat e sair ficam numa barra.", pedidos: ["Entra na próxima reunião", "Desliga a câmera e o microfone", "Quais reuniões tenho hoje?"] },
  video: { nome: "site de vídeo", guia: "Qualidade, velocidade e legenda ficam na engrenagem do player (Detalhes ou Mais opções). Opção com Premium é paga. Os controles somem: passe o cursor sobre o vídeo.", pedidos: ["Aumenta a qualidade", "Liga a legenda", "Acelera o vídeo"] },
  musica: { nome: "app de música", guia: "Playlists e curtidas ficam na Biblioteca; criar fica no botão de mais (+). Campo que já vem com um nome precisa ser trocado inteiro (ctrl+a antes). A barra de baixo controla o que está tocando.", pedidos: ["Toca as minhas curtidas", "Cria uma playlist", "Que música é esta?"] },
  rede: { nome: "rede social", guia: "Conta, privacidade e segurança ficam no Perfil, no menu de três risquinhos ou na engrenagem. Mensagens ficam num ícone separado. Anúncio e Patrocinado não são conteúdo. Publicar, comentar e seguir são ações públicas.", pedidos: ["Deixa minha conta privada", "Acha um perfil", "Vê minhas notificações"] },
  jogos: { nome: "loja de jogos", guia: "O que ele já tem fica na Biblioteca, com Instalar, Jogar e Atualizar; a Loja é para comprar. Jogo grátis da semana: na Loja, mais para baixo, em Jogos grátis, o que diz GRÁTIS AGORA (Em breve ainda não vale). Depois vêm Obter, às vezes um aviso de idade, e o resumo do pedido: só confirme com total R$ 0,00. Extras, trilha sonora e pacotes são pagos. Antes de instalar, a loja mostra o espaço que precisa e o que há livre: se não couber, não instale e diga.", pedidos: ["Resgata o jogo grátis", "Instala um jogo que eu já tenho", "O que está em promoção?"] },
  compras: { nome: "loja", guia: "Use a busca e os filtros. Patrocinado vem antes do melhor resultado. Tamanho, cor e frete precisam ser escolhidos antes de Adicionar ao carrinho. Pedidos e entregas ficam na conta. Comprar é só com a ordem dele.", pedidos: ["Onde está a minha entrega?", "Acha o mais barato", "Coloca no carrinho"] },
  comida: { nome: "app de comida", guia: "Loja, prato e só depois as opções obrigatórias (tamanho, borda, ponto): sem elas o botão Adicionar não funciona. Confira o nome inteiro do prato, porque há versões parecidas. A Sacola guarda; Fazer pedido cobra.", pedidos: ["Monta uma sacola", "Repete meu último pedido", "Onde está o meu pedido?"] },
  transporte: { nome: "app de transporte", guia: "Destino primeiro, depois o tipo de carro ou a linha. O preço aparece antes de confirmar, e confirmar cobra.", pedidos: ["Quanto custa ir para casa?", "Qual ônibus eu pego?", "Que horas passa?"] },
  documento: { nome: "editor de texto", guia: "Clique no texto para pôr o cursor antes de escrever. Compartilhar tem duas partes: a pessoa e o que ela pode fazer (Leitor só lê, Editor muda); Acesso geral abre para todos, então não mexa sem ordem. Baixar e exportar ficam em Arquivo.", pedidos: ["Corrige este texto", "Resume este documento", "Exporta em PDF"] },
  planilha: { nome: "planilha", guia: "Vá a uma célula pela Caixa de nome (à esquerda da fórmula) e escreva nela; enter desce, tab vai para o lado. Fórmula começa com =. Filtro e ordenar ficam em Dados.", pedidos: ["Soma esta coluna", "Ordena a tabela", "Faz um gráfico"] },
  slides: { nome: "apresentação", guia: "Os slides ficam na coluna da esquerda. Clique na caixa antes de escrever. Tema e transição ficam em Design e Transições, e apresentar é F5.", pedidos: ["Cria um slide novo", "Melhora este slide", "Começa a apresentação"] },
  arquivos: { nome: "gerenciador de arquivos", guia: "A busca fica no alto. Clique duplo abre, botão direito mostra as opções. Confira a pasta no caminho de cima antes de mexer.", pedidos: ["Acha um arquivo", "Organiza esta pasta", "O que está ocupando espaço?"] },
  ajustes: { nome: "configurações", guia: "Há uma busca no alto: é o caminho mais curto. Cada assunto tem outra tela por dentro (Bateria, depois Uso da bateria). Uma chave já ligada não precisa de toque.", pedidos: ["O que está gastando bateria?", "Liga o modo escuro", "Libera espaço"] },
  pesquisa: { nome: "página de pesquisa", guia: "Isto é só a lista de resultados: abra o do site oficial. Resultado com Patrocinado é anúncio.", pedidos: ["Abre o site oficial", "Resume os resultados", "Procura imagens"] },
  codigo: { nome: "editor de código", guia: "A paleta de comandos (ctrl+shift+p) faz quase tudo, e ctrl+p abre um arquivo pelo nome. Terminal é onde se roda comando: não escreva nele sem ordem.", pedidos: ["Explica este código", "Acha este erro", "Abre um arquivo"] },
  desenho: { nome: "editor de imagem ou design", guia: "Escolha o elemento antes de mudar cor, tamanho ou texto. Modelos e opções com coroa são pagos. Baixar fica em Compartilhar ou Arquivo.", pedidos: ["Tira o fundo", "Muda as cores", "Baixa em PNG"] },
  mapa: { nome: "mapa", guia: "Busque o lugar, depois Rotas. O tipo (carro, ônibus, a pé) fica no alto da rota.", pedidos: ["Como chego lá?", "O que tem aqui perto?", "Está aberto agora?"] },
  agenda: { nome: "agenda", guia: "Criar fica no botão de mais (+) ou clicando no horário. Confira dia, hora e fuso antes de Salvar.", pedidos: ["O que tenho hoje?", "Marca um compromisso", "Estou livre amanhã?"] },
  notas: { nome: "app de notas", guia: "A busca acha a nota pelo texto. Quase tudo salva sozinho.", pedidos: ["Anota uma coisa", "Acha uma nota", "Faz uma lista"] },
  fotos: { nome: "app de fotos", guia: "Busque por pessoa, lugar ou data. Apagar manda para a lixeira por um tempo. Editar fica com a foto aberta.", pedidos: ["Acha uma foto", "Cria um álbum", "Melhora esta foto"] },
  apps: { nome: "loja de aplicativos", guia: "O primeiro resultado pode ser anúncio: confira o nome e quem fez. Atualizações ficam no perfil, em Gerenciar apps.", pedidos: ["Atualiza meus apps", "Instala um app", "O que está ocupando espaço?"] },
  leitura: { nome: "leitor ou notícia", guia: "O texto continua rolando para baixo. Aviso de assinatura e cookies pode cobrir a página.", pedidos: ["Resume esta página", "Lê em voz alta", "Qual é a fonte?"] },
  ia: { nome: "conversa com uma IA", guia: "O campo de mensagem fica embaixo; conversa nova fica ao lado. Espere a resposta terminar antes de ler.", pedidos: ["Começa uma conversa nova", "Resume a resposta", "Acha uma conversa antiga"] },
  governo: { nome: "serviço público", guia: "Use a busca por serviço. Entrar com gov.br, código e reconhecimento de rosto são só com ele. Confira o endereço .gov.br.", pedidos: ["Acha um serviço", "Quais documentos preciso?", "Explica esta página"] },
  banco: { nome: "banco", guia: "Aqui você não mexe: diga que banco e pagamento são só com ele.", pedidos: [] },
  saude: { nome: "app de saúde", guia: "Histórico e metas ficam no perfil ou em Resumo. Não mude medida nem remédio sem ordem.", pedidos: ["Como foi minha semana?", "Registra um treino", "Muda minha meta"] },
  navegador: { nome: "navegador", guia: "A barra de endereço é ctrl+l. Baixados são ctrl+j e o histórico é ctrl+h.", pedidos: ["Resume esta página", "Acha isto na página", "Abre o que baixei"] },
  outro: { nome: "", guia: "", pedidos: ["O que dá para fazer aqui?", "Resume esta tela", "Me ajuda com isto"] },
};

/** Nome | tipo | como reconhecer: no processo ou no pacote do app e, no navegador, no título e no endereço. */
const LISTA = `
Google Sala de Aula|escola|classroom|sala de aula
Google Forms|escola|docs\\.google\\.com/forms|formularios google|google forms
Moodle|escola|moodle
Khan Academy|escola|khan ?academy
Duolingo|escola|duolingo
Canvas|escola|instructure
Plurall|escola|plurall
Quizlet|escola|quizlet
Kahoot|escola|kahoot
Brainly|escola|brainly
Google Meet|reuniao|meet\\.google|google meet|apps\\.meetings|apps\\.tachyon|^meet\\b
Zoom|reuniao|\\bzoom\\b|zoom\\.us|videomeetings
Skype|conversa|skype
Telegram|conversa|telegram
WhatsApp|conversa|whatsapp
Discord|conversa|discord
Messenger|conversa|messenger|facebook\\.orca
Signal|conversa|signal|securesms
Mensagens|conversa|apps\\.messaging|android\\.mms|samsung\\.android\\.messaging|google messages
Slack|conversa|slack
Viber|conversa|viber
Gmail|email|gmail|mail\\.google|android\\.gm\\b
Outlook|email|outlook|olk\\b
Proton Mail|email|proton ?mail
YouTube Music|musica|youtube music|music\\.youtube|apps\\.youtube\\.music
YouTube|video|youtube
Netflix|video|netflix
Prime Video|video|prime video|primevideo|amazon\\.avod
Disney+|video|disney ?\\+|disneyplus|disney plus
Max|video|hbomax|\\bhbo\\b|play\\.max\\.com
Globoplay|video|globoplay
Crunchyroll|video|crunchyroll
Twitch|video|twitch
VLC|video|\\bvlc\\b|videolan
Spotify|musica|spotify
Deezer|musica|deezer
SoundCloud|musica|soundcloud
Instagram|rede|instagram
Facebook|rede|facebook
TikTok|rede|tiktok|musically|ugc\\.trill
X|rede|twitter|\\bx\\.com| / x$
Reddit|rede|reddit
Pinterest|rede|pinterest
LinkedIn|rede|linkedin
Threads|rede|threads|instagram\\.barcelona
Snapchat|rede|snapchat
Bluesky|rede|bluesky|bsky
Kwai|rede|kwai
BeReal|rede|bereal
Steam|jogos|steam
Epic Games|jogos|epic ?games|epicgames
Xbox|jogos|xboxpcapp|\\bxbox\\b|gamepass
GOG|jogos|gog ?galaxy|\\bgog\\b
Ubisoft Connect|jogos|ubisoft|upc\\b
EA app|jogos|eadesktop|\\bea app\\b|electronic arts
Battle.net|jogos|battle\\.net
Riot|jogos|riotclient|riot client
Rockstar Games|jogos|rockstar|launcherpatcher
PlayStation|jogos|playstation|scea
Nintendo|jogos|nintendo
itch.io|jogos|itch\\.io
Roblox|jogos|roblox
CurseForge|jogos|curseforge
Minecraft Launcher|jogos|minecraft ?launcher
Mercado Livre|compras|mercado ?livre|mercadolibre
Amazon|compras|amazon
Shopee|compras|shopee
AliExpress|compras|aliexpress
Shein|compras|shein|zzkko
Magalu|compras|magalu|magazine luiza|luizalabs
KaBuM|compras|kabum
OLX|compras|\\bolx\\b
Temu|compras|temu|einnovation
Terabyte|compras|terabyte
Pichau|compras|pichau
iFood|comida|ifood
Rappi|comida|rappi|grability
Zé Delivery|comida|ze delivery|zedelivery|ze-delivery
Uber Eats|comida|uber ?eats
Uber|transporte|\\buber\\b|ubercab
99|transporte|\\b99app|taxis\\.99|^99\\b
Moovit|transporte|moovit|tranzmate
Cittamobi|transporte|cittamobi
Google Docs|documento|documentos google|google docs|docs\\.google\\.com/document|docs\\.editors\\.docs
Word|documento|winword|office\\.word|microsoft word|\\.docx
LibreOffice|documento|soffice|libreoffice
Google Planilhas|planilha|planilhas google|google sheets|spreadsheets|docs\\.editors\\.sheets
Excel|planilha|\\bexcel\\b|office\\.excel
Google Apresentações|slides|apresentacoes google|google slides|google\\.com/presentation|docs\\.editors\\.slides
PowerPoint|slides|powerpnt|powerpoint
Gamma|slides|\\bgamma\\b
Notion|notas|notion
Obsidian|notas|obsidian
OneNote|notas|onenote
Google Keep|notas|google keep|keep\\.google|android\\.keep
Bloco de notas|notas|^notepad|bloco de notas|miui\\.notes
Trello|notas|trello
Google Drive|arquivos|google drive|drive\\.google|apps\\.docs\\b
OneDrive|arquivos|onedrive|skydrive
Dropbox|arquivos|dropbox
MEGA|arquivos|\\bmega(?:sync|\\.nz|\\.io)
Explorador de Arquivos|arquivos|^explorer|documentsui|fileexplorer|nbu\\.files|myfiles
Configurações|ajustes|systemsettings|android\\.settings|^configuracoes$|miui\\.securitycenter|applicationframehost configuracoes
Play Store|apps|android\\.vending|play\\.google|google play
Microsoft Store|apps|winstore|microsoft store
GetApps|apps|mipicks|getapps
Visual Studio Code|codigo|visual studio code|^code\\b
GitHub|codigo|github
Cursor|codigo|^cursor\\b
Canva|desenho|canva
Figma|desenho|figma
Photoshop|desenho|photoshop
GIMP|desenho|\\bgimp
Blender|desenho|blender
CapCut|desenho|capcut|lemon\\.lvoverseas
Premiere|desenho|premiere
DaVinci Resolve|desenho|resolve
Paint|desenho|mspaint
Google Maps|mapa|google maps|maps\\.google|google\\.[a-z.]+/maps|apps\\.maps
Waze|mapa|waze
Google Agenda|agenda|google agenda|calendar\\.google|google calendar|android\\.calendar
Google Fotos|fotos|google fotos|photos\\.google|apps\\.photos|google photos
Galeria|fotos|gallery|galeria
ChatGPT|ia|chatgpt|openai
Gemini|ia|gemini|google\\.android\\.apps\\.bard
Claude|ia|claude
Copilot|ia|copilot
Perplexity|ia|perplexity
Wikipedia|leitura|wikipedia
Kindle|leitura|kindle
Medium|leitura|medium\\.com
G1|leitura|\\bg1\\b
gov.br|governo|gov\\.br
Banco|banco|nubank|\\bnu\\b production|itau|bradesco|santander|banco do brasil|\\bcaixa\\b (?:tem|economica)|\\binter\\b (?:co|banco)|bancointer|picpay|mercado ?pago|c6 ?bank|paypal
Strava|saude|strava
Mi Fitness|saude|mi fitness|xiaomi\\.wearable|mi\\.health
Google Fit|saude|google fit|apps\\.fitness
`.trim().split("\n").map((l) => { const [app, tipo, ...r] = l.split("|"); return { app, tipo: tipo as Tipo, como: new RegExp(r.join("|")) }; });

/** O que só vale naquele app, além do jeito do tipo dele. */
const SO_DELE: Record<string, string> = {
  "Google Sala de Aula": "Pendentes fica no menu de três risquinhos.",
  "Microsoft Teams": "A barra do lado tem Atividade, Chat, Equipes, Tarefas (ou Atribuições) e Calendário. Nota de trabalho: Tarefas, depois Devolvidas ou Concluídas. Reunião: Calendário, depois Ingressar.",
  "Discord": "Os servidores são as bolinhas da esquerda, muitas só com as iniciais do nome. Canal com # é de texto; call é canal de voz, e entrar nele já conecta.",
  "Steam": "Instalar fica na BIBLIOTECA. Gráficos e idioma de um jogo ficam em Propriedades (engrenagem) ou dentro do próprio jogo.",
  "Epic Games": "No fim do pedido o botão é Fazer pedido. Se pedir para marcar termos novos ou provar que não é robô, pare e chame ele.",
  "Telegram": "A busca do alto acha canais, grupos e pessoas. Canal com VIP ou pago é outro.",
  "WhatsApp": "Grupo e pessoa podem ter nomes parecidos. Silenciar pede a duração e só vale depois do OK.",
  "Configurações": "No celular: Bateria, depois Uso da bateria, mostra o gasto de cada app.",
  "Google Docs": "Depois de pôr a pessoa em Compartilhar, troque a permissão ao lado antes de Enviar.",
};

const NAVEGADOR = /^(?:chrome|msedge|firefox|brave|opera|vivaldi|arc|zen|com\.android\.chrome|com\.brave\.browser|org\.mozilla\.firefox|com\.microsoft\.emmx|com\.opera\.browser|com\.sec\.android\.app\.sbrowser|com\.mi\.globalbrowser)$/i;
export const ehNavegadorWeb = (processo: string): boolean => NAVEGADOR.test(processo.trim());
const PESQUISA = /(?:- |\b)(?:pesquisa google|google search|pesquisa do google)\b|- (?:busca|pesquisa)? ?bing\b|\bduckduckgo\b|google\.[a-z.]+\/search/;

/** App desconhecido: o tipo sai do que há na tela. Precisa de duas pistas diferentes, para uma palavra solta não decidir. */
const PISTAS: [Tipo, RegExp[]][] = [
  ["conversa", [/(?:digite|escreva|type) (?:uma|a) mens|^mensagem$/, /conversas|chats/, /(?:online|visto por ultimo|digitando)/, /mensagem de voz|ligacao de (?:voz|video)/]],
  ["email", [/caixa de entrada|inbox/, /escrever|redigir|compose/, /rascunhos|drafts/, /spam|lixo eletronico/]],
  ["escola", [/\bturmas?\b|disciplinas?/, /atividades|tarefas|assignments/, /\bnotas?\b|boletim|grades/, /entregar|entrega:/]],
  ["comida", [/sacola|cardapio/, /restaurantes?|lanches|pizza/, /taxa de entrega|entrega gratis/]],
  ["compras", [/carrinho|cart\b/, /frete|entrega/, /comprar|buy now/, /r\$ ?\d/]],
  ["musica", [/playlists?/, /\bfaixa|musicas?|album|artista/, /aleatorio|shuffle/]],
  ["video", [/assistir|watch/, /legendas?/, /episodios?|temporada/, /tela cheia/]],
  ["ajustes", [/wi-?fi/, /bluetooth/, /notificacoes/, /privacidade|seguranca/, /sobre o/]],
  ["rede", [/seguidores|followers/, /seguindo|following/, /curtir|like/, /publicar|postar/]],
  ["jogos", [/biblioteca|library/, /\bjogar\b|\bplay\b/, /\bloja\b|store/, /conquistas|achievements/]],
  ["agenda", [/\bhoje\b/, /semana|week/, /\bmes\b|month/, /novo evento|criar evento/]],
];

/** O app e o tipo de lugar. `url` só no navegador, quando se sabe. Pura. */
export function lugarDe(j: Pick<Janela, "titulo" | "processo"> & Partial<Pick<Janela, "elementos" | "textos">>, url = ""): Lugar {
  const processo = semAcento(j.processo).replace(/\.exe$/, "").trim(), web = ehNavegadorWeb(processo), titulo = semAcento(j.titulo).replace(/ [-–—] (?:google chrome|microsoft.? edge|mozilla firefox|brave|opera|pessoal).*$/, "").trim();
  const faz = (app: string, tipo: Tipo): Lugar => ({ app, tipo, guia: [TIPOS[tipo].guia, SO_DELE[app]].filter(Boolean).join(" ") });
  const onde = web ? `${titulo} ${semAcento(url).slice(0, 200)}` : processo;
  if (web && PESQUISA.test(onde)) return faz("Pesquisa", "pesquisa");
  // O Teams é escola e reunião ao mesmo tempo: o que há na barra dele decide o jeito.
  if (/\bms-?teams\b|microsoft teams|teams\.(?:microsoft|live)|microsoft\.teams/.test(onde)) { const l = faz("Microsoft Teams", /\b(?:tarefas|atribuicoes|assignments)\b/.test(semAcento((j.elementos ?? []).map((e) => e.nome).join(" "))) ? "escola" : "reuniao"); return l; }
  // O nome do site fica no fim do título: "Como usar o Discord - YouTube" é o YouTube.
  const fim = titulo.split(/ [-–—|•] /).at(-1) ?? "", endereco = semAcento(url).replace(/^https?:\/\//, "").replace(/[?#].*$/, "");
  const a = web ? LISTA.find((x) => endereco && x.como.test(endereco)) ?? LISTA.find((x) => x.como.test(fim)) ?? (endereco ? undefined : LISTA.find((x) => x.como.test(titulo.split(/ [-–—|•] /)[0])))
    : LISTA.find((x) => x.como.test(processo)) ?? (/^(?:applicationframehost|app|)$/.test(processo) ? LISTA.find((x) => x.como.test(fim) || x.como.test(titulo)) : undefined);
  if (a) return faz(a.app, a.tipo);
  const nome = (web ? j.titulo.split(/ [-–—|•] /)[0] : /\./.test(processo) ? j.titulo : j.titulo.split(/ [-–—] /).at(-1) ?? "").trim().slice(0, 40) || j.processo;
  const nomes = [...(j.elementos ?? []).map((e) => e.nome), ...(j.textos ?? [])].slice(0, 160).map((n) => semAcento(n).slice(0, 60));
  const [tipo, quantas] = PISTAS.map(([t, l]) => [t, l.filter((r) => nomes.some((n) => r.test(n))).length] as const).sort((x, y) => y[1] - x[1])[0] ?? ["outro", 0];
  return quantas >= 2 ? faz(nome, tipo) : web ? faz(nome, "navegador") : faz(nome, "outro");
}

/** Conversa e e-mail: o que está na tela é de outra pessoa também. */
export const ehParticular = (l: Lugar): boolean => l.tipo === "conversa" || l.tipo === "email" || l.tipo === "banco";

/** O que vai para o cérebro junto com a tela. Pura. */
export function situacao(l: Lugar): string {
  const nome = TIPOS[l.tipo].nome;
  return `Onde você está: ${l.app}${nome ? ` (${nome})` : ""}.${l.guia ? ` Como funciona: ${l.guia}` : " Você não conhece este app. Procure pelo jeito comum: ícone de três risquinhos ou três pontinhos abre o menu, engrenagem abre os ajustes, a foto abre a conta, a lupa busca. Ícone sem nome: abra e veja."}`;
}

/** Três pedidos que combinam com o lugar, só pelo nome do app: nada do que está na tela entra aqui. Pura. */
export const sugestoes = (l: Lugar): string[] => [...TIPOS[l.tipo].pedidos];

/** A tela é uma conversa (ou e-mail) e o pedido é sobre outro app: o que está escrito nela não vai para o cérebro. Pura. */
export function tampar(l: Lugar, pedido: string): boolean {
  if (!ehParticular(l)) return false;
  const p = semAcento(pedido), citados = LISTA.filter((x) => x.app.length > 3 && (` ${p.replace(/[^a-z0-9]+/g, " ")} `.includes(` ${semAcento(x.app).replace(/[^a-z0-9]+/g, " ")} `) || x.como.test(p)));
  return citados.length > 0 && !citados.some((x) => x.app === l.app || x.tipo === l.tipo);
}

const PEDE_GRATIS = /\b(?:resgat\w*|gratis|gratuit\w*|de graca)\b/, BOTAO_DE_COMPRA = /\b(?:comprar|buy|pagar|pay|checkout|finalizar|fazer pedido|place order|confirmar (?:o )?pedido|concluir (?:o )?pedido)\b/;
/** O total que a página mostra, em reais (ou na moeda dela). null: não dá para saber. Pura. */
export function totalNaTela(nomes: readonly string[]): number | null {
  const l = nomes.map((n) => semAcento(n).replace(/\s+/g, " ").trim()), preco = (t: string): number | null => {
    if (/\b(?:gratis|free)\b/.test(t)) return 0;
    const m = /(?:r\$|us\$|\$|€|£|brl|usd|eur) ?(\d[\d.,]*)|(\d[\d.,]*) ?(?:r\$|€|reais|brl|usd|eur)/.exec(t); if (!m) return null;
    const n = (m[1] ?? m[2]).replace(/[.,](?=\d{3}\b)/g, "").replace(",", "."); return Number.isFinite(Number(n)) ? Number(n) : null;
  };
  const valores = l.flatMap((t, i) => { if (!/^(?:sub)?total\b|\btotal(?: do pedido| a pagar)?:?/.test(t) || /^subtotal/.test(t)) return []; const v = preco(t) ?? (l[i + 1] !== undefined ? preco(l[i + 1]) : null); return v === null ? [] : [v]; });
  // Dois totais diferentes na tela: vale o pior.
  return valores.length ? Math.max(...valores) : null;
}
/** Ele pediu para resgatar algo grátis e o botão fecha um pedido: "pode" com total zero, "cobra" com qualquer valor, "nao-sei" sem total à vista. Pura. */
export function resgateGratis(pedido: string, botao: string, nomes: readonly string[]): { pode: boolean; total: number | null } | null {
  if (!PEDE_GRATIS.test(semAcento(pedido)) || !BOTAO_DE_COMPRA.test(semAcento(botao))) return null;
  const total = totalNaTela(nomes); return { pode: total === 0, total };
}
