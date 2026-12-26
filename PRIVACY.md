# Privacidade

O ELYSIUM não tem servidor próprio, conta, anúncio nem coleta de uso. Quem o desenvolve não recebe os seus dados.

## O que fica no computador

Conversas, memórias, tarefas, planos, treinos, estudos e ajustes ficam na pasta de dados do aplicativo, na sua conta do Windows. As chaves dos serviços são cifradas com a proteção do próprio Windows (DPAPI), quando ela está disponível.

A cada abertura, o ELYSIUM guarda ali mesmo uma cópia desses arquivos (pasta `copias-boas`), para o caso de um deles estragar. O que você apaga some da cópia na próxima abertura. Um arquivo estragado fica guardado na pasta `estragados`.

## O que sai do computador

Só o necessário para o que você usa, direto para cada empresa e com a sua chave ou conta:

| Quando você | Vai para | O que vai |
|---|---|---|
| Conversa com a Ely | Groq, Google Gemini ou OpenRouter, conforme a chave | A mensagem, parte da conversa, memórias ligadas ao assunto e o resultado das ferramentas usadas |
| Fala por voz | Groq, ou Google Gemini no Ao vivo | O áudio da fala |
| Pede para olhar a tela ou uma imagem | O serviço de IA escolhido | A imagem |
| Ouve a resposta | Serviço de voz do Microsoft Edge ou do Google | O texto falado |
| Pede uma pesquisa | Buscadores, Tavily, Exa ou Firecrawl, e os sites lidos | O texto da busca |
| Abre uma tela com foto ou rota | Wikipédia, Wikimedia Commons e OSRM | O nome do lugar ou assunto, e os pontos da rota |
| Vê sugestões de música | Deezer | O nome do artista ou da música |
| Vê ofertas de jogos | Steam | Só o pedido da lista de ofertas |
| Vê o clima | Open-Meteo e Aviation Weather | A cidade ou a posição do lugar escolhido |
| Conecta Spotify, Google ou escola | A própria empresa ou instituição | O que a função precisa; você autoriza antes |
| Recebe aviso no celular | Expo e Firebase, do Google | O título e o texto do aviso |
| Recebe uma versão nova | GitHub | O pedido de download. Se você colou um token ou usa o `gh` com login, ele acompanha o pedido |
| Abre o app instalado pela primeira vez | GitHub do projeto sherpa-onnx | O pedido de download do modelo de transcrição local, de cerca de 490 MB, uma vez só |

Alguns serviços podem ser trocados por modelos que rodam no próprio computador (Ollama e transcrição local). Cada empresa guarda e usa os dados conforme a política dela; vale ler a do serviço que você escolher.

## Celular fora de casa

Em casa, o celular fala direto com o computador, com conexão cifrada. Fora de casa, os dados podem passar por uma ponte na Cloudflare que você mesmo instala. O conteúdo já chega cifrado de ponta a ponta, e a ponte não tem a chave.

## Apagar

- Conversas, memórias e itens podem ser apagados dentro do aplicativo.
- Para apagar tudo, desinstale o ELYSIUM e remova a pasta `elysium` em `%APPDATA%`.
- O que já foi enviado a um serviço externo precisa ser apagado na conta daquele serviço.

Dúvidas: abra uma [issue](https://github.com/ZakWegues/elysium/issues), sem incluir dados pessoais.
