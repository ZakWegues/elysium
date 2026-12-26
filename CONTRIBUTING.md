# Contribuir com o ELYSIUM

Português · [English](CONTRIBUTING.en.md)

Obrigado por considerar uma contribuição. O ELYSIUM é um projeto pessoal mantido por uma pessoa; abrir um pull request não garante que a mudança será aceita ou lançada.

## Preparar o ambiente

- Windows 10 ou 11 de 64 bits.
- Node.js 24 e npm.
- Git.

Clone o repositório e instale as dependências:

```powershell
git clone https://github.com/ZakWegues/elysium.git
cd elysium
npm ci
```

Para executar localmente, use `npm run dev`, que tem pasta de dados e porta próprias e não mexe no ELYSIUM instalado. Para validar tipos e testes, use `npm run check`. Os comandos e os limites de cada validação estão em [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md) e [docs/TESTING.md](docs/TESTING.md).

## Reportar problemas e propor mudanças

Use os formulários do GitHub para [relatar um problema ou propor uma ideia](https://github.com/ZakWegues/elysium/issues/new/choose). Antes de enviar logs ou capturas, remova chaves, dados pessoais, tokens e QR codes de pareamento. Vulnerabilidades devem ser reportadas de forma privada conforme [SECURITY.md](SECURITY.md).

## Por onde começar

As tarefas marcadas com [`good first issue`](https://github.com/ZakWegues/elysium/issues?q=is%3Aissue+is%3Aopen+label%3A%22good+first+issue%22) são pequenas e dizem os arquivos e como saber que ficou pronto. O rumo do projeto está em [docs/ROADMAP.md](docs/ROADMAP.md). Issues e pull requests podem ser em português ou inglês.

## Enviar um pull request

1. Crie uma branch curta a partir de `main`, por exemplo `docs/...`, `fix/...` ou `feat/...`.
2. Mantenha a mudança focada e explique o problema que ela resolve.
3. Se for conserto, inclua um teste que falha sem ele. Rode `npm run check` e inclua o resultado no pull request. Se a mudança afetar o instalador, também rode `npm run dist` quando possível.
4. Atualize a documentação quando o comportamento, a instalação ou os comandos mudarem.
5. Preencha o template de pull request, descreva compatibilidade, privacidade e segurança, e aguarde a revisão.

Mudanças no protocolo entre o desktop e o celular precisam atualizar o contrato em `contracts/rpc-methods.json` e a cópia em [ELYSIUM-M](https://github.com/ZakWegues/elysium-m). Siga o [passo a passo de sincronização](CONTRATO_RPC.md) e mantenha os dois lados compatíveis.

## Escopo

Não envie credenciais, dados de usuários, builds, instaladores ou arquivos de ambiente. Mudanças grandes de arquitetura e alterações no processo de publicação precisam ser discutidas antes de serem implementadas.
