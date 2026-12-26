import { execFile } from "node:child_process";
import * as fs from "node:fs";
import * as path from "node:path";
import { nomeSeguro } from "../../actions/createFile";
import { semSobrescrever } from "../../actions/writeText";
import { semAcento } from "../texto";
import type { PedidoDeArquivo } from "./arquivos";
import type { Atalho } from "./tipos";

/** Onde ficam as pastas do Windows ("desktop", "documents"…). */
export type Pastas = (chave: string) => string;
const COMUNS: Record<string, string> = { desktop: "a Área de Trabalho", documents: "Documentos", downloads: "Downloads", pictures: "Imagens", videos: "Vídeos", music: "Músicas" };
/** As que ele criou ou mexeu há pouco: "dentro dela" acha mesmo a que não está na Área de Trabalho. */
const recentes = new Map<string, string>();
const plano = (t: string): string => semAcento(t).replace(/[^a-z0-9]/g, "");
const lembrar = (caminho: string): void => { recentes.set(plano(path.basename(caminho)), caminho); if (recentes.size > 30) recentes.delete(recentes.keys().next().value!); };
const pastaLimpa = (nome: string): string => nome.replace(/[<>:"/\\|?*\x00-\x1f]/g, " ").replace(/\s+/g, " ").replace(/^[.\s]+|[.\s]+$/g, "").slice(0, 80);
const pronto = (fim: string, mexido?: Mexido): Atalho => ({ passos: [], fim, feito: fim.toLowerCase().replace(/\.$/, ""), ...(mexido ? { mexido } : {}) });

/** O que mudou no disco. Sem `de`, nasceu aqui: `vazio` se foi criado sem nada dentro. */
export interface Mexido { de?: string; para: string; vazio?: boolean }
/** Volta atrás: põe no lugar de antes, ou manda para a Lixeira o que ele mesmo criou. Nunca passa por cima de nada. */
export async function desfazerArquivo(m: Mexido, lixeira: (caminho: string) => Promise<unknown>): Promise<{ ok: boolean; texto: string }> {
  const nome = path.basename(m.para), nao = (texto: string) => ({ ok: false, texto });
  if (!fs.existsSync(m.para)) return nao(`não achei mais ${nome} onde eu tinha deixado`);
  try {
    if (!m.de) {
      const s = fs.statSync(m.para); if (m.vazio && (s.isDirectory() ? fs.readdirSync(m.para).length : s.size)) return nao(`deixei ${nome}, que já tem coisa dentro`);
      await lixeira(m.para); return { ok: true, texto: `mandei ${nome} para a Lixeira` };
    }
    if (fs.existsSync(m.de) && m.de.toLowerCase() !== m.para.toLowerCase()) return nao(`não mexi em ${nome}: já existe outro ${path.basename(m.de)} no lugar de antes`);
    fs.renameSync(m.para, m.de); recentes.delete(plano(nome)); lembrar(m.de);
    return { ok: true, texto: path.dirname(m.de) === path.dirname(m.para) ? `voltei o nome para ${path.basename(m.de)}` : `pus ${nome} de volta onde estava` };
  } catch { return nao(`não consegui mexer em ${nome}: ele deve estar aberto em algum programa`); }
}

/** O arquivo ou a pasta com esse nome, só nos lugares de sempre. `Downloads` só entra se ele citou. */
function achar(nome: string, tipo: "pasta" | "arquivo", onde: string, pastas: Pastas): string[] {
  const alvo = plano(nome), r = recentes.get(alvo), casa = onde ? lugar(onde, pastas) : null; if (onde && !casa) return [];
  const recente = !onde && r && fs.existsSync(r) && fs.statSync(r).isDirectory() === (tipo === "pasta") ? [r] : [];
  if (tipo === "pasta" && recente.length) return recente;
  const achados = (casa ? [casa] : [pastas("desktop"), pastas("documents")]).flatMap((d) => {
    let l: fs.Dirent[] = []; try { l = fs.readdirSync(d, { withFileTypes: true }); } catch { /* sem essa pasta */ }
    const certos = l.filter((e) => (tipo === "pasta" ? e.isDirectory() : e.isFile())), iguais = certos.filter((e) => plano(e.name) === alvo);
    return (iguais.length ? iguais : certos.filter((e) => tipo === "arquivo" && plano(path.parse(e.name).name) === alvo)).map((e) => path.join(d, e.name));
  });
  return achados.length ? achados : recente;
}
const lugar = (onde: string, pastas: Pastas): string | null => (COMUNS[onde] ? pastas(onde) : acharPasta(onde, pastas));
/** Uma pasta dele pelo nome, ou null se não existe ou há duas. */
export function acharPasta(nome: string, pastas: Pastas): string | null { const l = achar(nome, "pasta", "", pastas); return l.length === 1 ? l[0] : null; }

/** Faz o pedido. Nada é apagado nem sobrescrito: nome que já existe faz ele parar e dizer. */
export async function fazerArquivo(q: PedidoDeArquivo, pastas: Pastas): Promise<Atalho> {
  const em = (chave: string) => (COMUNS[chave] ? (chave === "desktop" ? "na Área de Trabalho" : `em ${COMUNS[chave]}`) : `na pasta ${chave}`);
  if (q.op === "criar") {
    const casa = lugar(q.onde, pastas); if (!casa) return pronto(`Não achei a pasta ${q.onde}. Diga onde ela fica, ou peça para eu criar primeiro.`);
    const nome = q.tipo === "pasta" ? pastaLimpa(q.nome) : nomeSeguro(q.nome); if (!nome) return pronto("Não entendi o nome. Diga de novo só o nome.");
    const alvo = path.join(casa, nome), ja = fs.existsSync(alvo);
    if (!ja) { if (q.tipo === "pasta") fs.mkdirSync(alvo); else fs.writeFileSync(alvo, "", { flag: "wx" }); }
    lembrar(alvo);
    const oque = q.tipo === "pasta" ? `a pasta ${nome}` : `o arquivo ${nome}`;
    return pronto(ja ? `${oque[0].toUpperCase()}${oque.slice(1)} já existia ${em(q.onde)}, então deixei como estava.` : `Criei ${oque} ${em(q.onde)}.`, ja ? undefined : { para: alvo, vazio: true });
  }
  const l = achar(q.de, q.op === "extrair" ? "arquivo" : q.tipo, q.onde, pastas), nada = `Não achei ${q.op !== "extrair" && q.tipo === "pasta" ? "a pasta" : "o arquivo"} ${q.de} ${q.onde ? em(q.onde) : "na Área de Trabalho nem em Documentos"}. Diga em que pasta está.`;
  if (!l.length) return pronto(nada);
  if (l.length > 1) return pronto(`Não mexi: achei ${l.length} com o nome ${q.de}. Diga se é o da Área de Trabalho ou o de Documentos.`);
  const de = l[0], nome = path.basename(de);
  if (q.op === "extrair") {
    const para = semSobrescrever(path.join(path.dirname(de), path.parse(de).name));
    fs.mkdirSync(para);
    try { await new Promise<void>((ok, nao) => execFile(path.join(process.env.SystemRoot ?? "C:\\Windows", "System32", "tar.exe"), ["-xf", de, "-C", para], { windowsHide: true, timeout: 120_000 }, (e) => (e ? nao(e) : ok()))); }
    catch { try { fs.rmdirSync(para); } catch { /* ficou coisa dentro: não apago */ } return pronto(`Não consegui abrir ${nome}: pode ter senha ou estar com defeito.`); }
    lembrar(para);
    return pronto(`Extraí ${nome} para a pasta ${path.basename(para)}, no mesmo lugar.`, { para });
  }
  const destino = q.op === "mover" ? lugar(q.para, pastas) : null;
  if (q.op === "mover" && !destino) return pronto(`Não achei a pasta ${q.para}. Quer que eu crie? Diga "cria uma pasta chamada ${q.para}".`);
  const limpo = q.op === "renomear" ? pastaLimpa(q.para) : "", ext = q.op === "renomear" && q.tipo === "arquivo" ? path.extname(de) : "";
  if (q.op === "renomear" && !limpo) return pronto("Não entendi o nome novo. Diga de novo só o nome.");
  // A extensão fica: trocar .pdf por outra coisa faz o arquivo parar de abrir.
  const para = destino ? path.join(destino, nome) : path.join(path.dirname(de), limpo.toLowerCase().endsWith(ext.toLowerCase()) ? limpo : `${limpo}${ext}`);
  if (para === de) return pronto(`${nome} já está ${destino ? em(q.para) : "com esse nome"}.`);
  if (`${para}${path.sep}`.startsWith(`${de}${path.sep}`)) return pronto("Não dá para pôr uma pasta dentro dela mesma.");
  if (fs.existsSync(para) && para.toLowerCase() !== de.toLowerCase()) return pronto(`Não mexi: já existe ${path.basename(para)} ${destino ? em(q.para) : "ali"}. Diga outro nome.`);
  try { fs.renameSync(de, para); } catch (e) { return pronto(`Não consegui mexer em ${nome}: ${(e as NodeJS.ErrnoException).code === "EXDEV" ? "a outra pasta fica em outro disco" : "ele deve estar aberto em algum programa. Feche e me peça de novo"}.`); }
  recentes.delete(plano(nome)); lembrar(para);
  return pronto(destino ? `Movi ${nome} para ${COMUNS[q.para] ?? `a pasta ${q.para}`}.` : `Mudei o nome de ${nome} para ${path.basename(para)}.`, { de, para });
}
