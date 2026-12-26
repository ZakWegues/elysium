import { rodarPs } from "../actions/ps";
import { instaladorEhDaEtiqueta } from "./versaoDoInstalador";
import { app } from "electron";
import { execFile, spawn } from "node:child_process";
import * as crypto from "node:crypto";
import * as fs from "node:fs";
import * as path from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { getConfig, getGithubToken } from "../main/config";
import { emJogo } from "./modoJogo";

/**
 * Atualização automática (bloco 95).
 *
 * As versões saem como releases nos repositórios do GitHub (`ZakWegues/elysium` com o
 * instalador, `ZakWegues/elysium-m` com o APK). O PC confere de tempos em tempos, baixa
 * sozinho o que for novo e:
 *
 * - **desktop**: instala quando o dono pedir — o instalador roda em silêncio (`/S`) e o
 *   próprio NSIS reabre o app (`--force-run`). Não instala sozinho porque o app vive na
 *   bandeja e quase nunca fecha; "instalar ao sair" nunca aconteceria, e instalar sem
 *   perguntar derrubaria uma conversa no meio.
 * - **celular**: o APK fica guardado no PC e o app do celular baixa por `/api/update/apk`,
 *   com o mesmo token de sempre. Assim o celular não precisa de credencial do GitHub nem
 *   de internet — só de alcançar o PC.
 *
 * **Sem `electron-updater`, de propósito.** Ele exigiria o `latest.yml` + blockmap em cada
 * release e, com repositório privado (era o caso), um token gravado no `app-update.yml` dentro
 * do instalador. Aqui são ~200 linhas sem dependência nova, e o token nunca sai do userData.
 *
 * **O token**: os repositórios são públicos, então sem token também funciona, com menos consultas
 * por hora. Se houver, vale, nesta ordem, o colado em Ajustes (fica ao lado da chave da Groq,
 * fora do backup) e o login do `gh` desta máquina. Ele só dá leitura a um código que já está
 * dentro do próprio instalador — o `app.asar` é JS puro —, então vazar o token não entrega
 * nada que o arquivo baixado já não entregasse.
 */

const DONO = "ZakWegues";
const REPO_DESKTOP = "elysium";
const REPO_CELULAR = "elysium-m";
const INTERVALO_MS = 6 * 60 * 60 * 1000;
const PRIMEIRA_VERIFICACAO_MS = 90 * 1000;
/** Falhou (a internet caiu, o PC acabou de ligar): tenta de novo logo, em vez de esperar as 6 h. */
const DE_NOVO_MS = 15 * 60 * 1000;
const MAX_DE_NOVO = 4;
const NAO_CONFERE = "o arquivo baixado não confere com o da release (SHA-256)";
/** O que tem de sobrar no disco depois do download: o instalador ainda abre uns 400 MB. */
const FOLGA_NO_DISCO = 1024 ** 3;

export interface Pacote {
  versao: string;
  notas: string;
  publicadaEm: string;
  arquivo: string;
  tamanho: number;
  /** 0–1 enquanto baixa; 1 quando está no disco e conferido. */
  progresso: number;
  pronto: boolean;
  /** Só do APK: o versionCode, lido da linha "versionCode N" que o script põe nas notas (07/10). */
  versionCode?: number;
}

export interface EstadoAtualizacao {
  atual: string;
  verificando: boolean;
  verificadoEm?: number;
  erro?: string;
  /** Sem token, e o repositório não existe ou é privado: a tela diz o que fazer em vez de "falhou". */
  semToken?: boolean;
  desktop?: Pacote;
  celular?: Pacote;
}

export interface AssetGitHub { id: number; name: string; size: number; digest?: string | null }
export interface ReleaseGitHub { tag_name: string; body?: string | null; published_at: string; draft: boolean; prerelease: boolean; assets: AssetGitHub[] }

let estado: EstadoAtualizacao = { atual: app.getVersion(), verificando: false };
const ouvintes = new Set<(e: EstadoAtualizacao) => void>();
let sair: () => void = () => app.quit();
let timer: NodeJS.Timeout | null = null;
let tokenDoGh: { valor: string; em: number } | null = null;

// ── versões ──────────────────────────────────────────────────────────────────

/** "v1.10.2" → [1,10,2]. Sufixo de pré-lançamento é ignorado: release marcada como tal nem entra. */
export function partesDaVersao(v: string): number[] {
  return v.trim().replace(/^v/i, "").split(/[-+]/)[0].split(".").map(n => parseInt(n, 10) || 0);
}

/** >0 se `a` é mais nova que `b`. Compara número a número — "1.10.0" é mais nova que "1.9.0". */
export function compararVersoes(a: string, b: string): number {
  const pa = partesDaVersao(a), pb = partesDaVersao(b);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const d = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (d) return d;
  }
  return 0;
}

// ── estado ───────────────────────────────────────────────────────────────────

export function estadoAtualizacao(): EstadoAtualizacao {
  return { ...estado };
}

export function aoMudarAtualizacao(cb: (e: EstadoAtualizacao) => void): () => void {
  ouvintes.add(cb);
  return () => ouvintes.delete(cb);
}

function mudar(patch: Partial<EstadoAtualizacao>): void {
  estado = { ...estado, ...patch };
  for (const cb of ouvintes) { try { cb(estadoAtualizacao()); } catch { /* ouvinte quebrado não derruba os outros */ } }
}

// ── o que o celular já tem (27/11) ──────────────────────────────────────────

/**
 * 27/11 (o dono pediu o ELYSIUM mais leve): o APK do celular (~165 MB) ficava guardado para sempre,
 * porque o PC não sabia a versão instalada lá. Agora o celular diz a versão dele no `update.status`;
 * se ele já tem a da release, o APK nem é baixado (ou é apagado). Versão nova → baixa de novo.
 */
type VersaoCelular = { versao: string; versionCode?: number };
let versaoDoCelular: VersaoCelular | null | undefined;
function arquivoDoCelular(): string { return path.join(app.getPath("userData"), "versao-do-celular.json"); }
function lerVersaoDoCelular(): VersaoCelular | null {
  if (versaoDoCelular !== undefined) return versaoDoCelular;
  try { versaoDoCelular = JSON.parse(fs.readFileSync(arquivoDoCelular(), "utf8")) as VersaoCelular; } catch { versaoDoCelular = null; }
  return versaoDoCelular;
}

/** O celular já tem esta release (mesma versão com versionCode igual ou maior, ou versão mais nova)? Pura. */
export function celularJaTem(release: { versao: string; versionCode?: number }, cel: VersaoCelular | null): boolean {
  if (!cel?.versao) return false;
  const c = compararVersoes(release.versao, cel.versao);
  if (c !== 0) return c < 0;
  return release.versionCode === undefined || (cel.versionCode ?? 0) >= release.versionCode;
}

/** O celular contou a versão nativa dele: guarda e, se o APK guardado é o que ele já tem, apaga. */
export function registrarVersaoDoCelular(v: VersaoCelular): void {
  if (!/^\d+\.\d+\.\d+/.test(v.versao)) return;
  const antes = lerVersaoDoCelular();
  versaoDoCelular = { versao: v.versao, ...(Number.isFinite(v.versionCode) ? { versionCode: v.versionCode } : {}) };
  if (antes?.versao !== versaoDoCelular.versao || antes?.versionCode !== versaoDoCelular.versionCode) {
    try { fs.writeFileSync(arquivoDoCelular(), JSON.stringify(versaoDoCelular)); } catch { /* fica na memória */ }
  }
  const c = estado.celular;
  if (c && celularJaTem(c, versaoDoCelular) && !baixando) {
    try { fs.rmSync(c.arquivo, { force: true }); } catch { /* em uso: fica para a próxima */ }
    if (c.pronto) mudar({ celular: { ...c, pronto: false, progresso: 0 } });
  }
}

/**
 * 27/11: o instalador NSIS copia a si mesmo (~110 MB) para `%LOCALAPPDATA%\elysium-updater` a cada
 * instalação. O ELYSIUM não usa essa cópia (a atualização é a própria, com o instalador baixado e
 * conferido); depois que a versão nova abriu, ela sai.
 */
export function limparInstaladorCopiado(): void {
  if (!app.isPackaged || !process.env.LOCALAPPDATA) return;
  const p = path.join(process.env.LOCALAPPDATA, "elysium-updater", "installer.exe");
  try { if (fs.existsSync(p)) { fs.rmSync(p, { force: true }); console.log("[atualizacao] cópia do instalador apagada (elysium-updater)"); } } catch { /* em uso: fica para a próxima */ }
}

function pasta(): string {
  const p = path.join(app.getPath("userData"), "atualizacoes");
  fs.mkdirSync(p, { recursive: true });
  return p;
}

// ── token ────────────────────────────────────────────────────────────────────

function lerTokenDoGh(): Promise<string> {
  // Cache de 1 h: o `gh` leva ~300 ms para responder e o token dele não muda sozinho.
  if (tokenDoGh && Date.now() - tokenDoGh.em < 60 * 60 * 1000) return Promise.resolve(tokenDoGh.valor);
  const candidatos = ["gh", path.join(process.env["ProgramFiles"] ?? "C:\\Program Files", "GitHub CLI", "gh.exe")];
  const tentar = (i: number): Promise<string> => new Promise(resolve => {
    if (i >= candidatos.length) { resolve(""); return; }
    execFile(candidatos[i], ["auth", "token"], { timeout: 5000, windowsHide: true }, (err, out) => {
      const t = String(out ?? "").trim();
      if (err || !t) { resolve(tentar(i + 1)); return; }
      tokenDoGh = { valor: t, em: Date.now() };
      resolve(t);
    });
  });
  return tentar(0);
}

async function token(): Promise<string> {
  return getGithubToken() || await lerTokenDoGh();
}

// ── GitHub ───────────────────────────────────────────────────────────────────

const LIMITE = "o GitHub pediu para esperar um pouco; tento de novo mais tarde";
/** Sem token, 404: o repositório não existe ou é privado. */
class SemAcesso extends Error {}

/** Uma consulta à API, com token se houver. Sem ele cabem 60 por hora: passou disso é só esperar. */
async function pedir(caminho: string, tk: string, prazoMs: number, opcoes: { accept?: string; redirect?: RequestRedirect } = {}): Promise<Response> {
  const r = await fetch(`https://api.github.com/repos/${DONO}/${caminho}`, {
    headers: { ...(tk ? { Authorization: `Bearer ${tk}` } : {}), Accept: opcoes.accept ?? "application/vnd.github+json", "User-Agent": "ELYSIUM", "X-GitHub-Api-Version": "2022-11-28" },
    redirect: opcoes.redirect,
    signal: AbortSignal.timeout(prazoMs),
  });
  if (r.status === 429 || (r.status === 403 && (!tk || r.headers.get("x-ratelimit-remaining") === "0"))) throw new Error(LIMITE);
  return r;
}

/**
 * A release de MAIOR versão (07/10). O `releases/latest` é a que o GitHub marcou como mais
 * recente, e isso nem sempre bate com a maior tag (uma republicação antiga mexe na marca).
 * E 404 aqui não é "sem release": num repositório privado é o token sem acesso a ele — antes
 * virava "nenhuma versão nova" em silêncio.
 */
export function maiorRelease(rels: ReleaseGitHub[]): ReleaseGitHub | null {
  let melhor: ReleaseGitHub | null = null;
  for (const r of rels) {
    if (r.draft || r.prerelease) continue;
    if (!melhor || compararVersoes(r.tag_name, melhor.tag_name) > 0) melhor = r;
  }
  return melhor;
}

async function ultimaRelease(repo: string, tk: string): Promise<ReleaseGitHub | null> {
  const r = await pedir(`${repo}/releases?per_page=20`, tk, 15000);
  if (r.status === 404 && !tk) throw new SemAcesso(`o repositório ${repo} não existe ou é privado (404)`);
  if (r.status === 404) throw new Error(`o token do GitHub não enxerga o repositório ${repo} (404)`);
  if (r.status === 401) throw new Error("o token do GitHub foi recusado (401)");
  if (!r.ok) throw new Error(`GitHub respondeu ${r.status}`);
  return maiorRelease(await r.json() as ReleaseGitHub[]);
}

/**
 * Baixa um asset de release. A API responde 302 para um endereço assinado do
 * armazenamento do GitHub; o redirecionamento é seguido À MÃO para não mandar o token para
 * outro domínio (o armazenamento recusa pedido com dois tipos de autenticação).
 * Confere o SHA-256 contra o `digest` que o GitHub publica para cada asset.
 */
async function baixarAsset(repo: string, asset: AssetGitHub, destino: string, tk: string, aoProgresso: (p: number) => void): Promise<void> {
  const disco = await fs.promises.statfs(path.dirname(destino)).catch(() => null);
  const livre = disco ? disco.bavail * disco.bsize : Infinity;
  if (livre < asset.size + FOLGA_NO_DISCO) throw new Error(`pouco espaço no disco (${(livre / 1024 ** 3).toFixed(1).replace(".", ",")} GB livres)`);

  let vigia: { parar: AbortController; rearmar: () => void; fim: () => void } | null = null;
  let r = await pedir(`${repo}/releases/assets/${asset.id}`, tk, 20000, { accept: "application/octet-stream", redirect: "manual" });
  if (r.status >= 300 && r.status < 400) {
    const onde = r.headers.get("location");
    if (!onde) throw new Error("redirecionamento sem destino");
    // 🔴 07/10: sem prazo aqui, um download parado deixava `baixando` em true para sempre e
    // nenhuma verificação seguinte baixava nada até reiniciar o app. O prazo é de INATIVIDADE
    // (60 s sem bytes), não do download inteiro — 115 MB numa rede lenta passam do minuto.
    const parar = new AbortController();
    let parado: NodeJS.Timeout = setTimeout(() => parar.abort(), 60_000);
    r = await fetch(onde, { headers: { "User-Agent": "ELYSIUM" }, signal: parar.signal });
    vigia = { parar, rearmar: () => { clearTimeout(parado); parado = setTimeout(() => parar.abort(), 60_000); }, fim: () => clearTimeout(parado) };
  }
  if (!r.ok || !r.body) { vigia?.fim(); throw new Error(`download respondeu ${r.status}`); }

  const temp = `${destino}.parcial`;
  const hash = crypto.createHash("sha256");
  let lidos = 0, ultimoAviso = 0;
  try {
    // 25/12: `pipeline` porque o erro também vem do disco. Cheio, ele deixava a escrita esperando
    // para sempre, com `baixando` ligado: nenhuma versão nova baixava até reiniciar o app.
    await pipeline(Readable.fromWeb(r.body as never), async function* (pedacos: AsyncIterable<Buffer>) {
      for await (const b of pedacos) {
        vigia?.rearmar();
        hash.update(b);
        lidos += b.length;
        // Avisa no máximo a cada 1% — o renderer não precisa de um evento por pacote TCP.
        const p = asset.size ? lidos / asset.size : 0;
        if (p - ultimoAviso >= 0.01) { ultimoAviso = p; aoProgresso(Math.min(p, 0.99)); }
        yield b;
      }
    }, fs.createWriteStream(temp));
  } catch (e) {
    fs.rmSync(temp, { force: true });
    throw e;
  } finally {
    vigia?.fim();
  }

  if (asset.size && lidos !== asset.size) {
    fs.rmSync(temp, { force: true });
    throw new Error(`download incompleto (${lidos} de ${asset.size} bytes)`);
  }
  const esperado = asset.digest?.startsWith("sha256:") ? asset.digest.slice(7) : "";
  const obtido = hash.digest("hex");
  if (esperado && esperado.toLowerCase() !== obtido) {
    fs.rmSync(temp, { force: true });
    throw new Error(NAO_CONFERE);
  }
  fs.renameSync(temp, destino);
}

// ── ciclo ────────────────────────────────────────────────────────────────────

/** "…\nversionCode 20" no fim das notas → 20. Pura. */
export function versionCodeDasNotas(notas: string): number | undefined {
  const m = /versionCode (\d+)/.exec(notas);
  return m ? parseInt(m[1], 10) : undefined;
}

function pacoteDe(rel: ReleaseGitHub, asset: AssetGitHub): Pacote {
  const arquivo = path.join(pasta(), path.basename(asset.name));
  const pronto = fs.existsSync(arquivo) && fs.statSync(arquivo).size === asset.size;
  return {
    versionCode: /\.apk$/i.test(asset.name) ? versionCodeDasNotas(rel.body ?? "") : undefined,
    versao: rel.tag_name.replace(/^v/i, ""),
    notas: (rel.body ?? "").trim().slice(0, 2000),
    publicadaEm: rel.published_at,
    arquivo,
    tamanho: asset.size,
    progresso: pronto ? 1 : 0,
    pronto,
  };
}

/** Apaga o que sobrou de versões antigas — 80 MB + 110 MB por release não podem acumular. */
function limparAntigos(manter: string[]): void {
  let arquivos: string[] = [];
  try { arquivos = fs.readdirSync(pasta()); } catch { return; /* pasta sumiu: nada a limpar */ }
  // Um por um (07/10): o APK velho em uso pelo celular (sendo baixado) fica travado no
  // Windows, e um único try em volta do laço parava a limpeza inteira ali.
  for (const f of arquivos) {
    const p = path.join(pasta(), f);
    if (manter.includes(p)) continue;
    try { fs.rmSync(p, { force: true }); } catch { /* em uso: fica para a próxima */ }
  }
}

/**
 * Versões cujo instalador veio SEM a assinatura deste PC (07/10). Antes o arquivo era
 * apagado e a verificação seguinte (6 h depois) baixava de novo, para sempre.
 */
const rejeitadas = new Set<string>();

let baixando = false;

let deNovo: NodeJS.Timeout | null = null;
let vezesDeNovo = 0;
function tentarDeNovo(): void {
  if (!timer || deNovo || vezesDeNovo >= MAX_DE_NOVO) return;
  vezesDeNovo++;
  // Com outro download rodando, a verificação não baixa nada: espera ele acabar, sem gastar a vez.
  const tentar = () => {
    if (baixando) { deNovo = setTimeout(tentar, DE_NOVO_MS); return; }
    deNovo = null;
    void verificarAtualizacoes();
  };
  deNovo = setTimeout(tentar, DE_NOVO_MS);
}

async function baixarPendentes(tk: string, assetPc?: AssetGitHub, assetCel?: AssetGitHub): Promise<void> {
  baixando = true;
  const falhou = (oque: string, e: unknown) => {
    const msg = e instanceof Error ? e.message : String(e);
    console.warn(`[atualizacao] download do ${oque} falhou:`, msg);
    mudar({ erro: `download do ${oque}: ${msg}` });
    // O arquivo publicado está errado: baixar 100 MB de novo daqui a pouco daria no mesmo.
    if (msg !== NAO_CONFERE) tentarDeNovo();
  };
  try {
    // Cada um no seu try (07/10): o .exe falhando não impede mais o APK do celular.
    const d = estado.desktop;
    if (d && !d.pronto && assetPc && !rejeitadas.has(d.versao)) {
      try {
        await baixarAsset(REPO_DESKTOP, assetPc, d.arquivo, tk, p => { if (estado.desktop?.versao === d.versao) mudar({ desktop: { ...estado.desktop, progresso: p } }); });
        // "Pronto" só se ainda é a MESMA versão: uma verificação no meio do download pode ter
        // trocado o pacote, e marcar o novo como pronto apontava para um arquivo que não existe.
        if (estado.desktop?.versao === d.versao) {
          mudar({ desktop: { ...estado.desktop, progresso: 1, pronto: true } });
          // Sem assinatura: some do disco e o APK do celular segue sendo baixado.
          if (!app.isPackaged || (await conferirAssinatura(estado.desktop!))) console.log(`[atualizacao] ELYSIUM ${d.versao} baixado.`);
        }
      } catch (e) { falhou("ELYSIUM", e); }
    }
    const c = estado.celular;
    if (c && !c.pronto && assetCel) {
      try {
        await baixarAsset(REPO_CELULAR, assetCel, c.arquivo, tk, p => { if (estado.celular?.versao === c.versao) mudar({ celular: { ...estado.celular, progresso: p } }); });
        if (estado.celular?.versao === c.versao) {
          mudar({ celular: { ...estado.celular, progresso: 1, pronto: true } });
          console.log(`[atualizacao] ELYSIUM-M ${c.versao} guardado para o celular.`);
        }
      } catch (e) { falhou("ELYSIUM-M", e); }
    }
  } finally { baixando = false; }
}

/** Espera o download em curso acabar (para quem precisa do arquivo pronto, como um teste). */
export async function aguardarDownloads(prazoMs = 10 * 60 * 1000): Promise<void> {
  const limite = Date.now() + prazoMs;
  while (baixando && Date.now() < limite) await new Promise(r => setTimeout(r, 500));
}

export async function verificarAtualizacoes(): Promise<EstadoAtualizacao> {
  if (estado.verificando) return estadoAtualizacao();
  mudar({ verificando: true, erro: undefined });
  try {
    const tk = await token();

    // Cada repositório por si (07/10): o token sem acesso a um deles não pode esconder o outro.
    const erros: string[] = [];
    // Repositório que FALHOU (rede, 404) é diferente de "sem release": o pacote que já estava
    // baixado dele fica — antes ele sumia do estado e o `limparAntigos` apagava o arquivo.
    const falhou = new Set<string>();
    let semAcesso = false;
    const pegar = (repo: string) => ultimaRelease(repo, tk).catch((e: unknown) => { if (e instanceof SemAcesso && repo === REPO_DESKTOP) semAcesso = true; erros.push(e instanceof Error ? e.message : String(e)); falhou.add(repo); return null; });
    const [relPc, relCel] = await Promise.all([pegar(REPO_DESKTOP), pegar(REPO_CELULAR)]);
    mudar({ semToken: semAcesso });
    // Com o PC acabando de ligar, o `gh` pode só ter demorado a responder.
    if (semAcesso && erros.length === 2) { mudar({ verificadoEm: Date.now() }); tentarDeNovo(); return estadoAtualizacao(); }
    if (erros.length === 2) throw new Error(erros[0]);
    if (erros.length) tentarDeNovo();
    const assetPc = relPc?.assets.find(a => /\.exe$/i.test(a.name));
    const assetCel = relCel?.assets.find(a => /\.apk$/i.test(a.name));

    // Só interessa o instalador se for MAIS NOVO que o que está rodando.
    const desktop = falhou.has(REPO_DESKTOP) ? estado.desktop : relPc && assetPc && compararVersoes(relPc.tag_name, estado.atual) > 0 ? pacoteDe(relPc, assetPc) : undefined;
    // O APK é guardado enquanto o celular não tem essa versão (27/11: ele conta a dele no update.status).
    const celular = falhou.has(REPO_CELULAR) ? estado.celular : relCel && assetCel ? pacoteDe(relCel, assetCel) : undefined;
    const celularEmDia = !!celular && celularJaTem(celular, lerVersaoDoCelular());
    // Durante um download, o estado de quem está baixando fica como está: recriar o pacote
    // zeraria a barra até o próximo aviso de progresso.
    mudar({
      desktop: baixando && desktop && estado.desktop?.versao === desktop.versao ? estado.desktop : desktop,
      celular: baixando && celular && estado.celular?.versao === celular.versao ? estado.celular : celular,
      verificadoEm: Date.now(),
      erro: erros[0],
    });
    // Nunca com download em curso: o `.parcial` que está sendo escrito não está na lista de
    // quem fica, e seria apagado debaixo do próprio download.
    if (!baixando) {
      limparAntigos([desktop?.arquivo, celularEmDia ? undefined : celular?.arquivo].filter((x): x is string => !!x));
      if (celularEmDia && estado.celular?.pronto) mudar({ celular: { ...estado.celular, pronto: false, progresso: 0 } });
      // Em segundo plano: quem pediu a verificação (a tela, o celular) recebe a resposta na
      // hora e acompanha o progresso pelos eventos — esperar 80 + 115 MB aqui estourava o
      // prazo do celular e deixava a tela em "Procurando…" durante o download inteiro.
      void baixarPendentes(tk, assetPc, celularEmDia ? undefined : assetCel);
    }
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    console.warn("[atualizacao] falhou:", msg);
    mudar({ erro: msg, verificadoEm: Date.now() });
    tentarDeNovo();
  } finally {
    mudar({ verificando: false });
  }
  return estadoAtualizacao();
}

/**
 * Roda o instalador em silêncio e fecha o app. `--updated` faz o NSIS tratar como
 * atualização (sem perguntar pasta, mesma instalação de antes) e `--force-run` o faz abrir o
 * ELYSIUM de novo ao terminar. O instalador espera o app sair antes de copiar os arquivos.
 */
// ── Assinatura (bloco 115) ───────────────────────────────────────────────────
//
// O SHA-256 confere o download contra o próprio GitHub — protege de arquivo corrompido, não
// de uma release maliciosa: quem publicasse no repositório rodaria código aqui, de
// madrugada. Desde a 1.6.0 o instalador sai assinado pelo certificado que mora SÓ neste PC
// (`CN=ELYSIUM (o dono)`, em Cert:\CurrentUser\My; backup no scripts/backup-chaves.ps1), e o
// atualizador só roda o que tiver essa assinatura.
//
// Autoassinado, então o Windows responde "UnknownError" (a raiz não é confiada) e não
// "Valid" — e isso basta: o que importa é QUEM assinou (a impressão digital fixada abaixo) e
// que o arquivo não mudou depois (mudou = "HashMismatch", outro estado). Não se instala a
// raiz nas lojas de confiança do Windows de propósito: é configuração de segurança do
// sistema, e o pino da impressão digital já resolve.
//
// Lista, não constante única: se um dia a chave for trocada, a versão que troca aceita as
// duas até todo PC ter passado por ela.

export const ASSINATURAS_ACEITAS = ["D4D614A814BE2294CCF4328C3EA78C2E7CCCA08C"];

/** Pura, para teste. */
export function assinaturaConfere(status: string, impressao: string, aceitas: string[] = ASSINATURAS_ACEITAS): boolean {
  return (status === "Valid" || status === "UnknownError") && aceitas.includes(impressao.trim().toUpperCase());
}

function lerAssinatura(arquivo: string): Promise<{ status: string; impressao: string; versao: string }> {
  // O caminho vai em $env:NX_ARQUIVO (bloco 198), nunca no texto do script.
  const script = `$s = Get-AuthenticodeSignature -LiteralPath $env:NX_ARQUIVO; "$($s.Status)|$($s.SignerCertificate.Thumbprint)|$((Get-Item -LiteralPath $env:NX_ARQUIVO).VersionInfo.ProductVersion)"`;
  return rodarPs(script, { NX_ARQUIVO: arquivo }, { timeoutMs: 30_000 }).then((r) => {
    if (r.codigo !== 0) return { status: "erro", impressao: "", versao: "" };
    const [status = "", impressao = "", versao = ""] = r.saida.trim().split("|");
    return { status, impressao, versao };
  });
}

/** O instalador baixado tem a assinatura deste PC e é o da versão anunciada? Se não, some do disco. */
async function conferirAssinatura(d: Pacote): Promise<boolean> {
  const a = await lerAssinatura(d.arquivo);
  const assinado = assinaturaConfere(a.status, a.impressao);
  if (assinado && instaladorEhDaEtiqueta(a.versao, d.versao)) return true;
  // Falha do PowerShell ("erro") não é assinatura errada: não rejeita a versão, tenta de novo.
  if (a.status !== "erro") rejeitadas.add(d.versao);
  const motivo = assinado ? `veio com o instalador de outra versão (${a.versao || "sem número"})` : "não tem a assinatura do ELYSIUM";
  console.error(`[atualizacao] a ${d.versao} ${motivo} (status ${a.status}, ${a.impressao || "sem certificado"}); apagando e não instalando.`);
  try { fs.rmSync(d.arquivo, { force: true }); } catch { /* segue */ }
  mudar({ desktop: { ...d, pronto: false, progresso: 0 }, erro: `a versão ${d.versao} ${motivo}: não instalei` });
  return false;
}

let instalando: Promise<{ ok: boolean; mensagem: string }> | null = null;
/** 25/12: o botão, o celular e o "instalar sozinho" podem chegar juntos; o instalador abre uma vez só. */
export function instalarAtualizacaoDesktop(): Promise<{ ok: boolean; mensagem: string }> {
  if (instalando) return instalando;
  let abriu = false;
  instalando = instalar().then((r) => { abriu = r.ok; return r; }).finally(() => { if (!abriu) instalando = null; });
  return instalando;
}

async function instalar(): Promise<{ ok: boolean; mensagem: string }> {
  const d = estado.desktop;
  if (!d?.pronto || !fs.existsSync(d.arquivo)) return { ok: false, mensagem: "Nenhuma atualização baixada." };
  if (!app.isPackaged) return { ok: false, mensagem: "Em desenvolvimento o instalador não roda — ele substituiria a versão instalada." };
  // Ponto único de passagem: botão, celular e madrugada chegam todos aqui.
  if (!(await conferirAssinatura(d))) return { ok: false, mensagem: `A versão ${d.versao} não passou na conferência do ELYSIUM; não instalei.` };
  // As notas vão junto para a versão nova mostrar na Início ao abrir.
  gravarNovidades({ ...lerNovidades(), notas: { versao: d.versao, texto: d.notas } });
  // Só fecha o app quando o instalador DE FATO abriu (07/10). Antes o `setTimeout(sair)`
  // rodava de qualquer jeito: se o spawn falhasse, o ELYSIUM fechava e não voltava — e o
  // celular perdia o PC até alguém abrir o app na mão.
  const abriu = await new Promise<boolean>((resolve) => {
    let filho: ReturnType<typeof spawn>;
    try { filho = spawn(d.arquivo, ["/S", "--updated", "--force-run"], { detached: true, stdio: "ignore", windowsHide: true }); }
    catch { resolve(false); return; }
    filho.once("spawn", () => { filho.unref(); resolve(true); });
    filho.once("error", (e) => { console.error("[atualizacao] o instalador não abriu:", e.message); resolve(false); });
  });
  if (!abriu) {
    mudar({ erro: `o instalador da ${d.versao} não abriu` });
    return { ok: false, mensagem: `O instalador da versão ${d.versao} não abriu; o ELYSIUM continua na ${estado.atual}.` };
  }
  console.log(`[atualizacao] instalando ${d.versao}; o app fecha agora e volta sozinho.`);
  setTimeout(sair, 400);
  return { ok: true, mensagem: `Instalando a versão ${d.versao}. O ELYSIUM volta em alguns segundos.` };
}

// ── Novidades ────────────────────────────────────────────────────────────────
//
// Depois de atualizar, a Início mostra UMA vez o que mudou. As notas são guardadas na hora
// de instalar (o instalador baixado já as tinha); se a versão chegou por instalação manual,
// vêm da release da própria tag. Fora da pasta `atualizacoes/`, que é limpa a cada verificação.

interface RegistroNovidades {
  vista?: string;
  notas?: { versao: string; texto: string };
  /** A versão que rodou por último, e a de antes dela — para juntar as notas de versões puladas. */
  rodando?: string;
  /** A versão que já tentou se instalar sozinha: uma vez só, para uma cópia fora do lugar não repetir sem fim. */
  tentou?: string;
  anterior?: string;
}

/**
 * As notas de todas as versões depois de `desde` até `atual`, da mais nova para a mais
 * velha. Quem pula versões (a madrugada pode ir da 1.5.2 direto para a 1.5.4) vê o que
 * mudou em cada uma, não só na última. Pura, para teste.
 */
export function juntarNotas(releases: { tag_name: string; body?: string | null }[], desde: string, atual: string): string {
  const escolhidas = releases
    .filter(r => compararVersoes(r.tag_name, desde) > 0 && compararVersoes(r.tag_name, atual) <= 0 && (r.body ?? "").trim())
    .sort((a, b) => compararVersoes(b.tag_name, a.tag_name));
  if (escolhidas.length <= 1) return (escolhidas[0]?.body ?? "").trim();
  return escolhidas.map(r => `${r.tag_name.replace(/^v/i, "")}: ${(r.body ?? "").trim()}`).join("\n\n");
}

function arquivoNovidades(): string {
  return path.join(app.getPath("userData"), "novidades.json");
}

function lerNovidades(): RegistroNovidades {
  try { return JSON.parse(fs.readFileSync(arquivoNovidades(), "utf8")) as RegistroNovidades; } catch { return {}; }
}

function gravarNovidades(r: RegistroNovidades): void {
  try { fs.writeFileSync(arquivoNovidades(), JSON.stringify(r)); } catch { /* só não lembra */ }
}

export async function novidadesPendentes(): Promise<{ versao: string; notas: string } | null> {
  const atual = app.getVersion();
  let r = lerNovidades();
  if (r.rodando !== atual) {
    r = { ...r, anterior: r.rodando, rodando: atual };
    gravarNovidades(r);
  }
  if (r.vista === atual) return null;

  // Pulou versões? Junta as notas de todas desde a última vista (ou a última que rodou).
  const desde = r.vista && compararVersoes(r.vista, atual) < 0 ? r.vista : r.anterior;
  if (desde && compararVersoes(atual, desde) > 0) {
    try {
      const resp = await pedir(`${REPO_DESKTOP}/releases?per_page=30`, await token(), 15000);
      if (resp.ok) {
        const texto = juntarNotas((await resp.json()) as ReleaseGitHub[], desde, atual);
        if (texto) return { versao: atual, notas: texto };
      }
    } catch { /* cai na nota só desta versão */ }
  }

  if (r.notas?.versao === atual && r.notas.texto.trim()) return { versao: atual, notas: r.notas.texto };
  try {
    const resp = await pedir(`${REPO_DESKTOP}/releases/tags/v${atual}`, await token(), 15000);
    if (!resp.ok) return null;
    const texto = String(((await resp.json()) as ReleaseGitHub).body ?? "").trim();
    if (!texto) return null;
    gravarNovidades({ ...r, notas: { versao: atual, texto } });
    return { versao: atual, notas: texto };
  } catch { return null; }
}

export function marcarNovidadesVistas(): void {
  gravarNovidades({ ...lerNovidades(), vista: app.getVersion() });
}

/**
 * As seções das notas da release (08/10): "## Novidades" e "## Para testar" viram o card
 * ELYSIUM do Hoje — o que veio e o que conferir. Notas antigas (sem seções) viram só
 * novidades: cada linha de lista (ou cada parágrafo) é um item. Pura, para teste.
 */
export function secoesDasNotas(texto: string): { novidades: string[]; paraTestar: string[] } {
  const itensDe = (bloco: string) => bloco
    .split("\n")
    .map(l => l.replace(/^\s*(?:[-*•]|\d+[.)])\s+/, "").replace(/^\s*\[[ xX]\]\s*/, "").trim())
    .filter(l => l && !/^#/.test(l) && !/^versionCode \d+$/.test(l));
  const secao = (nome: RegExp) => {
    const m = new RegExp(`^#{1,3}\\s*${nome.source}[^\\n]*\\n([\\s\\S]*?)(?=^#{1,3}\\s|$(?![\\s\\S]))`, "im").exec(texto);
    return m ? itensDe(m[1]) : null;
  };
  const novidades = secao(/novidades/);
  const paraTestar = secao(/para testar/) ?? [];
  return { novidades: (novidades ?? itensDe(texto)).slice(0, 12), paraTestar: paraTestar.slice(0, 12) };
}

let cacheNotasAtuais: { versao: string; texto: string } | null = null;
/** As notas da versão que está rodando: as guardadas na instalação, senão as da release. */
export async function notasDaVersaoAtual(): Promise<{ versao: string; texto: string }> {
  const atual = app.getVersion();
  if (cacheNotasAtuais?.versao === atual) return cacheNotasAtuais;
  const r = lerNovidades();
  if (r.notas?.versao === atual && r.notas.texto.trim()) return (cacheNotasAtuais = { versao: atual, texto: r.notas.texto });
  try {
    const resp = await pedir(`${REPO_DESKTOP}/releases/tags/v${atual}`, await token(), 10000);
    if (resp.ok) {
      const texto = String(((await resp.json()) as ReleaseGitHub).body ?? "").trim();
      if (texto) return (cacheNotasAtuais = { versao: atual, texto });
    }
  } catch { /* sem rede: sem novidades no card */ }
  return { versao: atual, texto: "" };
}

// ── De madrugada ─────────────────────────────────────────────────────────────
//
// O botão "instalar" quase nunca é clicado: o app vive na bandeja e a versão nova ficava
// baixada esperando. Com `atualizarDeMadrugada` (padrão ligado), ela instala sozinha — só com
// o PC parado há 15 min e o ELYSIUM sem ouvir, pensar ou falar. Instalar fecha o app por uns
// segundos.
// 15/12: a 2.78 baixou às 06:00 e o dono testou às 10 h na 2.77 (só instalava entre 3 e 5 h).
// Agora vale qualquer hora com o PC parado, sem jogo e sem pedido do celular nos últimos 5 min
// (o PC parado não quer dizer que ninguém está usando: o dono pode estar falando pelo celular).
// 16/12 (o dono: "sempre instala a atualização no PC quando tiver disponível. Baixa e instala"):
// instala assim que termina de baixar — sem esperar o PC parado. Só espera o jogo acabar, a Ely
// terminar de ouvir/pensar/falar e 1 min sem pedido (não corta um comando no meio).

const PEDIDO_QUIETO_MS = 60_000;

/** A hora de instalar sozinho. Pura, para teste. */
export function horaDeInstalarSozinho(appOcupado: boolean, msDesdeUltimoPedido: number): boolean {
  return !appOcupado && msDesdeUltimoPedido >= PEDIDO_QUIETO_MS;
}

let ultimoPedidoEm = 0;
/** Chamado a cada pedido (do celular ou do PC): adia a instalação automática. */
export function marcarPedido(agora = Date.now()): void { ultimoPedidoEm = agora; }

let ocupado: () => boolean = () => false;
let timerMadrugada: NodeJS.Timeout | null = null;

async function conferirMadrugada(): Promise<void> {
  try {
    if (!estado.desktop?.pronto || !app.isPackaged || getConfig().atualizarDeMadrugada === false) return;
    if (!horaDeInstalarSozinho(ocupado(), Date.now() - ultimoPedidoEm)) return;
    if (await emJogo()) return;
    const r = lerNovidades(), { versao } = estado.desktop;
    if (r.tentou === versao) return;
    gravarNovidades({ ...r, tentou: versao });
    console.log("[atualizacao] versão nova baixada: instalando sozinho.");
    void instalarAtualizacaoDesktop();
  } catch (e) { console.warn("[atualizacao] instalar sozinho falhou:", e); }
}

export function iniciarAtualizacoes(opcoes: { sair: () => void; ocupado?: () => boolean }): void {
  sair = opcoes.sair;
  if (opcoes.ocupado) ocupado = opcoes.ocupado;
  estado = { atual: app.getVersion(), verificando: false };
  if (timer) return;
  setTimeout(() => { void verificarAtualizacoes(); }, PRIMEIRA_VERIFICACAO_MS);
  timer = setInterval(() => { vezesDeNovo = 0; void verificarAtualizacoes(); }, INTERVALO_MS);
  timerMadrugada = setInterval(() => { void conferirMadrugada(); }, 60 * 1000);
}
