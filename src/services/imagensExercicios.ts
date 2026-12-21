import { app } from "electron";
import * as fs from "node:fs";
import * as path from "node:path";
import { CATALOGO } from "./catalogoExercicios";

/**
 * 20/12 — as imagens dos exercícios (uma por id do catálogo) moram na pasta do app, `exercicios/`.
 * Entram pelo RPC `academia.guardarImagem` (o próprio app grava) e saem pelo `academia.imagem`, para
 * o dashboard e o celular. Sem imagem, a tela mostra o mapa dos músculos.
 */

const MIMES: Record<string, string> = { png: "image/png", jpg: "image/jpeg", webp: "image/webp" };
const pasta = () => path.join(app.getPath("userData"), "exercicios");
const idValido = (id: string) => CATALOGO.some((e) => e.id === id);

function arquivoDe(id: string): { arq: string; mime: string } | null {
  if (!idValido(id)) return null;
  for (const [ext, mime] of Object.entries(MIMES)) {
    const arq = path.join(pasta(), `${id}.${ext}`);
    if (fs.existsSync(arq)) return { arq, mime };
  }
  return null;
}

export function temImagem(id: string): boolean {
  return !!arquivoDe(id);
}

export function lerImagem(id: string): { mime: string; base64: string } | null {
  const a = arquivoDe(id);
  return a ? { mime: a.mime, base64: fs.readFileSync(a.arq).toString("base64") } : null;
}

/** Troca a imagem do exercício (apaga a de outra extensão, se houver). */
export function guardarImagem(id: string, mime: string, base64: string): void {
  if (!idValido(id)) throw new Error("exercício fora do catálogo");
  const ext = Object.entries(MIMES).find(([, m]) => m === mime)?.[0];
  if (!ext) throw new Error("só PNG, JPG ou WebP");
  const dados = Buffer.from(base64, "base64");
  if (!dados.length || dados.length > 3_000_000) throw new Error("imagem vazia ou grande demais (até 3 MB)");
  fs.mkdirSync(pasta(), { recursive: true });
  for (const e of Object.keys(MIMES)) fs.rmSync(path.join(pasta(), `${id}.${e}`), { force: true });
  fs.writeFileSync(path.join(pasta(), `${id}.${ext}`), dados);
}
