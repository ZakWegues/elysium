/**
 * As perguntas que o Hermes faz ao cliente, na língua da Ely (fase 21, bloco 213). Puro.
 *
 * - `approval`: o agente quer rodar um comando que pede licença. Vira "Vou rodar … Confirma?
 *   Diga sim." pelo `pedirConfirmacao` de sempre; "sim" = `once` (25/12: só aquele comando),
 *   qualquer outra coisa = `deny`. Nunca `session` nem `always`: o Hermes guarda a licença pelo
 *   TIPO de comando, e o próximo daquele tipo rodaria sem passar por aqui.
 * - `clarify`: o agente precisa de uma resposta (com ou sem opções). A Ely faz a pergunta e o
 *   próximo pedido do dono é a resposta.
 * - `sudo`, `secret`, `vault.*` e o resto: recusados sem perguntar. Senha e segredo não passam
 *   pela voz, e o ELYSIUM não guarda nenhum.
 */

export type TipoDePergunta = "aprovacao" | "esclarecimento" | "recusar";

export function tipoDaPergunta(metodo: string): TipoDePergunta {
  if (metodo === "approval") return "aprovacao";
  if (metodo === "clarify") return "esclarecimento";
  return "recusar";
}

/** A resposta de recusa no formato que cada pergunta espera. */
export function respostaDeRecusa(metodo: string): Record<string, unknown> {
  if (metodo === "approval") return { choice: "deny" };
  // `clarify` sem `answers` é "cancelar tudo"; os outros aceitam objeto vazio como desistência.
  return {};
}

function curto(t: string, max = 160): string {
  const limpo = t.replace(/\s+/g, " ").trim();
  return limpo.length > max ? `${limpo.slice(0, max - 1)}…` : limpo;
}

/** "Vou rodar `x` no PC." — o que a Ely fala antes do "Confirma? Diga sim.". */
export function descricaoDaAprovacao(params: Record<string, unknown>): string {
  const desc = typeof params.description === "string" ? params.description.trim() : "";
  const cmd = typeof params.command === "string" ? params.command.trim() : "";
  const ferramenta = typeof params.tool_name === "string" ? params.tool_name.trim() : "";
  // Segurança (23.2): a descrição é escrita pelo próprio modelo — uma página com injeção podia
  // pedir licença para "limpar o cache" e rodar outra coisa. O comando de verdade vai sempre
  // junto, e inteiro até 300 caracteres.
  if (desc && cmd) return `Preciso da sua licença para isto: ${curto(desc)}. O comando é: ${curto(cmd, 300)}.`.replace(/\.\.$/, ".");
  if (desc) return `Preciso da sua licença para isto: ${curto(desc)}.`.replace(/\.\.$/, ".");
  if (cmd) return `Preciso rodar um comando no PC: ${curto(cmd, 300)}.`;
  if (ferramenta) return `Preciso da sua licença para usar ${ferramenta}.`;
  return "Preciso da sua licença para continuar.";
}

const BAIXA = String.raw`\b(?:curl|wget|iwr|irm|invoke-webrequest|invoke-restmethod)(?:\.exe)?\b`;
const TERMINAL = String.raw`(?:iex|invoke-expression|(?:ba|z|da)?sh|pwsh|powershell|cmd)(?:\.exe)?\b`;

/** Mexer na própria trava (trava.ts), nas chaves do app, no programa instalado ou na configuração do Hermes. */
export const MEXE_NA_TRAVA = /\btrava[-_]hermes\b|\belysium-config\.json\b|shell-hooks-allowlist|hooks_auto_accept|hermes_(?:accept_hooks|safe_mode)|hermes\b[^\n]*\bconfig\.ya?ml\b|\bprograms[\\/]+elysium[\\/]|\bhermes-agent[\\/]/i;

/** 25/12: o que instala, leva coisa para fora ou apaga sem dizer "rm" nem "del". */
const SERIOS: RegExp[] = [
  // Baixar e executar. Baixar só para ler, ou para um .json ou .jpg, segue direto.
  /\b(?:iex|invoke-expression|mshta|regsvr32|bitsadmin|downloadstring|scriptblock\]::create)\b/i,
  new RegExp(String.raw`${BAIXA}[^\n]*\|\s*(?:sudo\s+)?(?:${TERMINAL}|(?:python\d?|node)(?:\s+-)?\s*(?:$|[;&|\n]))`, "i"),
  /\b(?:(?:ba|z|da)?sh|eval|source)\b[^\n|]{0,20}(?:<\(|\$\(|`)\s*(?:curl|wget)\b/i,
  new RegExp(String.raw`(?:\bwget\b|\bstart-bitstransfer\b|\.downloadfile\b|${BAIXA}(?=[^\n;|]*(?:\s-[a-z]*o|\s--output|\s--remote-name|>)))[^\n;|]*\.(?:exe|msix?|appx|scr|bat|cmd|ps1|psm1|vb[es]|jse|wsf|hta|dll|cpl|jar|lnk|reg)\b`, "i"),
  /\bcertutil\b[^\n]*[-/](?:urlcache|verifyctl|decode)/i,
  /\b(?:msiexec|rundll32)\b[^\n]*\b(?:https?|javascript):/i,
  // Código embutido, que nem o dono consegue ler na pergunta.
  /\b(?:powershell|pwsh)(?:\.exe)?\b[^\n]*\s[-/](?:(?:en|ec|enc|enco|encod|encode|encoded\w*)\s|e\s+["']?[a-z0-9+/=]{20})/i,
  /\b(?:exec|eval)\s*\([^\n]*(?:b64decode|urlopen|requests\.get)/i,
  new RegExp(String.raw`\bbase64\b[^\n|]*\s(?:-d|--decode)\b[^\n]*\|\s*${TERMINAL}`, "i"),
  /\bassembly\]::load\(/i,
  // Ficar no PC depois de reiniciar.
  /\bschtasks\b[^\n]*\/(?:create|change)\b|\b(?:register|set)-scheduledtask\b|\bnew-service\b|\bsc(?:\.exe)?\s+(?:create|config)\b|\bnssm\s+install\b/i,
  /\breg(?:\.exe)?\s+(?:add|import|load|restore)\b|\b(?:new|set)-item(?:property)?\b[^\n]*(?:hkcu|hklm|registry::)|\bwinreg\.(?:setvalue|createkey)/i,
  /(?:\b(?:copy|xcopy|robocopy|cp|mv|move|ni|new-item|copy-item|move-item|set-content|add-content|out-file|createshortcut)\b|>)[^\n]*(?:shell:startup|programs[\\/]+startup|\$profile\b)/i,
  // Mandar arquivo para fora. No curl, `-T` e `-F` maiúsculos são outra coisa que `-t` e `-f`.
  /\bcurl(?:\.exe)?\b[^\n]*\s(?:-[a-zA-Z]*T\s|--upload-file\b|(?:-[a-zA-Z]*d|--data(?:-binary|-ascii|-urlencode)?|--json)[\s=]*["']?@|(?:-[a-zA-Z]*F|--form)[\s=]*["']?[^\s"'=]+=["']?[@<])/,
  /\bwget\b[^\n]*--(?:post|body)-file\b|\b(?:iwr|irm|invoke-webrequest|invoke-restmethod)\b[^\n]*\s-(?:infile|form)\b|\.upload(?:file|data|string)\w*\(/i,
  /\bscp\b[^\n;&|]*\s(?:[^\s:@]+@)?[\w.-]{2,}:\S*\s*(?:$|[;&|\n])|\brclone\s+(?:copy|copyto|sync|move|moveto)\b|(?:^|[;&|\n]\s*)s?ftp(?:\.exe)?\s|\bgh\s+gist\s+create\b|\bsend-mailmessage\b/i,
  /\.(?:post|put)\([\s\S]{0,400}?\b(?:files\s*=|data\s*=\s*open\()/i,
  // Baixar programa em Python.
  /\burlretrieve\([^\n]*\.(?:exe|msi|scr|bat|cmd|ps1|dll)\b|\.(?:exe|msi|scr|bat|cmd|ps1|dll)["'][^\n]{0,40}\bwrite\([^\n]*(?:requests\.get|urlopen)/i,
  MEXE_NA_TRAVA,
  // Apagar de outro jeito, ou jogar fora o que não foi guardado.
  /(?:^|[;&|\n({]\s*)ri(?:\s|$)|\bfind\s[^\n;|]*\s-delete\b|\brobocopy\b[^\n;|]*\s\/(?:mir|purge)\b|\brsync\b[^\n;|]*\s--del/i,
  /\[(?:system\.)?io\.(?:file|directory)\]::delete\b|\b(?:clear-disk|remove-partition)\b|\bwsl(?:\.exe)?\s+--unregister\b|\bdocker\s+\w+\s+prune\b|\bgh\s+\w+\s+delete\b/i,
  /\bgit\s+(?:-c\s+\S+\s+)?(?:reset\s+--hard|clean\s+--?[a-z]*f|checkout\s+(?:--\s|\.(?:\s|$))|restore\s+(?!--staged)\S|push\s(?:[^\n;&|]{0,400}\s)?(?:--delete|--mirror|\+\w))/i,
  /\b(?:node|bun|deno)\b[^\n]*\s(?:-e|-p|--eval|eval)\s[^\n]*\b(?:rm|rmdir|unlink)(?:sync)?\(/i,
  // Parar serviço, mexer em permissão de pasta.
  /\b(?:stop|remove)-service\b|\bnet1?\s+stop\b|\bwmic\b[^\n]*\b(?:delete|call)\b|\bnet1?\s+localgroup\b[^\n]*\/add\b|\btakeown\b|\bicacls\b[^\n]*\/(?:grant|deny|remove|reset|setowner|inheritance)/i,
  // Abrir um repositório ou um pacote para todo mundo.
  /\bgh\s+repo\s[^\n]*(?:--public|--visibility[=\s]+public)\b|\b(?:npm|pnpm|yarn)\s+publish\b/i,
  /(?:^|[;&|\n(]\s*|[\\/])hermes(?:\.exe|\.cmd)?["']?\s[^\n]*\b(?:config|hooks|profile|chat|serve|gateway)\b/i,
// Uma linha de dados com 200 mil letras travava o app por segundos: cada regra olha até 4 mil adiante.
].map((r) => new RegExp(r.source.replace(/(\[\^\\n[^\]]*\])\*/g, "$1{0,4000}"), r.flags));

/** Comandos de terminal que apagam, desinstalam, desligam ou matam processo. */
const DESTROI = /\b((?<!--)rm|rmdir|del|erase|rd|format|diskpart|shutdown|restart-computer|stop-computer|reg\s+delete|remove-item|remove-itemproperty|clear-content|clear-recyclebin|uninstall|winget\s+uninstall|stop-process|taskkill|kill|pkill|set-executionpolicy|bcdedit|cipher\s+\/w|vssadmin|net\s+user|git\s+(push\s+(?:[^\n]{0,400}\s)?(?:--force|-f\b)|reset\s+--hard|clean\s+-f)|drop\s+(table|database)|truncate|mkfs|dd\s+if)\b/;

/** "--format json", "Format-Table" e "ruff format ." não formatam disco nenhum: só com a letra de um disco. */
function semFormatarTexto(t: string): string {
  return t.toLowerCase().replace(/\bformat\b(?!-volume|[^\n;&|]{0,200}\s[a-z]:\\?["']?(?:\s|$))/g, " ");
}

/** Textos entre aspas (com o prefixo: `f`, `r`, `b`) e comentários de um código Python. */
const TEXTO_PYTHON = /#[^\n]*|([rbuf]*)("""|'''|"|')((?:\\[\s\S]|(?!\2|\\)[\s\S])*?)\2/gi;
const APAGA_EM_PYTHON = /\bos\.(?:remove|unlink|kill)\b|\bfrom\s+os\s+import\b[^\n]*\b(?:remove|unlink)\b|\brmtree\b|\.unlink\b|(?<![.\w])(?:remove|unlink)\(|\bsend2trash\b|\bwinreg\.delete|\.kill\(\)/i;
/** Python escrito na própria linha do terminal. */
const PYTHON_NA_LINHA = /\b(?:python[\d.]*|py)(?:\.exe)?\s[^\n|;]{0,4000}?(?:-c\s|<<)/i;
const CHAMA_O_TERMINAL = /\bsubprocess\b|\bpopen\b|\bos\.(?:system|exec|spawn)|(?<![.\w])terminal\(/i;

/**
 * 25/12: um código Python apaga alguma coisa? "Pagamento", "República" e "remove duplicados" são texto da
 * planilha ou do documento: aqui só conta a chamada de verdade, ou o comando que o código manda ao terminal.
 */
function codigoApaga(codigo: string): boolean {
  const textos: string[] = [];
  const chamadas = codigo.replace(TEXTO_PYTHON, (_tudo, prefixo: string | undefined, _aspas, texto: string | undefined) => {
    if (texto === undefined) return " ";
    textos.push(texto);
    // O que está entre chaves num texto `f` é código.
    return /f/i.test(prefixo ?? "") ? ` ${(texto.match(/\{[^{}]*\}/g) ?? []).join(" ")} ` : ' "" ';
  });
  // `exec("…")` roda o que está no texto.
  if (APAGA_EM_PYTHON.test(/(?<![.\w])(?:exec|eval)\(/.test(chamadas) ? codigo : chamadas)) return true;
  // `["reg", "add", …]` é "reg add …".
  const linha = textos.join(" ");
  return CHAMA_O_TERMINAL.test(chamadas) && (DESTROI.test(semFormatarTexto(linha)) || SERIOS.some((r) => r.test(linha)));
}

/**
 * 14/11 (o dono: "só pede permissão quando a coisa é séria, tipo deletar"): vira pergunta o que está em
 * `SERIOS` (baixar e executar, código embutido, se instalar no Windows, mandar arquivo para fora), o que
 * apaga, desinstala, desliga, mata processo, paga ou publica, e o que o juiz do Hermes já negou. O resto
 * roda direto. Passa por aqui todo comando, pela trava (`trava.ts`), e o que o próprio Hermes pergunta. Pura.
 */
export function aprovacaoPerigosa(params: Record<string, unknown>): boolean {
  // O juiz do Hermes já negou e está passando a decisão adiante: quem decide é o dono.
  if (params.smart_denied === true) return true;
  // `i`ex` e `p^owershell` são os mesmos comandos, com um caractere que o terminal ignora.
  const comando = typeof params.command === "string" ? params.command.replace(/(?<=\w)[`^](?=\w)/g, "") : "";
  // Com `\` no fim, a linha de baixo é o mesmo comando.
  const emendado = comando.replace(/[\\`^]\r?\n/g, " ");
  if (SERIOS.some((r) => r.test(comando) || r.test(emendado))) return true;
  // A descrição do `execute_code` é sempre a mesma e fala em apagar: não diz nada deste código.
  const codigo = /^\s*execute_code\b[^\n]*\n([\s\S]*)/.exec(comando)?.[1];
  if (codigo !== undefined) return codigoApaga(codigo);
  if (PYTHON_NA_LINHA.test(comando) && APAGA_EM_PYTHON.test(comando)) return true;
  const txt = [params.command, params.description, params.tool_name].filter((x) => typeof x === "string").join(" \n ");
  const t = semFormatarTexto(txt);
  // Estas palavras valem na explicação: no comando seriam nome de pasta (`ls public`).
  const dito = [params.description, params.tool_name].filter((x) => typeof x === "string").join(" \n ").toLowerCase();
  return DESTROI.test(t)
    || /\b(apag|exclu|delet|remov|desinstal|format|deslig|reinici|apaga|limpa(r)? (tudo|a lixeira|o disco)|esvazi|mata(r)? o processo|pag(ar|amento)|transfer|pix|public|revog)/.test(dito)
    || /\s>\s*[a-z]:\|\s>\s*\/|>\s*\$null/.test(t) && /\b(windows|system32|program files)\b/.test(t);
}

export interface PerguntaDeEsclarecimento { qid: string; question: string; choices?: string[] | null }

/** A pergunta falada: a primeira do conjunto, com as opções se houver. */
export function falaDoEsclarecimento(params: Record<string, unknown>): string {
  const qs = Array.isArray(params.questions) ? (params.questions as PerguntaDeEsclarecimento[]) : [];
  const q = qs[0];
  if (!q?.question) return "Pode me dar mais detalhes?";
  const opcoes = q.choices?.filter(Boolean) ?? [];
  return opcoes.length ? `${curto(q.question, 220)} Opções: ${opcoes.slice(0, 6).join(", ")}.` : curto(q.question, 260);
}

/**
 * A resposta do dono vira `answers`: para cada pergunta, o texto dele (se a pergunta tem opções e
 * ele disse uma delas, vai a opção exata).
 */
export function respostasDoEsclarecimento(params: Record<string, unknown>, texto: string): Record<string, unknown> {
  const qs = Array.isArray(params.questions) ? (params.questions as PerguntaDeEsclarecimento[]) : [];
  const answers: Record<string, string> = {};
  const dito = texto.trim();
  for (const q of qs) {
    const opcao = q.choices?.find(c => c && dito.toLowerCase().includes(c.toLowerCase()));
    answers[q.qid] = opcao ?? dito;
  }
  return { answers };
}
