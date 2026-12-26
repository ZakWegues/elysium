# Segurança

Português · [English](SECURITY.en.md)

## Como relatar uma falha

Não abra issue pública para falha de segurança. Use o **relatório privado de vulnerabilidade**
do GitHub (aba *Security* → *Report a vulnerability*) neste repositório. Inclua a versão, o
passo a passo para reproduzir e o impacto. A resposta sai em até 7 dias.

Só a versão mais nova recebe correções.

## O que o ELYSIUM faz para se proteger

- O servidor local (porta 4200) só atende **rede privada** (casa, Tailscale, cabo) e recusa
  cabeçalho `Host` que não seja um IP ou o nome do PC — contra DNS rebinding.
- Cada celular pareado tem o próprio token e assina os pedidos; tentativas erradas bloqueiam o
  endereço por 10 minutos. Métodos destrutivos exigem confirmação explícita.
- Ações de alto impacto pedidas depois de a assistente ler conteúdo de fora (página, convite,
  área de transferência) viram pergunta — a decisão fica com a pessoa, fora do modelo.
- Janelas com `contextIsolation`, `sandbox`, sem `nodeIntegration`; todo IPC confere se veio
  das telas do próprio app; navegação só para as telas do app; fusíveis do Electron desligam
  `RunAsNode`, `NODE_OPTIONS` e `--inspect` no executável.
- Atualizações só do repositório oficial, com a assinatura Authenticode e a versão do instalador
  conferidas antes de instalar.
- `scripts/seguranca/ataque.mjs` testa o servidor local contra ataques conhecidos.

## Limites conhecidos

- O ELYSIUM mexe no computador com as permissões de quem o abriu. Ele não é uma caixa isolada.
- Modelos de IA erram e podem ser enganados pelo que leem. As confirmações diminuem o risco, mas não acabam com ele.
- Quem usa a sua conta do Windows desbloqueada usa também o app e os dados dele.
- O Hermes, opcional, roda comandos próprios. O ELYSIUM pergunta antes dos que reconhece como perigosos, pelo texto deles.
- O instalador é assinado com o certificado do próprio projeto, por isso o Windows avisa na primeira instalação.
