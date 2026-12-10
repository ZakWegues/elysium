/**
 * 07/12 — o nome de verdade do programa (o dono: "o aviso diz que o app que mais usa RAM é 'MCP',
 * 'EP' e um número — coisa esquisita que não me ajuda em nada; preciso do aplicativo real").
 *
 * O Windows conta processos pelo nome do executável, com "#2", "#3" para cada cópia (MsMpEng#1,
 * chrome#14…). Aqui: o nome que uma pessoa reconhece ("Antivírus do Windows", "Google Chrome"), e
 * todas as partes do mesmo programa somadas (o Chrome são dezenas de processos). Puro.
 */

const CONHECIDOS: [RegExp, string][] = [
  [/^msmpeng$|^mpdefendercoreservice$|^nissrv$/, 'Antivírus do Windows (Defender)'],
  [/^memory compression$/, 'Compressão de memória do Windows'],
  [/^vmmem(wsl)?$/, 'Máquina virtual (WSL/Docker)'],
  [/^msedgewebview2$/, 'Janelas web dos apps (WebView2)'],
  [/^chrome$/, 'Google Chrome'],
  [/^msedge$/, 'Microsoft Edge'],
  [/^firefox$/, 'Firefox'],
  [/^opera(_gx)?$/, 'Opera'],
  [/^brave$/, 'Brave'],
  [/^code$/, 'VS Code'],
  [/^cursor$/, 'Cursor'],
  [/^claude$/, 'Claude'],
  [/^(elysium|electron)$/, 'ELYSIUM'],
  [/^ollama(_llama_server)?$|^llama-server$/, 'Ollama (IA no PC)'],
  [/^node$/, 'Node.js (ferramentas)'],
  [/^javaw?$/, 'Java (Minecraft, compiladores…)'],
  [/^pythonw?$|^py$/, 'Python'],
  [/^uvx?$/, 'Ferramentas Python (uv)'],
  [/^explorer$/, 'Explorador de Arquivos'],
  [/^svchost$/, 'Serviços do Windows'],
  [/^dwm$/, 'Janelas do Windows (DWM)'],
  [/^searchhost$|^searchindexer$|^searchapp$/, 'Pesquisa do Windows'],
  [/^system$|^registry$|^smss$|^csrss$|^wininit$|^services$|^lsass$/, 'Sistema do Windows'],
  [/^audiodg$/, 'Áudio do Windows'],
  // 09/12: os do Windows que aparecem na lista de processos do celular.
  [/^wmiprvse$/, 'Instrumentação do Windows (WMI)'],
  [/^runtimebroker$/, 'Permissões dos apps (Windows)'],
  [/^dllhost$/, 'Componentes do Windows (COM)'],
  [/^startmenuexperiencehost$/, 'Menu Iniciar'],
  [/^shellexperiencehost$|^sihost$|^shellhost$/, 'Interface do Windows'],
  [/^textinputhost$|^ctfmon$/, 'Teclado e digitação do Windows'],
  [/^fontdrvhost$/, 'Fontes do Windows'],
  [/^spoolsv$/, 'Impressão do Windows'],
  [/^taskhostw$/, 'Tarefas agendadas do Windows'],
  [/^securityhealth(service|systray)$|^smartscreen$|^securityhealthhost$/, 'Segurança do Windows'],
  [/^wudfhost$/, 'Drivers do Windows'],
  [/^lockapp$/, 'Tela de bloqueio'],
  [/^applicationframehost$/, 'Janelas dos apps da Loja'],
  [/^phoneexperiencehost$/, 'Vincular ao Celular'],
  [/^widgets$|^widgetservice$/, 'Widgets do Windows'],
  [/^gamebar(ftserver|presencewriter)?$/, 'Xbox Game Bar'],
  [/^winlogon$|^lsaiso$|^wininit$/, 'Sistema do Windows'],
  [/^msiafterburner$/, 'MSI Afterburner'],
  [/^rtss$|^encoderserver(64)?$/, 'RivaTuner'],
  [/^sunshine$|^sunshinesvc$/, 'Sunshine (transmissão)'],
  [/^fortniteclient/, 'Fortnite'],
  [/^easyanticheat(_eos)?$|^beservice$|^vgc$/, 'Antitrapaça dos jogos'],
  [/^hd-player$/, 'BlueStacks'],
  [/^spotify$/, 'Spotify'],
  [/^discord$/, 'Discord'],
  [/^steam(webhelper)?$/, 'Steam'],
  [/^epicgameslauncher$/, 'Epic Games'],
  [/^whatsapp(\.root)?$/, 'WhatsApp'],
  [/^telegram$/, 'Telegram'],
  [/^obs64$/, 'OBS Studio'],
  [/^powershell$|^pwsh$/, 'PowerShell'],
  [/^windowsterminal$|^openconsole$|^conhost$/, 'Terminal'],
  [/^taskmgr$/, 'Gerenciador de Tarefas'],
  [/^nvcontainer$|^nvdisplay\.container$|^nvidia/, 'NVIDIA'],
  [/^radeonsoftware$|^amdrsserv$/, 'AMD Radeon'],
  [/^onedrive$/, 'OneDrive'],
  [/^teams$|^ms-teams$/, 'Microsoft Teams'],
  [/^winword$/, 'Word'],
  [/^excel$/, 'Excel'],
  [/^gta5|^gtav|^playgtav/, 'GTA V'],
];

/** "MsMpEng#2" → "msmpeng". */
export function semSufixo(processo: string): string {
  return processo.replace(/#\d+$/, '').replace(/\.exe$/i, '').trim();
}

/**
 * O nome que uma pessoa reconhece. Ordem: a tabela; senão a descrição do executável (a que o
 * Gerenciador de Tarefas mostra), se for curta; senão o nome sem o "#n", com a 1ª letra maiúscula.
 */
export function nomeDoApp(processo: string, descricao?: string | null): string {
  const base = semSufixo(processo);
  const chave = base.toLowerCase();
  for (const [re, nome] of CONHECIDOS) if (re.test(chave)) return nome;
  const d = (descricao ?? '').trim();
  if (d && d.length <= 48 && !/^[a-z0-9_.-]+$/i.test(d.replace(/\s/g, ''))) return d;
  if (d && d.length <= 48 && /\s/.test(d)) return d;
  return base ? base.charAt(0).toUpperCase() + base.slice(1) : processo;
}

export type ProcessoLido = { name: string; ramMB?: number; cpu?: number; descricao?: string | null };
export type AppSomado = { app: string; ramMB: number; cpu: number; partes: number };

/** Junta todas as partes do mesmo programa (pelo nome de verdade) e ordena pelo que pede. */
export function porApp(procs: ProcessoLido[], ordem: 'ram' | 'cpu' = 'ram'): AppSomado[] {
  const m = new Map<string, AppSomado>();
  for (const p of procs) {
    const app = nomeDoApp(p.name, p.descricao);
    const a = m.get(app) ?? { app, ramMB: 0, cpu: 0, partes: 0 };
    a.ramMB += p.ramMB ?? 0; a.cpu += p.cpu ?? 0; a.partes += 1;
    m.set(app, a);
  }
  return [...m.values()].sort((x, y) => (ordem === 'ram' ? y.ramMB - x.ramMB : y.cpu - x.cpu));
}

/** "1,8 GB" / "640 MB". */
export function tamanho(mb: number): string {
  return mb >= 1024 ? `${(mb / 1024).toFixed(1).replace('.', ',')} GB` : `${Math.round(mb)} MB`;
}

/** "Google Chrome (3,1 GB), Claude (1,8 GB) e Antivírus do Windows (920 MB)". */
export function listaDeRam(apps: AppSomado[], quantos = 3): string {
  const p = apps.slice(0, quantos).map((a) => `${a.app} (${tamanho(a.ramMB)})`);
  return p.length <= 1 ? (p[0] ?? '') : `${p.slice(0, -1).join(', ')} e ${p[p.length - 1]}`;
}
