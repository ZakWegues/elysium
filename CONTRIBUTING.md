# Contribuir com o ELYSIUM

Obrigado por considerar uma contribuição. O ELYSIUM é um projeto pessoal mantido por uma pessoa; abrir um pull request não garante que a mudança será aceita ou lançada.

## Preparar o ambiente

- Windows 10 ou 11 de 64 bits.
- Node.js 24 e npm.
- Git.

Clone o repositório e instale as dependências:

~~~powershell
git clone https://github.com/ZakWegues/elysium.git
cd elysium
npm ci
~~~

Para executar localmente, use <code>npm run dev</code>. Para validar tipos e testes, use <code>npm run check</code>. Os comandos e os limites de cada validação estão em [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md) e [docs/TESTING.md](docs/TESTING.md).

## Reportar problemas e propor mudanças

Use os formulários do GitHub para [relatar um problema ou propor uma ideia](https://github.com/ZakWegues/elysium/issues/new/choose). Antes de enviar logs ou capturas, remova chaves, dados pessoais, tokens e QR codes de pareamento. Vulnerabilidades devem ser reportadas de forma privada conforme [SECURITY.md](SECURITY.md).

## Enviar um pull request

1. Crie uma branch curta a partir de <code>main</code>, por exemplo <code>docs/...</code>, <code>fix/...</code> ou <code>feat/...</code>.
2. Mantenha a mudança focada e explique o problema que ela resolve.
3. Rode <code>npm run check</code> e inclua o resultado no pull request. Se a mudança afetar o instalador, também rode <code>npm run dist</code> quando possível.
4. Atualize a documentação quando o comportamento, a instalação ou os comandos mudarem.
5. Preencha o template de pull request, descreva compatibilidade, privacidade e segurança, e aguarde a revisão.

Mudanças no protocolo entre o desktop e o celular precisam atualizar o contrato em <code>contracts/rpc-methods.json</code> e a cópia em [ELYSIUM-M](https://github.com/ZakWegues/elysium-m). Siga o [passo a passo de sincronização](CONTRATO_RPC.md) e mantenha os dois lados compatíveis.

## Escopo

Não envie credenciais, dados de usuários, builds, instaladores ou arquivos de ambiente. Mudanças grandes de arquitetura e alterações no processo de publicação precisam ser discutidas antes de serem implementadas.
