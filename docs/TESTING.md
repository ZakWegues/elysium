# Testes e validação

## Validação local

```powershell
npm ci
npm run check
```

`npm run check` executa `tsc --noEmit -p .` e `vitest run`. Para rodar apenas os testes, use `npm test`. Para conferir o build de desenvolvimento, use `npm run build`.

Os testes cobrem regras e serviços do desktop, incluindo o catálogo RPC e a indicação de métodos destrutivos. Um teste de unidade não substitui a validação manual de áudio, microfone, janelas, instalador ou comunicação com um telefone.

## Integração contínua

O workflow [check.yml](../.github/workflows/check.yml) roda em pushes para `main`, pull requests e execução manual. São quatro partes ao mesmo tempo em `windows-latest`: tipos, testes, `lumeTemas` (o teste mais demorado) e `ui-render` (tipos, testes e build). O resultado `check` só passa com as quatro verdes. O token tem permissão de leitura do conteúdo do repositório.

## Antes de uma release

O mantenedor deve validar o instalador Windows e os fluxos afetados em uma máquina de teste. O script de publicação exige a validação do CI no commit atual. Não substitua arquivos de releases existentes durante uma contribuição.
