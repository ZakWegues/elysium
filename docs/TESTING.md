# Testes e validação

## Validação local

~~~powershell
npm ci
npm run check
~~~

<code>npm run check</code> executa <code>tsc --noEmit -p .</code> e <code>vitest run</code>. Para rodar apenas os testes, use <code>npm test</code>. Para conferir o build de desenvolvimento, use <code>npm run build</code>.

Os testes cobrem regras e serviços do desktop, incluindo o catálogo RPC e a indicação de métodos destrutivos. Um teste de unidade não substitui a validação manual de áudio, microfone, janelas, instalador ou comunicação com um telefone.

## Integração contínua

O workflow [check.yml](../.github/workflows/check.yml) roda em <code>windows-latest</code>, instala dependências com <code>npm ci</code> e executa <code>npm run check</code> em pushes para <code>main</code>, pull requests e execução manual. O token tem permissão de leitura do conteúdo do repositório.

## Antes de uma release

O mantenedor deve validar o instalador Windows e os fluxos afetados em uma máquina de teste. O script de publicação exige a validação do CI no commit atual. Não substitua arquivos de releases existentes durante uma contribuição.
