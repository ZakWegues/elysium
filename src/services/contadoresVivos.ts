import type { ChildProcess } from "node:child_process";
import { spawnPs } from "../actions/ps";

/**
 * 09/12 — GPU, temperatura da GPU e rede para o Monitor do celular (o dono: "a aba de
 * monitoramento tá meio vazia").
 *
 * Abrir um PowerShell a cada 5 s pesaria mais que o que ele mede. Aqui é UM PowerShell que fica
 * de pé enquanto alguém olha (a telemetria do celular só corre com o Monitor aberto), escreve uma
 * linha JSON a cada 3 s e é fechado 30 s depois da última leitura. GPU e temperatura pelo
 * `nvidia-smi` quando existe (barato); senão o uso 3D pelos contadores do WMI. Rede pelos
 * contadores do WMI (os nomes de `Get-Counter` mudam com o idioma do Windows; as classes não).
 */

export interface Contadores {
  gpu_pct: number | null;
  gpu_temp: number | null;
  net_down_kbps: number | null;
  net_up_kbps: number | null;
}

const SCRIPT = `
$ErrorActionPreference = 'SilentlyContinue'
$nv = Get-Command nvidia-smi -ErrorAction SilentlyContinue
while ($true) {
  $o = @{ gpu = $null; gpuTemp = $null; down = $null; up = $null }
  if ($nv) {
    try {
      $l = (& $nv.Source --query-gpu=utilization.gpu,temperature.gpu --format=csv,noheader,nounits | Select-Object -First 1) -split ','
      $o.gpu = [double]$l[0].Trim(); $o.gpuTemp = [double]$l[1].Trim()
    } catch {}
  }
  if ($o.gpu -eq $null) {
    try {
      $g = Get-CimInstance Win32_PerfFormattedData_GPUPerformanceCounters_GPUEngine | Where-Object { $_.Name -like '*engtype_3D' }
      $o.gpu = [math]::Min(100, [double](($g | Measure-Object UtilizationPercentage -Sum).Sum))
    } catch {}
  }
  try {
    $n = Get-CimInstance Win32_PerfFormattedData_Tcpip_NetworkInterface
    $o.down = [math]::Round((($n | Measure-Object BytesReceivedPersec -Sum).Sum) / 1KB)
    $o.up = [math]::Round((($n | Measure-Object BytesSentPersec -Sum).Sum) / 1KB)
  } catch {}
  [Console]::Out.WriteLine(($o | ConvertTo-Json -Compress))
  [Console]::Out.Flush()
  Start-Sleep -Seconds 3
}
`;

const num = (v: unknown, max = Infinity): number | null =>
  typeof v === "number" && Number.isFinite(v) && v >= 0 ? Math.min(max, Math.round(v * 10) / 10) : null;

/** Uma linha do PowerShell → contadores (o que não veio fica `null`). Pura. */
export function lerLinhaDeContadores(linha: string): Contadores | null {
  try {
    const o = JSON.parse(linha.trim()) as Record<string, unknown>;
    if (!o || typeof o !== "object") return null;
    return {
      gpu_pct: num(o.gpu, 100),
      gpu_temp: num(o.gpuTemp, 150),
      net_down_kbps: num(o.down),
      net_up_kbps: num(o.up),
    };
  } catch { return null; }
}

let ps: ChildProcess | null = null;
let ultimo: Contadores | null = null;
let lidoEm = 0;
let vigia: NodeJS.Timeout | null = null;

function parar(): void {
  try { ps?.kill(); } catch { /* já saiu */ }
  ps = null;
  ultimo = null;
  if (vigia) { clearInterval(vigia); vigia = null; }
}

function ligar(): void {
  if (ps) return;
  try { ps = spawnPs(SCRIPT); } catch { ps = null; return; }
  let resto = "";
  ps.stdout?.on("data", (d: Buffer) => {
    resto += d.toString("utf8");
    const linhas = resto.split(/\r?\n/);
    resto = linhas.pop() ?? "";
    for (const l of linhas) { const c = lerLinhaDeContadores(l); if (c) ultimo = c; }
  });
  ps.on("exit", () => { ps = null; });
  ps.on("error", () => { ps = null; });
  vigia = setInterval(() => { if (Date.now() - lidoEm > 30_000) parar(); }, 10_000);
  vigia.unref();
}

/** O último valor lido (liga o leitor na 1ª chamada; a 1ª resposta pode vir vazia). */
export function contadores(): Contadores | null {
  lidoEm = Date.now();
  ligar();
  return ultimo;
}

process.once("exit", parar);
