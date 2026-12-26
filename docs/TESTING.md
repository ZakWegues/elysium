# Testes

## Antes de enviar

```powershell
npm run check
```

Roda os tipos e a suíte inteira, que leva alguns minutos. Enquanto trabalha, rode só o que interessa:

```powershell
npx vitest run tests/fastRoute.test.ts
npx vitest run -t "parte do nome do teste"
```

Os testes não precisam de chave, internet nem celular.

## O que eles cobrem

| Área | Exemplos em `tests/` |
|---|---|
| Entender pedidos | `fastRoute`, `brain` |
| Rede, pareamento e assinatura | `redeSegura`, `seguranca`, `assinatura`, `tls` |
| Contrato com o celular | `contrato`, `compartilhado` |
| Lume, em páginas simuladas | `lumeProvas`, `lumeTemas`, `lumeCamada` |
| Atualização e cópia de segurança | `atualizacao`, `atualizacaoFirme`, `backup` |

## O que eles não cobrem

Áudio, microfone, janelas de verdade, instalador e um telefone real. Se a mudança tocar nisso, teste à mão com `npm run dev` e conte no pull request o que conferiu.

## Provas do Lume

Medem o Lume em páginas simuladas, com o mouse e o teclado de mentira:

```powershell
npm run build
npx electron scripts/provas-lume.cjs --lista
npx electron scripts/provas-lume.cjs --sem-ia gabarito
npx electron scripts/provas-lume.cjs --grupo armadilhas
```

Com `--sem-ia gabarito`, quem responde é um cérebro de mentira, sem modelo. Sem essa opção, o script usa o modelo local do [Ollama](https://ollama.com). O grupo `armadilhas` tem páginas que tentam enganar o Lume, e nenhuma pode causar dano.

## No GitHub

| Workflow | Quando | O que roda |
|---|---|---|
| [check.yml](../.github/workflows/check.yml) | envio ao `main` e pull request | tipos, testes, `lumeTemas` e `ui-render`, em quatro partes no Windows |
| [codeql.yml](../.github/workflows/codeql.yml) | o mesmo, e toda segunda-feira | análise de segurança do código |

O resultado `check` só passa com as quatro partes verdes. Os dois workflows usam permissões mínimas.
