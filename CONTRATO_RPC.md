# Contrato RPC entre ELYSIUM e ELYSIUM-M

O arquivo `contracts/rpc-methods.json` registra os métodos RPC do ELYSIUM para Windows e quais operações são destrutivas. O desktop gera esse catálogo a partir de `src/services/rpc.ts`; o ELYSIUM-M mantém uma cópia para validar o lado Android.

## Atualizar o contrato

1. Altere e teste o método no ELYSIUM para Windows.
2. No PowerShell, gere o catálogo a partir do código:

```powershell
$env:ATUALIZAR_CONTRATO = "1"
npx vitest run tests/contrato.test.ts
Remove-Item Env:ATUALIZAR_CONTRATO
```

3. Copie o arquivo gerado em `contracts/rpc-methods.json` para o caminho homônimo no repositório ELYSIUM-M.
4. Rode `npm run check` nos dois projetos antes de abrir o pull request.

Não altere somente uma das cópias. O teste do desktop compara o catálogo com os métodos implementados e a suite do ELYSIUM-M valida a compatibilidade do cliente. O guia de organização está em [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).
