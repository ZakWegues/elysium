# Arquitetura

Este documento descreve os limites que aparecem no código e nos comandos atuais do ELYSIUM. Ele não é uma garantia de que cada recurso está disponível em todas as configurações.

## Visão geral

O ELYSIUM é um aplicativo TypeScript para Windows empacotado com Electron. O processo principal integra o sistema operacional e os serviços; as telas ficam nos renderizadores do Electron. O [ELYSIUM-M](https://github.com/ZakWegues/elysium-m) é o aplicativo Android complementar.

## Desktop

- <code>src/main</code> contém o ciclo de vida do Electron, janelas, bandeja, rede, notificações, IPC e a ponte RPC com o celular.
- <code>src/services</code> concentra serviços de domínio, persistência e integrações usadas pela assistente.
- <code>src/actions</code> contém ações que podem operar programas, janelas, áudio, arquivos e outros recursos do PC.
- <code>src/renderer</code> contém as telas web exibidas pelo Electron e seus arquivos de preload.
- <code>src/compartilhado</code> reúne tipos e lógica utilizada por mais de uma parte do desktop.
- <code>ui-render</code>, <code>conteudo</code>, <code>scripts</code> e <code>config.json</code> fornecem recursos e etapas auxiliares consumidas pelo build.

O processo principal e os renderizadores têm limites de segurança descritos em [SECURITY.md](../SECURITY.md). Mudanças em IPC devem manter a validação da origem e o menor acesso necessário.

## Comunicação com ELYSIUM-M

Os projetos comunicam-se por RPC. O catálogo de métodos e a indicação de operações destrutivas estão em <code>contracts/rpc-methods.json</code> nos dois repositórios. No desktop, <code>src/services/rpc.ts</code> é a fonte usada pelo teste <code>tests/contrato.test.ts</code> para verificar o arquivo gerado. A cópia no ELYSIUM-M deve ser atualizada junto quando o contrato mudar.

O celular pareia com o PC pelo QR mostrado no desktop. A rede local é o caminho direto; uma ponte remota opcional tem seus detalhes e limites em [PRIVACY.md](../PRIVACY.md) e [SECURITY.md](../SECURITY.md).

## Build e testes

O projeto usa TypeScript, Electron, electron-builder e Vitest. O build chama o compilador TypeScript e scripts de cópia/compilação de recursos. O workflow <code>.github/workflows/check.yml</code> executa <code>npm ci</code> e <code>npm run check</code> em Windows para pushes e pull requests. Veja [TESTING.md](TESTING.md).
