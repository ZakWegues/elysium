# Desenvolvimento

[English quick start](../CONTRIBUTING.en.md)

## O que precisa

- Windows 10 ou 11 de 64 bits.
- [Node.js 24](https://nodejs.org), npm e Git.
- .NET Framework 4, que já vem no Windows. O build usa o compilador dele para montar `maos.exe`, o programa que clica e digita para o Lume.

## Rodar

```powershell
git clone https://github.com/ZakWegues/elysium.git
cd elysium
npm ci
npm run dev
```

`npm run dev` compila e abre o app com pasta de dados própria (`%APPDATA%\elysium-dev`) e na porta 4300. O ELYSIUM instalado pode continuar aberto: um não mexe nos dados do outro.

Nenhum arquivo de ambiente é necessário. Para conversar com a Ely, cole a chave de um provedor de IA em **Ajustes → Cérebro**. Sem chave, as telas, as tarefas e os comandos simples funcionam.

## Comandos

| Comando | O que faz |
|---|---|
| `npm run check` | tipos e testes; rode antes de todo pull request |
| `npm test` | só os testes |
| `npm run abrir` | compila e abre o app inteiro fora da tela, sem dados e com os arquivos de dados estragados; não mexe no ELYSIUM instalado |
| `npm run build` | compila para `dist/` |
| `npm run dist` | gera o instalador em `release/`, sem assinatura |

`npm run release` publica no GitHub e é só do mantenedor.

## Onde mexer

| Quero mudar | Vá para |
|---|---|
| Uma tela do dashboard | `src/renderer/dashboard` (HTML, CSS e JavaScript sem framework) |
| Um comando de voz simples | `src/services/fastRoute.ts` |
| Uma ferramenta da Ely | `src/services/ferramentas.ts` e, se for sensível, `politicaFerramentas.ts` |
| Uma ação no Windows | `src/actions` |
| O que o celular pode pedir | `src/services/rpc.ts` e o [contrato](../CONTRATO_RPC.md) |
| O Lume | `src/services/lume`; regras puras em `regras.ts` |
| As telas inteligentes | `ui-render` |

O desenho completo está em [ARCHITECTURE.md](ARCHITECTURE.md).

## `ui-render`

É um pacote separado, com dependências próprias:

```powershell
cd ui-render
npm ci
npm run typecheck
npm test
npm run build
```

O `dist` dele fica no Git. Mudou o código, rode o build e envie os dois juntos.

## Os dois repositórios lado a lado

Alguns arquivos nascem no [ELYSIUM-M](https://github.com/ZakWegues/elysium-m) e são copiados para cá. Eles ficam em pastas `gerado`: não edite ali. Com os dois repositórios na mesma pasta, `node scripts/copiar-do-celular.mjs` refaz as cópias, e os testes acusam cópia velha. Sem o outro repositório, esses testes são pulados.

## Hábitos do projeto

- Nomes, comentários e commits em português.
- Regra de negócio em função pura, com teste.
- Valor vindo de fora nunca entra no texto de um script do PowerShell: use `src/actions/ps.ts`.
- Dependência nova: rode `node scripts/gerar-licencas.mjs`.
- Serviço externo novo: inclua na tabela de [PRIVACY.md](../PRIVACY.md).
