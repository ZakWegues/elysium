# Arquitetura

Este documento descreve os limites que aparecem no código e nos comandos atuais do ELYSIUM. Ele não é uma garantia de que cada recurso está disponível em todas as configurações.

## Visão geral

O ELYSIUM é um aplicativo TypeScript para Windows empacotado com Electron. O processo principal integra o sistema operacional e os serviços; as telas ficam nos renderizadores do Electron. O [ELYSIUM-M](https://github.com/ZakWegues/elysium-m) é o aplicativo Android complementar.

## Desktop

- `src/main` contém o ciclo de vida do Electron, janelas, bandeja, rede, notificações, IPC e a ponte RPC com o celular.
- `src/services` concentra serviços de domínio, persistência e integrações usadas pela assistente.
- `src/actions` contém ações que podem operar programas, janelas, áudio, arquivos e outros recursos do PC.
- `src/renderer` contém as telas web exibidas pelo Electron e seus arquivos de preload.
- `src/compartilhado` reúne tipos e lógica utilizada por mais de uma parte do desktop.
- `ui-render`, `conteudo`, `scripts` e `config.json` fornecem recursos e etapas auxiliares consumidas pelo build.

O processo principal e os renderizadores têm limites de segurança descritos em [SECURITY.md](../SECURITY.md). Mudanças em IPC devem manter a validação da origem e o menor acesso necessário.

## Comunicação com ELYSIUM-M

Os projetos comunicam-se por RPC. O catálogo de métodos e a indicação de operações destrutivas estão em `contracts/rpc-methods.json` nos dois repositórios. No desktop, `src/services/rpc.ts` é a fonte usada pelo teste `tests/contrato.test.ts` para verificar o arquivo gerado. A cópia no ELYSIUM-M deve ser atualizada junto quando o contrato mudar.

O celular pareia com o PC pelo QR mostrado no desktop. A rede local é o caminho direto; uma ponte remota opcional tem seus detalhes e limites em [PRIVACY.md](../PRIVACY.md) e [SECURITY.md](../SECURITY.md).

## Build e testes

O projeto usa TypeScript, Electron, electron-builder e Vitest. O build chama o compilador TypeScript e scripts de cópia/compilação de recursos. O workflow `.github/workflows/check.yml` confere, em Windows, os tipos, os testes e o `ui-render` em pushes para `main` e pull requests. Veja [TESTING.md](TESTING.md).
