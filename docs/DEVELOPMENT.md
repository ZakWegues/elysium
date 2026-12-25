# Desenvolvimento

## Pré-requisitos

- Windows 10 ou 11 de 64 bits.
- Node.js 24 e npm.
- Git.

## Instalação e execução

~~~powershell
git clone https://github.com/ZakWegues/elysium.git
cd elysium
npm ci
npm run dev
~~~

<code>npm run dev</code> compila o projeto e abre o Electron em modo de desenvolvimento. O uso normal não exige um arquivo de ambiente: as chaves de serviços de IA são informadas nas configurações do aplicativo. Nunca commit chaves, tokens nem dados locais.

## Comandos úteis

- <code>npm run check</code>: verificação TypeScript e suite Vitest.
- <code>npm run test</code>: executa os testes Vitest.
- <code>npm run build</code>: compila TypeScript e processa recursos do aplicativo.
- <code>npm run dist</code>: cria o instalador Windows em <code>release/</code>.

O script <code>npm run release</code> publica uma release no GitHub e é destinado ao mantenedor. Não o use para validar um pull request.

## Alterações no contrato RPC

Se alterar métodos em <code>src/services/rpc.ts</code>, rode o comando documentado no README para atualizar <code>contracts/rpc-methods.json</code> e sincronize a cópia no ELYSIUM-M. Rode os testes dos dois lados antes de abrir o pull request.

Para detalhes de testes e CI, consulte [TESTING.md](TESTING.md). Para regras de contribuição, consulte [CONTRIBUTING.md](../CONTRIBUTING.md).
