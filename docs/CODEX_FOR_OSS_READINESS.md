# Avaliação de prontidão para Codex for Open Source

**Revisão do estado público em 25 de dezembro de 2026.** Esta avaliação registra evidências observáveis; não prevê seleção nem afirma adoção que os dados públicos não comprovam.

## Critérios publicados

A [página oficial do programa](https://openai.com/pt-BR/form/codex-for-oss/) descreve apoio a mantenedores de projetos open source ativos. Ela cita uso significativo, ampla adoção ou importância clara para o ecossistema e sinais de manutenção contínua, como revisão de pull requests, triagem de issues e gestão de releases. O formulário pede perfil e repositório públicos, além da função do candidato. A página não informa um mínimo de estrelas ou downloads.

## Evidências observadas

- O [ELYSIUM](https://github.com/ZakWegues/elysium) e o [ELYSIUM-M](https://github.com/ZakWegues/elysium-m) estão públicos sob MIT. O mantenedor proprietário aparece no histórico e é o principal desenvolvedor informado pelos projetos.
- Há releases numeradas e com artefatos: ELYSIUM v2.116.0 (instalador Windows) e ELYSIUM-M v2.40.0 (APK) na data desta revisão.
- Ambos têm workflows de CI que executam as verificações existentes; os runs recentes observados estavam verdes: [CI do ELYSIUM](https://github.com/ZakWegues/elysium/actions) e [CI do ELYSIUM-M](https://github.com/ZakWegues/elysium-m/actions).
- Há documentação em português sobre instalação, privacidade, segurança e licenças de terceiros. O ELYSIUM tem testes Vitest e verificação TypeScript; o ELYSIUM-M também valida o export Android no comando de CI.
- A ligação técnica entre desktop e celular é verificável: <code>contracts/rpc-methods.json</code> tem o mesmo conteúdo nos dois repositórios e o desktop mantém um teste que compara o contrato com os métodos RPC do código.
- Os repositórios têm descrições e topics coerentes com Electron/Windows e Expo/Android.
- A consulta de alertas de secret scanning não retornou alertas abertos. O GitHub listou, porém, 28 alertas abertos do Dependabot no ELYSIUM (3 críticos, 18 altos, 6 médios e 1 baixo) e 13 no ELYSIUM-M (4 altos e 9 médios). O code scanning não tem análise registrada.

## Lacunas

- A manutenção ativa é bem demonstrada por commits, releases e CI. A adoção externa e a importância ampla no ecossistema não estão demonstradas pelo estado público consultado. Na data da revisão, havia poucos sinais públicos de interesse e nenhum issue ou pull request aberto. Isso não prova ausência de usuários, mas também não permite alegar adoção comunitária.
- Os projetos ainda não mostram histórico de contribuições externas ou revisão por outras pessoas. Os repositórios não têm proteção de branch configurada para <code>main</code>; essa configuração não foi alterada nesta revisão.
- O CI valida código e empacotamento lógico, mas não substitui teste manual do instalador Windows, APK, pareamento e recursos nativos em aparelhos reais.
- A auditoria local também encontrou que <code>ui-render</code> não estava coberto pelo workflow: os testes e o build passavam, mas o typecheck falhava porque faltavam exemplos da galeria para três tipos já suportados. A correção do fixture e a inclusão desses checks estão em uma revisão técnica separada.
- Os alertas do Dependabot são uma pendência de segurança. Há atualizações compatíveis em ferramentas de build, mas outros caminhos pedem mudança major ou não apresentam correção compatível. Eles precisam de revisão e teste próprios; não devem ser descartados só para zerar a contagem.
- Ainda não há análise do CodeQL configurada.
- As notas de versão estão nas releases do GitHub. Não há um CHANGELOG mantido à parte; duplicar essas notas criaria duas fontes da verdade.

## Melhorias propostas nesta revisão

- READMEs em inglês com links para a versão portuguesa, sem remover a documentação original.
- Guias de contribuição, arquitetura, desenvolvimento e testes nos dois projetos.
- Código de conduta e template de pull request.
- Formulários de issue mais objetivos, com campos separados para comportamento observado, esperado, reprodução, ambiente e logs sem credenciais.
- Configuração do Dependabot para organizar atualizações de dependências e ações.
- Registro desta avaliação com limites e evidências explícitos.

## Próximos passos

1. Antes de enviar uma candidatura, confirmar os dados no formulário oficial e descrever com honestidade por que os projetos têm importância para seus usuários ou para o ecossistema.
2. Publicar exemplos reais de uso somente quando houver autorização e sem expor dados pessoais; não usar métricas promocionais sem evidência.
3. Considerar uma proteção de branch que exija o check existente em <code>main</code>. Isso depende das configurações da conta no GitHub e não foi feito neste PR.
4. Para preparar uma contribuição concreta sem abrir issue artificial, uma tarefa candidata é: **documentar um roteiro de smoke test em aparelho para pareamento e reconexão desktop/Android**. Resultado esperado: passos repetíveis para instalação, primeiro pareamento e reconexão depois de reiniciar ou atualizar os apps. Critérios: registrar pré-requisitos e resultado esperado, cobrir conexão local e indicar limites do teste remoto, sem armazenar tokens ou QR codes. Dificuldade sugerida: média. Labels sugeridos: <code>testing</code>, <code>documentation</code>, <code>help wanted</code>. Esta sugestão não foi publicada como issue.

## Avaliação

O conjunto já mostra manutenção ativa, releases e automação de testes, além de documentação de privacidade e segurança. A candidatura é plausível por esses sinais, mas o ponto mais fraco é a falta de evidência pública de uso significativo, ampla adoção ou importância clara no ecossistema — fatores que a página oficial diz avaliar. A decisão é da equipe do programa e não há base para prometer elegibilidade.
