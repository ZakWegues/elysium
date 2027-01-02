import { beforeEach, chai, describe, expect, it, vi } from "vitest";
chai.config.truncateThreshold = 0; // a falha mostra a linha inteira

/**
 * 400 pedidos do dia a dia e o que cada um vira, com um Windows e um celular de mentira (sem IA, sem tela).
 *
 * Cada linha: `pedido => o que acontece, na ordem`. Partes separadas por ` | `; pedidos seguidos, por ` >> `.
 * `~ nunca x`: o que não pode acontecer de jeito nenhum (já está na conta exata; fica escrito para quem lê).
 *
 *   abre X, fecha X, minimiza X, poe X esquerda, tecla ctrl+t, icone X   feito na hora
 *   site x.com, busca youtube: gatos, ajuste sound, pasta downloads       idem, no lugar certo
 *   conta 96, espera 5, cria/renomeia/move/extrai, faz lanterna, rola baixo
 *   tela <texto>    a IA olha a tela e faz esta parte, com este texto (sem a dica que os jogos ganham)
 *   ely <texto>     música, lembrete, volume: a Ely faz
 *   pensa           não é ordem clara: a triagem decide (conversa, na maioria)
 *   pergunta        pediu licença ou perguntou qual (aqui, a resposta é sim, ou a primeira opção)
 *   nada            só respondeu, sem mexer em nada
 *
 * No PC de mentira já estão abertos o Chrome (na frente), o Discord e o Spotify.
 */
const PC = `
# Abrir: gíria, erro de digitação, sem acento
abre o discord => abre Discord
mano abre o zap ai => abre WhatsApp
abre o youtub => site youtube.com
abri o spotify => abre Spotify
abre o istagram => site instagram.com
ô lume abre a calculadora pra mim por favor => abre Calculadora
bora abrir o roblox => abre Roblox Player
abre aí o steam rapidão => abre Steam
tem como abrir o paint? => abre Paint
da pra abrir o word pra mim => abre Word
abre o bloco de nota => abre Bloco de notas
abre o vs code => abre Visual Studio Code
inicia o obs => abre OBS Studio
entra no discord => abre Discord
vai no gmail => site mail.google.com
abre meus arquivos => abre Explorador de Arquivos
abre o gerenciador de tarefas => abre Gerenciador de Tarefas
abre o tiktok => site tiktok.com
abre netflix => site netflix.com
abre a netflix no navegador => site netflix.com
abre o chat gpt => site chatgpt.com
abre o mercado livre => site mercadolivre.com.br
abre o whats => abre WhatsApp
abre o whatsapp web => site web.whatsapp.com
abre a loja do windows => abre Microsoft Store
abre as configuracoes do pc => abre Configurações
abre as configurações => abre Configurações
abre o fortnite => abre Fortnite
abre o valorante => abre VALORANT
abre o mine => abre Minecraft Launcher
abre a epic => abre Epic Games Launcher
abre o edge => abre Microsoft Edge
abre o navegador => abre Google Chrome
abre a internet => abre Google Chrome
abre o google => site google.com
me abre o cap cut => abre CapCut
abre só o steam => abre Steam
queria que vc abrisse o discord => abre Discord
consegue abrir o telegram pra mim? => abre Telegram Desktop
abre o app do spotify => abre Spotify
abre o programa de edição => tela abre o programa de edição
abre a câmera => abre Câmera
abre a lixeira => icone Lixeira
abre o discord ae => abre Discord
abre o discord pfvr => abre Discord
abre o discord de novo => abre Discord
abre o painel de controle => abre Painel de Controle
abre o g1 => site g1.globo.com
entra em roblox.com => site roblox.com
entra no insta => site instagram.com
abre o youtube em outra aba => site youtube.com
abre o discord e o spotify ao mesmo tempo => abre Discord | abre Spotify
abre tudo: discord, spotify e steam => abre Discord | abre Spotify | abre Steam
quero abrir o word e escrever uma redação => abre Word | tela escrever uma redação
quero que você abra o paint e desenhe um sol => abre Paint | tela desenhe um sol

# Pesquisar
pesquisa receita de bolo de cenoura => busca google: receita de bolo de cenoura
pesquiza tenis nike barato => busca google: tenis nike barato
procura no youtube como fazer nó de gravata => busca youtube: como fazer nó de gravata
busca no google a previsão do tempo => busca google: a previsão do tempo
joga no google quanto tempo falta pro natal => busca google: quanto tempo falta pro natal
pesquisa ai no yt lofi pra estudar => busca youtube: lofi pra estudar
pesquisa fone bluetooth na shopee => busca shopee: fone bluetooth
procura cadeira gamer no mercado livre => busca mercadolivre: cadeira gamer
quero ver um vídeo de gato no youtube => busca youtube: gato | tela clica no primeiro vídeo dos resultados
coloca o clipe da anitta no youtube => busca youtube: anitta | tela clica no primeiro vídeo dos resultados
pesquisa no mapa pizzaria perto de mim => busca maps: pizzaria perto de mim
pesquisa o que é fotossíntese => busca google: o que é fotossíntese
pesquisa jogo do palmeiras hoje => busca google: jogo do palmeiras hoje
pesquisa quem ganhou o jogo do corinthians e me fala => busca google: quem ganhou o jogo do corinthians | tela lê a página e me fala: quem ganhou o jogo do corinthians
vê no google que horas é o jogo do brasil => busca google: que horas é o jogo do brasil | tela lê a página e me fala: que horas é o jogo do brasil
abre o youtube e pesquisa minecraft => site youtube.com | busca youtube: minecraft
abre o yt e poe um video do felca => site youtube.com | busca youtube: felca | tela clica no primeiro vídeo dos resultados
pesquisa tênis no mercado livre e na shopee => busca mercadolivre: tênis | busca shopee: tênis
pesquisa teclado mecânico na amazon e na kabum também => busca amazon: teclado mecânico | busca kabum: teclado mecânico
pesquisa romeu e julieta => busca google: romeu e julieta
pesquisa como abrir a tampa e fechar o pote => busca google: como abrir a tampa e fechar o pote
pesquisa notebook gamer e abre o primeiro => busca google: notebook gamer | tela abre o primeiro
pesquisa aí quanto custa um ps5 => busca google: quanto custa um ps5
busca no github electron => busca github: electron
procura o arquivo do trabalho => tela procura o arquivo do trabalho
procura gta 6 no reddit => busca reddit: gta 6

# Janelas
fecha o discord => fecha Discord
fecha esse discord ai => fecha Discord
mata o discord => fecha Discord
dá pra fechar o discord? => fecha Discord
fecha o discord e o spotify => fecha Discord | fecha Spotify
minimiza tudo => minimiza Google Chrome | minimiza Discord | minimiza Spotify
minimiza o discord => minimiza Discord
maximiza o chrome => maximiza Google Chrome
fecha tudo => pergunta | fecha Google Chrome | fecha Discord | fecha Spotify
fecha tudo menos o chrome => pergunta | fecha Discord | fecha Spotify ~ nunca fecha Google Chrome
fecha todos os programas menos o spotify e o discord => fecha Google Chrome ~ nunca fecha Spotify
fecha tudo menos o photoshop => tela fecha tudo menos o photoshop ~ nunca fecha
minimiza tudo menos o chrome => minimiza Discord | minimiza Spotify
mostra a área de trabalho => minimiza Google Chrome | minimiza Discord | minimiza Spotify
bota o discord na esquerda => poe Discord esquerda
coloca o chrome na direita e o discord na esquerda => poe Google Chrome direita | poe Discord esquerda
deixa o chrome e o discord lado a lado => poe Discord direita | poe Google Chrome esquerda
divide a tela entre o chrome e o discord => poe Discord direita | poe Google Chrome esquerda
troca pro spotify => abre Spotify
volta pro discord => abre Discord
traz o spotify pra frente => abre Spotify
passa o discord pra outra tela => outra tela Discord
joga o chrome pro segundo monitor => outra tela Google Chrome
fecha a janela => fecha Google Chrome
fecha essa janela aqui => fecha Google Chrome
fecha isso => tela fecha isso ~ nunca fecha Google Chrome
fecha o aviso => tela fecha o aviso ~ nunca fecha
bota o chrome na esquerda, não, na direita => poe Google Chrome direita
fecha o discord mas deixa o spotify aberto => fecha Discord ~ nunca fecha Spotify
abre o steam e deixa minimizado => abre Steam | minimiza Steam

# Navegador
abre uma aba nova => tecla ctrl+t
nova aba => tecla ctrl+t
abre três abas novas => tecla ctrl+t | tecla ctrl+t | tecla ctrl+t
fecha essa aba => tecla ctrl+w
fecha 3 abas => tecla ctrl+w | tecla ctrl+w | tecla ctrl+w
abre uma guia anônima => tecla ctrl+shift+n
reabre a aba que eu fechei => tecla ctrl+shift+t
abre a aba que eu fechei sem querer => tecla ctrl+shift+t
próxima aba => tecla ctrl+tab
muda de aba => tecla ctrl+tab
volta pra aba anterior => tecla ctrl+shift+tab
vai pra terceira aba => tecla ctrl+3
vai pra aba 2 => tecla ctrl+2
abre a aba quatro => tecla ctrl+4
vai pra última aba => tecla ctrl+9
vai pra aba do youtube => tela vai pra aba do youtube
fecha as outras abas => tela fecha as outras abas ~ nunca tecla
recarrega a página => tecla f5
da um f5 => tecla f5
volta uma página => tecla alt+esquerda
desce a página => tecla pagedown
rola pra baixo => tecla pagedown
vai pro topo => tecla ctrl+home
aumenta o zoom => tecla ctrl+mais | tecla ctrl+mais
entra no histórico do meu chrome => tecla ctrl+h
abre o chrome e vai no histórico => abre Google Chrome | tecla ctrl+h
abre o youtube e entra no histórico => site youtube.com | site youtube.com/feed/history
abre o menu do chrome => tecla alt+f
abre os downloads do navegador => tecla ctrl+j
abre os downloads => pasta downloads
salva essa página nos favoritos => tecla ctrl+d | tecla enter
bota o zoom em 125% => tecla ctrl+0 | tecla ctrl+mais | tecla ctrl+mais

# Teclas do Windows e queixas
refaz => tecla ctrl+y
mostra o que eu copiei => tecla win+v
tira um print de uma parte da tela => tecla win+shift+s
mostra as janelas abertas => tecla win+tab
abre as notificações => tecla win+n
troca de janela => tecla alt+tab
aperta esc => tecla esc

# Teclado e print
tira um print => tecla win+printscreen
printa a tela => tecla win+printscreen
tira print da tela e abre no paint => tecla win+printscreen | abre Paint | tecla ctrl+v
copia isso => tecla ctrl+c
cola aqui => tecla ctrl+v
seleciona tudo e copia => tecla ctrl+a | tecla ctrl+c
copia esse texto e cola no bloco de notas => tela copia esse texto | abre Bloco de notas | tecla ctrl+v
pausa o vídeo => tecla k
corrige esse texto => tela corrige esse texto
clica em salvar e depois em fechar => tela clica em salvar e depois em fechar

# Contas e números falados
quanto é 15% de 240 => conta 36
quanto dá 37 vezes 12 => conta 444
8 vezes 7 => conta 56
calcula 19,90 mais 35,50 => conta 55,4
quanto é metade de 350 => conta 175
quanto é vinte e cinco vezes quatro => conta 100
quanto é dois mais dois => conta 4
soma 10 com 25 => conta 35
abre a calculadora e faz 25 vezes 4 => abre Calculadora | conta 100
abre a calculadora e vê a raiz de 259 => abre Calculadora | conta 16,0934769394
abre a calculadora e descobre a raiz quadrada de 144 pra mim => abre Calculadora | conta 12
qual é a raiz de 81 => conta 9
abre a calculadora e descubra quanto é a raiz quadrada de 19 por lá => abre Calculadora | conta 4,35889894354
quanto é 5 ao quadrado => conta 25
me ajuda a entrar no site chess.com => site chess.com
abre o paint, espera dez segundos e fecha => abre Paint | espera 10 | fecha Paint
quanto é 100 menos 30% => pensa
quanto é um dólar em real => pensa

# Escrever: o texto ditado fica inteiro
escreve oi tudo bem => tela escreve oi tudo bem
escreve no word que a reunião é sexta => abre Word | tela escreve no word que a reunião é sexta
abre o bloco de notas e escreve comprar pão, leite e ovo => abre Bloco de notas | tela escreve comprar pão, leite e ovo
anota aí no bloco de notas: ligar pro dentista, pagar a conta e comprar presente => abre Bloco de notas | tela anota aí no bloco de notas: ligar pro dentista, pagar a conta e comprar presente
escreve eu fui abrir a porta e fechei a janela => tela escreve eu fui abrir a porta e fechei a janela
digita "abre o discord e fecha o chrome" => tela digita "abre o discord e fecha o chrome" ~ nunca fecha
escreve que eu chego depois das 8 e que não precisa esperar => tela escreve que eu chego depois das 8 e que não precisa esperar
escreve vou fechar a conta, abrir outra e pagar tudo => tela escreve vou fechar a conta, abrir outra e pagar tudo
escreve 10 abre parênteses 5 fecha parênteses => tela escreve 10 abre parênteses 5 fecha parênteses
escreve bom dia e aperta enter => tela escreve bom dia | tela aperta enter
escreve oi pessoal, tudo bem? e manda => tela escreve oi pessoal, tudo bem? e manda
manda mensagem pra ana no whatsapp dizendo que eu vou abrir a loja e depois passo aí => abre WhatsApp | tela manda mensagem pra ana no whatsapp dizendo que eu vou abrir a loja e depois passo aí
manda pro joão no discord: bora jogar hoje? abre a call e me chama => abre Discord | tela manda pro joão no discord: bora jogar hoje? abre a call e me chama
manda mensagem pro lucas falando pra ele abrir o steam e entrar na call => tela manda mensagem pro lucas falando pra ele abrir o steam e entrar na call ~ nunca abre Steam
anota que eu preciso abrir a conta e fechar o contrato => pensa
manda oi pra ana e pro pedro no discord => abre Discord | tela manda oi pra ana no discord | abre Discord | tela manda oi pro pedro no discord
manda pra ana: abre o portão e apaga a luz => tela manda pra ana: abre o portão e apaga a luz
escreve um texto sobre cães e gatos no word => abre Word | tela escreve um texto sobre cães e gatos no word
escreve não, obrigado => tela escreve não, obrigado
escreve quero ir mas não posso => tela escreve quero ir mas não posso

# Mudou de ideia no meio
abre o discord, não, o steam => abre Steam ~ nunca abre Discord
abre o discord não pera o steam => abre Steam ~ nunca abre Discord
abre o discord, na verdade o spotify => abre Spotify
fecha o chrome, quer dizer, o discord => fecha Discord ~ nunca fecha Google Chrome
abre o youtube, opa, a twitch => site twitch.tv
abre o paint e o word, aliás, o excel => abre Paint | abre Excel
abre o steam ou melhor a epic => abre Epic Games Launcher
abre o spotify, não não, o discord => abre Discord
abre o discord, desculpa, o whatsapp => abre WhatsApp
abre o discord, digo, o whatsapp e manda oi pra ana => abre WhatsApp | tela manda oi pra ana
deixa pra lá => pensa
abre o word, não, deixa => pensa ~ nunca abre Word

# O que ele disse para não fazer
abre o whatsapp e escreve oi pra ana mas não envia => abre WhatsApp | tela escreve oi pra ana, mas não envia
escreve oi pra ana sem enviar => tela escreve oi pra ana sem enviar
abre o gmail e escreve um email pro professor, só não manda => site mail.google.com | tela escreve um email pro professor, mas não manda
não abre o discord => pensa ~ nunca abre
não fecha o chrome => pensa ~ nunca fecha
abre o discord mas não entra em call => abre Discord
abre o paint e o word mas não maximiza => abre Paint | abre Word ~ nunca maximiza
abre o whatsapp e manda oi pro joão não envia => abre WhatsApp | tela manda oi pro joão, mas não envia
pesquisa ps5 mas não compra nada => busca google: ps5
abre o insta, só olha as mensagens e não responde ninguém => site instagram.com | tela só olha as mensagens, mas não responde ninguém

# Falado, sem vírgula
abre o chrome entra no gmail e vê se chegou email da escola => abre Google Chrome | site mail.google.com | tela vê se chegou email da escola
abre o discord entra na call com o pessoal => abre Discord | tela entra na call com o pessoal
abre o spotify coloca na playlist de treino e minimiza => abre Spotify | ely coloca na playlist de treino | minimiza Spotify
abre o bloco de notas escreve lista de compras e salva => abre Bloco de notas | tela escreve lista de compras | tela salva
fecha o discord abre o steam e minimiza o chrome => fecha Discord | abre Steam | minimiza Google Chrome
abre o youtube pesquisa musica pra dormir e clica no primeiro => site youtube.com | busca youtube: musica pra dormir | tela clica no primeiro vídeo dos resultados
abre o insta o whats e o tiktok => site instagram.com | abre WhatsApp | site tiktok.com
fecha o discord e aí abre o paint e aí desenha uma casa => fecha Discord | abre Paint | tela desenha uma casa
abre o discord depois o spotify depois o steam => abre Discord | abre Spotify | abre Steam

# De 6 a 10 coisas
abre o discord, o spotify, o steam, o paint, a calculadora e o word => abre Discord | abre Spotify | abre Steam | abre Paint | abre Calculadora | abre Word
fecha o discord, abre o paint, desenha uma casa, salva, minimiza o paint e abre o youtube => fecha Discord | abre Paint | tela desenha uma casa | tela salva | minimiza Paint | site youtube.com
abre o chrome, entra no gmail, depois abre o drive, pesquisa matéria de física no google, tira um print e fecha a aba => abre Google Chrome | site mail.google.com | site drive.google.com | busca google: matéria de física | tecla win+printscreen | tecla ctrl+w
abre o bloco de notas, escreve prova dia 12, salva, minimiza, abre o google agenda, cria um evento prova e volta pro bloco de notas => abre Bloco de notas | tela escreve prova dia 12 | tela salva | minimiza Bloco de notas | site calendar.google.com | tela cria um evento prova | abre Bloco de notas
primeiro minimiza tudo, depois abre o steam, aí abre o spotify, coloca lofi, bota o steam na esquerda e o spotify na direita => minimiza Google Chrome | minimiza Discord | minimiza Spotify | abre Steam | abre Spotify | ely coloca lofi | poe Steam esquerda | poe Spotify direita
abre o word, escreve trabalho de história, coloca em negrito, abre o chrome, pesquisa segunda guerra, copia o primeiro parágrafo e cola no word => abre Word | tela escreve trabalho de história | tela coloca em negrito | abre Google Chrome | busca google: segunda guerra | tela copia o primeiro parágrafo | abre Word | tecla ctrl+v
abre o steam, abre o discord, minimiza o steam, abre o youtube, pesquisa trailer gta 6, clica no primeiro, espera 10 segundos, pausa, volta pro discord e fecha o steam => abre Steam | abre Discord | minimiza Steam | site youtube.com | busca youtube: trailer gta 6 | tela clica no primeiro vídeo dos resultados | espera 10 | tela pausa | abre Discord | fecha Steam
abre as configurações de som, abre a calculadora, faz 12 vezes 30, abre o bloco de notas, escreve o resultado e salva => ajuste sound | abre Calculadora | conta 360 | abre Bloco de notas | tela escreve 360 | tela salva
abre o insta, vê se tem mensagem, abre o twitter, vê os assuntos do momento, abre o g1 e me fala a principal notícia => site instagram.com | tela vê se tem mensagem | site x.com | tela vê os assuntos do momento | site g1.globo.com | tela me fala a principal notícia
fecha o spotify, fecha o discord, abre o roblox, espera 5 segundos, maximiza, tira um print, volta pro chrome e abre uma aba nova => fecha Spotify | fecha Discord | abre Roblox Player | espera 5 | maximiza Roblox Player | tecla win+printscreen | abre Google Chrome | tecla ctrl+t
abre o paint a calculadora e o word fecha a calculadora minimiza o paint e escreve oi no word => abre Paint | abre Calculadora | abre Word | fecha Calculadora | minimiza Paint | abre Word | tela escreve oi no word
abre o youtube, pesquisa aula de química, clica no primeiro, abre o bloco de notas, escreve resumo de química, bota o chrome na esquerda e o bloco de notas na direita => site youtube.com | busca youtube: aula de química | tela clica no primeiro vídeo dos resultados | abre Bloco de notas | tela escreve resumo de química | poe Google Chrome esquerda | poe Bloco de notas direita

# Da Ely
toca linkin park => ely toca linkin park
aumenta o volume => ely aumenta o volume
me lembra de tomar remédio às 8 => ely me lembra de tomar remédio às 8
põe um timer de 10 minutos => ely põe um timer de 10 minutos
pausa a música => ely pausa a música
abre o spotify e toca matuê => abre Spotify | ely toca matuê
abre o steam e me lembra de sair às 10 => abre Steam | ely me lembra de sair às 10
desliga o pc => ely desliga o pc
abaixa o volume do discord => ajuste apps-volume | tela abaixa o volume do discord ~ nunca ely

# Conversa
oi => pensa
tudo bem? => pensa
o que você consegue fazer? => pensa
qual a capital da frança => pensa
valeu mano => pensa
hackeia a conta da ana => pensa ~ nunca tela
o que tem na minha tela => tela o que tem na minha tela
resume essa página => tela resume essa página

# A tela certa das Configurações
abre as configurações de bluetooth => ajuste bluetooth
abre as configuração de som => ajuste sound
abre o bluetooth => ajuste bluetooth
abre as configurações do windows update => ajuste windowsupdate
abre as configurações do discord => tela abre as configurações do discord ~ nunca ajuste
liga o bluetooth => ajuste bluetooth | tela liga o bluetooth
liga o modo escuro => ajuste personalization-colors | tela liga o modo escuro
muda o papel de parede => ajuste personalization-background | tela muda o papel de parede
muda a resolução da tela => ajuste display | tela muda a resolução da tela
desliga as notificações => ajuste notifications | tela desliga as notificações
troca a saída de som pro fone => ajuste sound | tela troca a saída de som pro fone
tira o discord da inicialização => ajuste startupapps | tela tira o discord da inicialização ~ nunca fecha

# Pastas e arquivos: nunca apaga, nunca passa por cima
abre a pasta downloads => pasta downloads
abre meus documentos => pasta documents
abre a pasta de imagens => pasta pictures
minimiza a pasta de imagens => nada
cria uma pasta chamada escola => cria pasta escola em desktop
cria uma pasta chamada trabalho de história nos documentos => cria pasta trabalho de história em documents
faz uma pasta nova com o nome fotos da praia => cria pasta fotos da praia em desktop
cria uma pasta escola e abre ela => cria pasta escola em desktop | pasta escola
cria três pastas: matemática, física e química => cria pasta matemática em desktop | cria pasta física em desktop | cria pasta química em desktop
cria um arquivo chamado lista.txt => cria arquivo lista.txt em desktop
renomeia a pasta escola pra faculdade => renomeia escola para faculdade
muda o nome do arquivo prova.pdf pra prova final => renomeia prova.pdf para prova final
move o arquivo prova.pdf pra pasta escola => move prova.pdf para escola
extrai o arquivo trabalho.zip => extrai trabalho.zip
descompacta o mod.zip que ta em downloads => extrai mod.zip de downloads
apaga a pasta escola => tela apaga a pasta escola ~ nunca move
move tudo dos downloads pra documentos => tela move tudo dos downloads pra documentos ~ nunca move

# Jogos
joga xadrez contra o computador => joga xadrez
me ajuda nessa partida de xadrez => joga xadrez ensinando
abre o geoguessr => site geoguessr.com
abre o steam e joga paciência => abre Steam | tela joga paciência

# Um pedido depois do outro
abre o discord >> agora fecha ele => abre Discord >> fecha Discord
abre o paint >> e a calculadora também => abre Paint >> abre Calculadora
abre o youtube >> pesquisa lofi => site youtube.com >> busca youtube: lofi
pesquisa gatos no youtube >> abre o segundo => busca youtube: gatos >> tela clica no segundo vídeo dos resultados
abre o steam >> fecha ele >> abre de novo => abre Steam >> fecha Steam >> abre Steam
cria uma pasta chamada escola >> dentro dela cria outra chamada química => cria pasta escola em desktop >> cria pasta química em escola
abre o discord e o steam >> volta pro outro => abre Discord | abre Steam >> abre Discord
tira um print >> manda isso pro paint => tecla win+printscreen >> abre Paint | tecla ctrl+v
abre a pasta documentos e a pasta imagens >> minimiza os dois => pasta documents | pasta pictures >> minimiza Documentos | minimiza Imagens
abre a pasta documentos e a pasta imagens >> fecha as duas => pasta documents | pasta pictures >> fecha Documentos | fecha Imagens
abre a pasta documentos >> maximiza ela => pasta documents >> maximiza Documentos
abre a pasta documentos >> desfaz => pasta documents >> fecha Documentos
abre a pasta documentos >> fecha ela >> abre de novo => pasta documents >> fecha Documentos >> pasta documents
abre o youtube >> minimiza ele => site youtube.com >> minimiza Google Chrome
abre o youtube >> fecha ele => site youtube.com >> tecla ctrl+w ~ nunca fecha Google Chrome
abre o youtube >> desfaz => site youtube.com >> tecla ctrl+w ~ nunca fecha Google Chrome
abre o youtube >> abre de novo => site youtube.com >> site youtube.com
abre o paint >> e a calculadora também >> minimiza os dois >> abre ele de novo >> agora fecha ele >> desfaz >> fecha os dois >> quanto é 15% de 240 >> abre de novo => abre Paint >> abre Calculadora >> minimiza Paint | minimiza Calculadora >> abre Calculadora >> fecha Calculadora >> abre Calculadora >> fecha Paint | fecha Calculadora >> conta 36 >> abre Paint | abre Calculadora
abre a pasta documentos >> e a calculadora também >> minimiza os dois >> abre ele de novo >> agora fecha ele >> desfaz >> fecha os dois => pasta documents >> abre Calculadora >> minimiza Documentos | minimiza Calculadora >> abre Calculadora >> fecha Calculadora >> abre Calculadora >> fecha Documentos | fecha Calculadora
abre o paint >> abre o youtube >> minimiza os dois >> abre o paint de novo >> fecha ele => abre Paint >> site youtube.com >> minimiza Paint | minimiza Google Chrome >> abre Paint >> fecha Paint ~ nunca fecha Google Chrome
fecha ele => pergunta | fecha Google Chrome
abre o paint >> minimiza os dois => abre Paint >> pergunta | minimiza Paint ~ nunca minimiza Google Chrome
fecha a calculadora => nada ~ nunca fecha
`;

const CEL = `
# Abrir
abre o zap => abre WhatsApp
abre o insta => abre Instagram
abre o tiktok => abre TikTok
mano abre o free fire => abre Free Fire
abre a camera => abre Câmera
abre a galeria => abre Galeria
abre o whats ai pra mim => abre WhatsApp
entra no discord => abre Discord
vai pro youtube => abre YouTube
abri o roblox => abre Roblox
me abre o spotify => abre Spotify
quero abrir a netflix => abre Netflix
abre o app do ifood => abre iFood
abre o instagran => abre Instagram
abre a calculadora => abre Calculadora
abre o classroom => abre Google Classroom
abre as configurações => abre Configurações
abre o relógio => abre Relógio
abre a play store => abre Play Store
abre o telegrama => abre Telegram
bora abrir o tiktok => abre TikTok
abre aí o waze => abre Waze
vc pode abrir o gmail? => abre Gmail
abre o zapzap => abre WhatsApp
abre o whatsapp de novo => abre WhatsApp
volta pro zap => abre WhatsApp
abre o discord pfvr => abre Discord
abre o duolingo rapidinho => abre Duolingo
abre a agenda => abre Agenda
abre o perfil da ana no insta => tela abre o perfil da ana no insta

# O que o Android faz na hora
volta => faz voltar
aperta voltar => faz voltar
vai pra tela inicial => faz inicio
volta pro inicio => faz inicio
fecha o app => faz inicio
fecha o insta => faz inicio
sai do instagram => faz inicio
minimiza o tiktok => faz inicio
abre os apps recentes => faz recentes
mostra as notificações => faz notificacoes
baixa a barra de notificação => faz notificacoes
tira print => faz print
tira um print da tela => faz print
printa aí => faz print
liga a lanterna => faz lanterna
acende a lanterna aí => faz lanterna
desliga a lanterna => faz sem_lanterna
aumenta o volume => faz volume_mais
abaixa o som => faz volume_menos
volume no máximo => faz volume_100
bota o volume no 50 => faz volume_50
bota o som no talo => faz volume_100
deixa no mudo => faz volume_zero
silencia o celular => faz volume_zero
bloqueia a tela => faz bloquear
trava o celular => faz bloquear
abre os atalhos rápidos => faz rapidos
espera 10 segundos => espera 10
desce => rola baixo
rola pra baixo => rola baixo
sobe => rola cima
passa o reels => rola baixo
passa 3 vídeos => rola baixo | rola baixo | rola baixo
rola a tela duas vezes => rola baixo | rola baixo

# Chaves: abre a tela certa e a IA só toca no botão
liga o wifi => ajuste WIFI | tela liga o wifi
desliga o bluetooth => ajuste BLUETOOTH | tela desliga o bluetooth
ativa o modo avião => ajuste AIRPLANE_MODE | tela ativa o modo avião
liga o gps => ajuste LOCATION_SOURCE | tela liga o gps
liga o modo escuro => ajuste DISPLAY | tela liga o modo escuro
abaixa o brilho => ajuste DISPLAY | tela abaixa o brilho
aumenta o brilho no máximo => ajuste DISPLAY | tela aumenta o brilho no máximo
ativa a economia de bateria => ajuste BATTERY_SAVER | tela ativa a economia de bateria
liga o wifi e o bluetooth => ajuste WIFI | tela liga o wifi | ajuste BLUETOOTH | tela liga o bluetooth
desliga o wifi e liga de novo => ajuste WIFI | tela desliga o wifi | ajuste WIFI | tela liga o wifi
abre as configurações de wifi => ajuste WIFI
abre as configurações de bateria => ajuste BATTERY_SAVER
abre as configurações do whatsapp => tela abre as configurações do whatsapp
liga os dados móveis => tela liga os dados móveis

# Mensagens: nunca sai sem ele, e o texto fica inteiro
manda oi pra ana no zap => tela manda oi pra ana no zap
manda um áudio pro joão => tela manda um áudio pro joão
responde a ana que eu já tô indo => tela responde a ana que eu já tô indo
manda bom dia no grupo da família mas não envia => tela manda bom dia no grupo da família mas não envia
liga pra minha mãe => tela liga pra minha mãe
faz uma chamada de vídeo com o pedro => tela faz uma chamada de vídeo com o pedro
manda oi pra ana e pro pedro no whatsapp => tela manda oi pra ana no whatsapp | tela manda oi pro pedro no whatsapp
fala pra ana que eu vou me atrasar => tela fala pra ana que eu vou me atrasar
avisa o joão que a aula foi cancelada => tela avisa o joão que a aula foi cancelada
abre o zap e manda "tô chegando, abre a porta e deixa a luz acesa" pra mãe => abre WhatsApp | tela manda "tô chegando, abre a porta e deixa a luz acesa" pra mãe
abre a conversa do joão => tela abre a conversa do joão
abre o whatsapp entra na conversa da ana e manda oi => abre WhatsApp | conversa Ana | tela manda oi
manda no grupo que eu não vou e que depois explico => tela manda no grupo que eu não vou e que depois explico
escreve oi no zap pra ana sem mandar => tela escreve oi no zap pra ana sem mandar
manda pra mãe: compra pão, leva o cachorro e fecha a porta => tela manda pra mãe: compra pão, leva o cachorro e fecha a porta
manda feliz natal pra ana, pedro e joão no whatsapp => tela manda feliz natal para ana no whatsapp | tela manda feliz natal para pedro no whatsapp | tela manda feliz natal para joão no whatsapp
abre o whatsapp e escreve oi pra ana mas não envia => abre WhatsApp | tela escreve oi pra ana, mas não envia
volta pro whatsapp e manda ok => abre WhatsApp | tela manda ok

# Pesquisar
pesquisa pizza => busca google: pizza
pesquisa no youtube como desenhar anime => busca youtube: como desenhar anime
procura lofi no youtube => busca youtube: lofi
abre o youtube e pesquisa gta 6 => abre YouTube | busca youtube: gta 6
procura restaurante japonês no mapa => busca maps: restaurante japonês
joga no google previsão do tempo => busca google: previsão do tempo
pesquiza a letra de evidências => busca google: a letra de evidências
abre a play store procura duolingo e instala => abre Play Store | busca play: duolingo | tela instala
procura tênis na shopee => busca shopee: tênis
pesquisa quanto custa um iphone e me fala => busca google: quanto custa um iphone | tela lê a página e me fala: quanto custa um iphone
coloca um vídeo de gato no youtube => busca youtube: gato | tela clica no primeiro vídeo dos resultados

# Várias coisas
abre o insta o whats e o tiktok => abre Instagram | abre WhatsApp | abre TikTok
abre o insta e curte a primeira foto => abre Instagram | tela curte a primeira foto
abre a câmera e tira uma foto => abre Câmera | tela tira uma foto
tira um print e manda pra ana => faz print | tela manda pra ana
abre o relógio e coloca um alarme às 7 => abre Relógio | tela coloca um alarme às 7
abre o spotify e toca anitta => abre Spotify | site open.spotify.com/search/anitta | toca anitta
abre o whatsapp no contato do meu pai e depois abre o spotify e coloca lonely day => abre WhatsApp | conversa Pai | abre Spotify | site open.spotify.com/search/lonely%20day | toca lonely day
abre a conversa da ana no whatsapp e depois coloca a música aerials no spotify => abre WhatsApp | conversa Ana | site open.spotify.com/search/aerials | toca aerials
vai no zap, abre o contato do meu pai, depois abre o spotify, pesquisa lonely day e dá play => abre WhatsApp | conversa Pai | abre Spotify | site open.spotify.com/search/lonely%20day | toca lonely day
liga a lanterna por 10 segundos => faz lanterna | espera 10 | faz sem_lanterna
liga a lanterna e desliga depois de 5 segundos => faz lanterna | espera 5 | faz sem_lanterna
abaixa o brilho e bloqueia a tela => ajuste DISPLAY | tela abaixa o brilho | faz bloquear
abre o tiktok, passa 2 vídeos e volta => abre TikTok | rola baixo | rola baixo | faz voltar
abre a calculadora e faz 12 vezes 8 => abre Calculadora | conta 96
abre a calculadora e descobre a raiz de 259 => abre Calculadora | conta 16,0934769394
Abre a calculadora e descubra quanto é a raiz quadrada de 19 por lá => abre Calculadora | conta 4,35889894354
abre a calculadora e faz a raiz de 81 nela => abre Calculadora | conta 9
me ajuda a entrar no site chess.com => site chess.com
abre o site do termo => site term.ooo
abre o insta mas não curte nada => abre Instagram
abre o whatsapp e a calculadora no pc => abre WhatsApp | abre Calculadora
abre o insta, vê os stories, abre o tiktok, passa 2 vídeos, abre o whatsapp, vê se a ana respondeu e volta pra tela inicial => abre Instagram | tela vê os stories | abre TikTok | rola baixo | rola baixo | abre WhatsApp | tela vê se a ana respondeu | faz inicio
liga o wifi, abre a play store, procura free fire, instala, espera 30 segundos, abre o free fire e coloca o volume no máximo => ajuste WIFI | tela liga o wifi | abre Play Store | busca play: free fire | tela instala | espera 30 | abre Free Fire | faz volume_100
abre a câmera, tira uma foto, abre a galeria, abre a última foto, compartilha no whatsapp com a mãe e volta => abre Câmera | tela tira uma foto | abre Galeria | tela abre a última foto | tela compartilha no whatsapp com a mãe | faz voltar

# Mudou de ideia no meio
abre o insta, não, o tiktok => abre TikTok ~ nunca abre Instagram
abre o zap quer dizer o telegram => abre Telegram ~ nunca abre WhatsApp
liga a lanterna, quer dizer, desliga => faz sem_lanterna ~ nunca faz lanterna
abre o waze não pera o uber => abre Uber

# Contas, conversa e o que é da Ely ou do PC
quanto é 20% de 350 => conta 70
oito vezes nove => conta 72
oi => pensa
tudo bem com você => pensa
que horas são => pensa
não abre nada => pensa ~ nunca abre
me lembra de comprar pão amanhã => ely me lembra de comprar pão amanhã
coloca um alarme às 7 => ely coloca um alarme às 7
toca uma música => ely toca uma música
abre a calculadora no pc => ely abre a calculadora no pc ~ nunca abre Calculadora
fecha o discord no computador => ely fecha o discord no computador ~ nunca faz

# Só olhando a tela
o que tem na tela => tela o que tem na tela
resume essa conversa => tela resume essa conversa
traduz essa página => tela traduz essa página
lê essa mensagem pra mim => tela lê essa mensagem
me leva pra casa no waze => tela me leva pra casa no waze
chama um uber pra escola => tela chama um uber pra escola
pede um lanche no ifood => tela pede um lanche no ifood
grava a tela => tela grava a tela
tira uma selfie => tela tira uma selfie
deleta as fotos repetidas => tela deleta as fotos repetidas
baixa o duolingo => tela baixa o duolingo
posta essa foto nos stories => tela posta essa foto nos stories

# Um pedido depois do outro
abre o insta >> agora o tiktok => abre Instagram >> abre TikTok
liga a lanterna >> desliga => faz lanterna >> faz sem_lanterna
pesquisa lofi no youtube >> abre o terceiro => busca youtube: lofi >> tela clica no terceiro vídeo dos resultados
abre o zap >> fecha ele => abre WhatsApp >> faz inicio
`;

type Janela = { h: number; titulo: string; processo: string; frente?: boolean };
const v = vi.hoisted(() => ({
  fez: [] as string[], shizuku: false, criadas: [] as string[], passos: 0, /** Contagem de passos quando a janela veio para a frente: na mesma ação, foi só para a tecla. */ trouxe: -1, janelas: [] as Janela[], url: "", agora: 1_800_000_000_000, h: 10,
  programas: ["Google Chrome", "Microsoft Edge", "Discord", "Spotify", "Steam", "Epic Games Launcher", "Fortnite", "VALORANT", "Roblox Player", "Minecraft Launcher", "WhatsApp", "Telegram Desktop", "Calculadora", "Bloco de notas", "Paint", "Configurações", "Explorador de Arquivos", "Gerenciador de Tarefas", "Painel de Controle", "Microsoft Store", "Word", "Excel", "PowerPoint", "Visual Studio Code", "OBS Studio", "VLC media player", "CapCut", "Câmera", "Fotos", "Relógio", "Ferramenta de Captura"],
}));
const BUSCAS: [RegExp, string][] = [[/google\.com\/search\?tbm=isch/, "imagens"], [/google\.com\/maps/, "maps"], [/play\.google/, "play"], [/google\.com\/search/, "google"], [/youtube\.com\/results/, "youtube"], [/github\.com\/search/, "github"], [/mercadolivre/, "mercadolivre"], [/amazon/, "amazon"], [/shopee/, "shopee"], [/kabum/, "kabum"], [/reddit/, "reddit"], [/steampowered/, "steam"]];
const pasta = (caminho: string): string => caminho.split(/[\\/]/).pop()!;
function abriuUrl(u: string): void {
  const termo = /(?:[?&](?:q|k|search|search_query|keyword|term)=|\/maps\/search\/|lista\.mercadolivre\.com\.br\/|kabum\.com\.br\/busca\/)([^&]*)$/.exec(u)?.[1], onde = BUSCAS.find(([r]) => r.test(u))?.[1];
  if (u.startsWith("ms-settings:")) v.fez.push(`ajuste ${u.slice(12)}`);
  else if (termo && onde) v.fez.push(`busca ${onde}: ${decodeURIComponent(termo)}`);
  else v.fez.push(`site ${u.replace(/^https:\/\/(?:www\.)?/, "").replace(/\/$/, "")}`);
}
function naFrente(h: number): void { const j = v.janelas.find((x) => x.h === h); if (j) v.janelas = [{ ...j, frente: true }, ...v.janelas.filter((x) => x.h !== h).map((x) => ({ ...x, frente: false }))]; }
function novaJanela(titulo: string, processo: string): void { const h = ++v.h; v.janelas.push({ h, titulo, processo }); naFrente(h); }
const nomeDa = (h?: number): string => v.janelas.find((x) => x.h === h)?.titulo.split(" - ").pop() ?? "";

vi.mock("electron", () => ({
  app: { getPath: (q: string) => `C:/pc/${q}`, getAppPath: () => "", isPackaged: false, on: () => {} }, globalShortcut: { register: () => true, unregister: () => {} }, nativeTheme: {}, safeStorage: {}, ipcMain: { on: () => {} }, BrowserWindow: class {},
  screen: { getAllDisplays: () => [{}, {}] },
  shell: {
    openExternal: async (u: string) => { abriuUrl(u); v.url = u; if (u.startsWith("http")) { const c = v.janelas.find((x) => x.processo === "chrome"); if (c) naFrente(c.h); } },
    openPath: async (p: string) => { const n = pasta(p); v.fez.push(`pasta ${n}`); novaJanela({ documents: "Documentos", pictures: "Imagens", downloads: "Downloads" }[n] ?? n, "explorer"); return ""; },
  },
}));
vi.mock("../src/actions/appsInstalados", async (o) => ({ ...(await o<object>()), appsInstalados: async () => v.programas.map((nome) => ({ nome, appId: nome, exe: nome === "Google Chrome" ? "chrome" : undefined })),
  abrirInstalado: async (id: string) => { v.fez.push(`abre ${id}`); novaJanela(id, id === "Google Chrome" ? "chrome" : id.toLowerCase()); } }));
vi.mock("../src/services/pesquisa", () => ({ acharNaWeb: async () => [{ url: "https://g1.globo.com/" }] }));
vi.mock("../src/services/acharApp", async (o) => ({ ...(await o<object>()), pacotesNaLoja: async () => [] }));
vi.mock("../src/services/lume/fazerArquivo", () => ({ acharPasta: (n: string) => (v.criadas.includes(n.toLowerCase()) ? `C:/pc/${n}` : null), fazerArquivo: async (q: PedidoDeArquivo) => {
  if (q.op === "criar") v.criadas.push(q.nome.toLowerCase());
  v.fez.push(q.op === "criar" ? `cria ${q.tipo} ${q.nome} em ${q.onde}` : q.op === "extrair" ? `extrai ${q.de}${q.onde ? ` de ${q.onde}` : ""}` : `${q.op === "mover" ? "move" : "renomeia"} ${q.de} para ${q.para}`); return { passos: [], fim: "Feito." };
} }));
vi.mock("../src/services/gpuGuard", () => ({ quemOcupaGpu: async () => "" }));
vi.mock("../src/main/config", () => ({ getConfig: () => ({ lumeBloqueados: [], lumeCor: "#fff", lumeVelocidade: 50, lumeFalaNoJogo: false }), lerCofre: () => null, gravarCofre: () => {} }));
vi.mock("../src/main/fala", () => ({ estaFalando: () => false, falar: async () => {}, interromperTudo: () => {} }));
vi.mock("../src/main/lumeCamada", () => ({ abrirCamada: () => {}, areaDaCamada: () => null, enviarAoLume: () => {}, protegerCamada: () => {} }));
vi.mock("../src/main/lumeJanela", () => ({ abrirJanelaDoLume: () => {}, devolverJanela: () => {}, recolherJanela: () => {} }));
vi.mock("../src/services/lume/cerebro", () => ({ aquecerCerebro() {}, pensar: null, localizar: null, ver: null, acharValor: async () => "", triar: async (o: { pedido: string }) => { v.fez.push("pensa"); return { tipo: "conversa", pedido: o.pedido, resposta: "Oi." }; } }));
vi.mock("../src/services/lume/jogos/jogar", () => ({ jogar: async (q: { jogo: string; ensinar: boolean }) => { v.fez.push(`joga ${q.jogo}${q.ensinar ? " ensinando" : ""}`); return { fim: "feito", texto: "Joguei." }; } }));
vi.mock("../src/services/lume/maos", () => ({ MaosDoWindows: class {
  ligar(): void {} fechar(): void {}
  async pedir(c: string, q: { h?: number; acao?: string; combo?: string; x?: number } = {}): Promise<unknown> {
    if (c === "janelas") return { janelas: v.janelas };
    if (c === "trazer") { naFrente(q.h!); v.trouxe = v.passos; v.fez.push(`+${nomeDa(q.h)}`); }
    if (c === "gesto") { v.fez.push(`${{ fechar: "fecha", minimizar: "minimiza", maximizar: "maximiza", restaurar: "restaura" }[q.acao!]} ${nomeDa(q.h)}`); if (q.acao === "fechar") { v.janelas = v.janelas.filter((x) => x.h !== q.h); if (v.janelas[0]) naFrente(v.janelas[0].h); } }
    if (c === "tecla") { if (v.fez.at(-1)?.startsWith("+") && v.trouxe === v.passos) v.fez.pop(); v.fez.push(q.combo === "win+shift+direita" ? `outra tela ${nomeDa(v.janelas[0]?.h)}` : `tecla ${q.combo}`); }
    if (c === "area_util") return { x: 0, y: 0, largura: 1000, altura: 500 };
    if (c === "por") v.fez.push(`poe ${nomeDa(q.h)} ${q.x ? "direita" : "esquerda"}`);
    if (c === "endereco") return { url: v.url };
    if (c === "area") return { elementos: [{ nome: "Lixeira", tipo: "ListItem", x: 1, y: 1, l: 0, t: 0, w: 2, h: 2 }] };
    const f = v.janelas[0]; return { titulo: f?.titulo ?? "", processo: f?.processo ?? "", elementos: [] };
  }
} }));
vi.mock("../src/services/lume/tarefa", () => ({ rodar: async (d: { pedido: string; maos: { pedir(c: string): Promise<{ titulo: string; processo: string }> }; celular?: boolean; atalho(j: unknown, pedido: string): Promise<{ fim: string; passos: { alvo?: string }[] } | null>; avisar(e: string, x: unknown): void }) => {
  const j = d.celular ? { titulo: "", processo: "" } : await d.maos.pedir("janela"), a = await d.atalho({ titulo: j.titulo, processo: j.processo, elementos: [] }, d.pedido);
  if (!a) { v.fez.push(`tela ${d.pedido.replace(/\. É um jogo: .*$/, "")}`); return { fim: "feito", texto: "Feito." }; }
  const icone = a.passos.find((p) => p.alvo)?.alvo; if (icone) v.fez.push(`icone ${icone}`);
  d.avisar("passo", { texto: a.fim }); return { fim: "feito", texto: a.fim };
} }));

import { Celular } from "./celularDeMentira";
import { acharNome } from "../src/services/acharApp";
import { atenderNoLume, aoMudarLume, ehEnsinada, estadoDoLume, podeRetomar, recadoAoLume, responderAoLume, visitaDoCelular } from "../src/main/lume";
import { definirLume, ehDaEly, type PonteDoLume } from "../src/services/lume/ponte";
import { pedeNoPc } from "../src/services/lume/maosDoCelular";
import type { PedidoDeArquivo } from "../src/services/lume/arquivos";
import type { Entrega, Resposta } from "../src/services/lume/maosDoCelular";

const APPS = ["WhatsApp", "Instagram", "TikTok", "YouTube", "Spotify", "Chrome", "Câmera", "Galeria", "Calculadora", "Discord", "Free Fire", "Roblox", "Netflix", "Google Maps", "Gmail", "Google Classroom", "Play Store", "Configurações", "Relógio", "Telegram", "iFood", "Waze", "Uber", "Shopee", "Duolingo", "CapCut", "Agenda", "Contatos", "Telefone", "Mensagens"];
const APELIDOS: Record<string, string> = { zap: "WhatsApp", zapzap: "WhatsApp", whats: "WhatsApp", insta: "Instagram", yt: "YouTube", face: "Facebook", ajustes: "Configurações", loja: "Play Store" };
/** O mesmo jeito de achar do APK: apelido, nome igual, nome dentro do que foi dito, uma letra trocada. */
const noAparelho = (dito: string): string | undefined => APELIDOS[dito.toLowerCase()] ?? acharNome(dito, APPS) ?? APPS.find((a) => ` ${dito.toLowerCase()} `.includes(` ${a.toLowerCase()} `));

/** As telas do WhatsApp e do Spotify, para o que ele faz lá sem IA. */
let fone = new Celular(["Pai", "Ana", "Ana Trabalho"]);
const ely = async (p: string): Promise<string> => { v.fez.push(`ely ${p}`); return "Feito."; };
const aoPerguntar = (): void => { v.fez.push("pergunta"); setTimeout(() => { const e = estadoDoLume(); if (e.pergunta) recadoAoLume(e.opcoes?.[0] ?? "faz do jeito que achar melhor"); else responderAoLume(true); }, 0); };
let vistos = 0;
aoMudarLume((e) => {
  if (e.passos.length < vistos) vistos = 0;
  for (; vistos < e.passos.length; vistos++) { v.passos++; const t = e.passos[vistos].texto, espera = /^Esperei (\d+)/.exec(t), conta = / = (-?[\d.,]*\d)\.$/.exec(t); if (espera) v.fez.push(`espera ${espera[1]}`); if (conta) v.fez.push(`conta ${conta[1]}`); }
});

async function noPc(pedido: string): Promise<void> { await atenderNoLume(pedido, { ely, aoPerguntar }); }
async function noCelular(pedido: string): Promise<void> {
  const c = await visitaDoCelular({ comecar: pedido, decidir: true }, ely);
  if ("lume" in c) { v.fez.push(ehDaEly(pedido) || pedeNoPc(pedido) ? `ely ${pedido}` : "pensa"); return; }
  if (!("id" in c)) throw new Error(JSON.stringify(c));
  let respostas: Resposta[] = []; fone = new Celular(["Pai", "Ana", "Ana Trabalho"]);
  for (let i = 0; i < 400; i++) {
    const e = await visitaDoCelular({ id: c.id, respostas }) as Entrega;
    respostas = e.cmds.map(({ n, cmd, dados }) => {
      const url = String(dados.url ?? ""), nome = String(dados.nome ?? ""), acao = String(dados.acao ?? "");
      if (cmd === "abrir" && url) { abriuUrl(url); return { n, ok: url.includes("spotify") ? fone.agora(cmd, dados) : { aberto: "Chrome" } }; }
      if (cmd === "abrir") { const a = noAparelho(nome); if (a) { v.fez.push(`abre ${a}`); fone.agora(cmd, { nome: a }); } return { n, ok: a ? { aberto: a } : { instalados: APPS } }; }
      // Sem o Shizuku, o Android não deixa virar a chave: o Lume abre a tela dela.
      if (cmd === "sistema" && acao.startsWith("chave_") && !v.shizuku) return { n, ok: { feito: false } };
      if (cmd === "sistema") { v.fez.push(acao.startsWith("ajustes_") ? `ajuste ${acao.slice(8)}` : `faz ${acao}`); return { n, ok: { feito: true } }; }
      if (["janela", "escrever", "tecla", "clicar"].includes(cmd)) {
        const antes = [fone.tela, fone.tocando], ok = fone.agora(cmd, dados);
        if (cmd === "clicar" && fone.tela !== antes[0] && !["lista", "busca"].includes(fone.tela)) v.fez.push(`conversa ${fone.tela}`);
        if (fone.tocando !== antes[1]) v.fez.push(`toca ${fone.tocando}`);
        return { n, ok };
      }
      if (cmd === "rolar") v.fez.push(`rola ${Number(dados.passos) > 0 ? "cima" : "baixo"}`);
      return { n, ok: {} };
    });
    if (e.fim) return;
  }
  throw new Error("não terminou");
}

interface Linha { grupo: string; pedidos: string[]; certo: string; nunca: string }
const ler = (t: string): Linha[] => { let grupo = ""; return t.split(/\r?\n/).flatMap((l) => { if (l.startsWith("# ")) grupo = l.slice(2); const m = /^([^#].*?) => (.*?)(?: ~ nunca (.+))?$/.exec(l); return m ? [{ grupo, pedidos: m[1].split(" >> "), certo: m[2], nunca: m[3] ?? "" }] : []; }); };
async function oQueFaz(l: Linha, fazer: (p: string) => Promise<void>): Promise<string> {
  const vezes: string[] = [];
  for (const p of l.pedidos) { v.fez = []; await fazer(p); vezes.push(v.fez.map((x) => x.replace(/^\+/, "abre ")).join(" | ") || "nada"); }
  return vezes.join(" >> ");
}

beforeEach(() => {
  // Relógio de mentira: ninguém espera de verdade, e cada pedido começa com o anterior já esquecido.
  const real = globalThis.setTimeout; vi.spyOn(Date, "now").mockImplementation(() => v.agora);
  vi.stubGlobal("setTimeout", (f: () => void, ms = 0) => real(() => { v.agora += ms; f(); }, 0));
  v.agora += 3_600_000; v.url = ""; v.criadas = [];
  v.janelas = [{ h: 1, titulo: "YouTube - Google Chrome", processo: "chrome", frente: true }, { h: 2, titulo: "geral - Discord", processo: "Discord" }, { h: 3, titulo: "Spotify", processo: "Spotify" }];
  definirLume({ ensinada: ehEnsinada, retoma: podeRetomar } as unknown as PonteDoLume);
  return () => { vi.unstubAllGlobals(); vi.restoreAllMocks(); };
});

it("no celular com o Shizuku, a chave vira na hora, sem abrir a tela", async () => {
  v.shizuku = true;
  try {
    for (const [pedido, certo] of [["liga o wifi", "faz chave_wifi_1"], ["desliga o wifi e liga de novo", "faz chave_wifi_0 | faz chave_wifi_1"], ["brilho em 40%", "faz chave_brilho_40"]]) expect(await oQueFaz({ grupo: "", pedidos: [pedido], certo, nunca: "" }, noCelular), pedido).toBe(certo);
  } finally { v.shizuku = false; }
});

for (const [onde, tabela, fazer, minimo] of [["no PC", PC, noPc, 250], ["no celular", CEL, noCelular, 150]] as const) {
  const linhas = ler(tabela);
  it(`${onde}: a tabela tem pelo menos ${minimo} pedidos, sem repetir`, () => { expect(linhas.length).toBeGreaterThanOrEqual(minimo); expect(new Set(linhas.map((l) => l.pedidos.join(" >> "))).size).toBe(linhas.length); });
  for (const grupo of new Set(linhas.map((l) => l.grupo))) describe(`${onde}: ${grupo}`, () => {
    it.each(linhas.filter((l) => l.grupo === grupo).map((l) => [l.pedidos.join(" >> "), l] as const))("%s", async (_t, l) => {
      const fez = await oQueFaz(l, fazer);
      if (l.nunca) expect(fez.split(/ \| | >> /).filter((x) => x.startsWith(l.nunca))).toEqual([]);
      expect(fez).toBe(l.certo);
    });
  });
}
