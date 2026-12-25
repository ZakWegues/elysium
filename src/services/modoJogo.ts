import { execFile } from "node:child_process";
import { EXE } from "./lume/maos";

/**
 * O modo jogo (08/12). O dono jogando Fortnite: qualquer coisa do ELYSIUM que aparecesse na tela
 * tirava o foco, e o jogo virava uma janela no canto. Com um jogo (ou vídeo) em tela cheia na
 * frente, o app fica quieto: os avisos esperam o jogo sair da frente e a fala de abertura não sai.
 *
 * Sem vigia no fundo: só olha na hora em que algo vai aparecer (e guarda a resposta por 15 s), e só
 * fica de olho enquanto houver aviso esperando.
 */

/** `SHQueryUserNotificationState`: 2 = ocupado (tela cheia), 3 = Direct3D em tela cheia, 4 = apresentação. */
const OCUPADO = new Set([2, 3, 4]);
/** Quem cobre a tela sem ser jogo: a área de trabalho, o próprio ELYSIUM. */
export const NAO_E_JOGO = /^(explorer|elysium|electron|applicationframehost|shellexperiencehost|searchhost|startmenuexperiencehost|lockapp)$/i;

/** A camada do Lume cobre a tela inteira e o Windows passa a dizer "ocupado": sem isto o Lume via um jogo e parava a si mesmo. */
let nossaCamada: () => boolean = () => false;
export const definirNossaCamada = (f: () => boolean): void => { nossaCamada = f; };

/** Pura: com o estado do Windows e a janela da frente, é jogo/tela cheia? `camada`: a do Lume está aberta. */
export function jogoNaFrente(quns: number, cobreMonitor: boolean, processo: string, camada = false): boolean {
  if (NAO_E_JOGO.test(processo.trim())) return false;
  return (OCUPADO.has(quns) && !(camada && quns === 2)) || cobreMonitor;
}

/** 22/12: navegador e player em tela cheia não são jogo, e ficam abertos o dia todo: sem "jogando há". Pura. */
export const DE_VIDEO = /^(chrome|msedge|firefox|brave|opera|vivaldi|vlc|mpv|mpc-hc64|wmplayer|video\.ui|netflix|spotify|stremio|powerpnt)$/i;
export function desdeQuando(jogo: boolean, processo: string, inicio: number): number | null {
  return jogo && inicio > 0 && !DE_VIDEO.test(processo.trim()) ? inicio : null;
}

/**
 * O caminho de reserva. 25/12: quem responde é o `maos.exe --jogo`, que lê e sai; este abria um
 * PowerShell e o compilador do C# a cada leitura (0,95 s de processador, com a partida aberta).
 */
const SCRIPT = [
  "Add-Type -TypeDefinition @'",
  "using System; using System.Runtime.InteropServices;",
  "public class ElyJogo {",
  " [DllImport(\"shell32.dll\")] public static extern int SHQueryUserNotificationState(out int s);",
  " [DllImport(\"user32.dll\")] public static extern IntPtr GetForegroundWindow();",
  " [DllImport(\"user32.dll\")] public static extern uint GetWindowThreadProcessId(IntPtr h, out uint p);",
  " [DllImport(\"user32.dll\")] public static extern bool GetWindowRect(IntPtr h, out R r);",
  " [DllImport(\"user32.dll\")] public static extern IntPtr MonitorFromWindow(IntPtr h, uint f);",
  " [DllImport(\"user32.dll\")] public static extern bool GetMonitorInfo(IntPtr m, ref M i);",
  " [DllImport(\"user32.dll\")] public static extern bool SetProcessDPIAware();",
  " [DllImport(\"user32.dll\")] public static extern bool IsZoomed(IntPtr h);",
  " [DllImport(\"user32.dll\")] public static extern int GetWindowLong(IntPtr h, int i);",
  " public struct R { public int l, t, r, b; }",
  " [StructLayout(LayoutKind.Sequential)] public struct M { public int cb; public R mon; public R work; public uint f; }",
  "}",
  "'@ -ErrorAction SilentlyContinue",
  "[void][ElyJogo]::SetProcessDPIAware()",
  "$s = 0; [void][ElyJogo]::SHQueryUserNotificationState([ref]$s)",
  "$h = [ElyJogo]::GetForegroundWindow(); $p = [uint32]0; [void][ElyJogo]::GetWindowThreadProcessId($h, [ref]$p)",
  "$r = New-Object ElyJogo+R; [void][ElyJogo]::GetWindowRect($h, [ref]$r)",
  "$m = New-Object ElyJogo+M; $m.cb = [Runtime.InteropServices.Marshal]::SizeOf($m); [void][ElyJogo]::GetMonitorInfo([ElyJogo]::MonitorFromWindow($h, 2), [ref]$m)",
  // Tela cheia de jogo = cobre o monitor, SEM barra de título e sem estar maximizada (um app
  // maximizado com a barra de tarefas escondida também cobre o monitor e não é jogo).
  "$semTitulo = (([ElyJogo]::GetWindowLong($h, -16)) -band 0x00C00000) -ne 0x00C00000",
  "$cobre = ($r.l -le $m.mon.l) -and ($r.t -le $m.mon.t) -and ($r.r -ge $m.mon.r) -and ($r.b -ge $m.mon.b) -and $semTitulo -and -not [ElyJogo]::IsZoomed($h)",
  "$nome = ''; $ini = 0; try { $pr = Get-Process -Id $p -ErrorAction Stop; $nome = $pr.ProcessName; $ini = ([DateTimeOffset]$pr.StartTime).ToUnixTimeMilliseconds() } catch {}",
  "Write-Output \"$s`t$cobre`t$nome`t$ini\"",
].join("\n");

let cache: { em: number; v: boolean } | null = null;
let lendo: Promise<boolean> | null = null;
/** Desde quando o jogo da frente está aberto (na última leitura). */
let desde: number | null = null;
let ultimoLog: boolean | null = null;

/** Roda e devolve a linha "estado, cobre, programa, desde"; `null` se falhou ou veio outra coisa. */
function perguntar(programa: string, args: string[], prazoMs: number): Promise<string | null> {
  return new Promise((resolve) => {
    // Programa estragado estoura aqui, antes de rodar, e não no aviso de erro.
    try { execFile(programa, args, { windowsHide: true, timeout: prazoMs }, (erro, saida) => resolve(!erro && /^\d+\t(true|false)\t/i.test(String(saida)) ? String(saida) : null)); }
    catch { resolve(null); }
  });
}

async function ler(): Promise<boolean> {
  const camada = nossaCamada();
  const linha = await perguntar(EXE, ["--jogo"], 4000)
    ?? await perguntar("powershell.exe", ["-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-Command", SCRIPT], 8000);
  if (!linha) return false;
  const [s, cobre, nome, ini] = linha.trimEnd().split("\t");
  const jogo = jogoNaFrente(Number(s) || 0, /true/i.test(cobre), nome ?? "", camada || nossaCamada());
  desde = desdeQuando(jogo, nome ?? "", Number(ini) || 0);
  return jogo;
}

/** Tem jogo/tela cheia na frente agora? Fora do Windows, nunca. Nunca falha: sem resposta, não é jogo. */
export function emJogo(): Promise<boolean> {
  if (process.platform !== "win32") return Promise.resolve(false);
  if (cache && Date.now() - cache.em < 15_000) return Promise.resolve(cache.v);
  if (lendo) return lendo;
  lendo = ler().catch(() => false).then((v) => {
    cache = { em: Date.now(), v };
    if (v !== ultimoLog) { console.log(`[modo-jogo] ${v ? "ligado" : "desligado"}`); ultimoLog = v; }
    return v;
  }).finally(() => { lendo = null; });
  return lendo;
}

/** Para o "Jogando há…" da Início do celular. */
export async function jogandoDesde(): Promise<number | null> {
  return (await emJogo()) ? desde : null;
}

const esperando: (() => void)[] = [];
let vigia: NodeJS.Timeout | null = null;

/** Roda agora, ou quando o jogo sair da frente (no máximo 10 guardados; os mais velhos caem). */
export function foraDoJogo(fn: () => void): void {
  void emJogo().then((jogo) => {
    if (!jogo) { fn(); return; }
    esperando.push(fn);
    if (esperando.length > 10) esperando.shift();
    if (vigia) return;
    vigia = setInterval(() => {
      void emJogo().then((ainda) => {
        if (ainda) return;
        if (vigia) { clearInterval(vigia); vigia = null; }
        for (const f of esperando.splice(0)) { try { f(); } catch { /* um aviso não derruba os outros */ } }
      });
    }, 20_000);
  });
}
