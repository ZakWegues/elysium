import * as fs from "node:fs";
import * as path from "node:path";
import { app, nativeImage } from "electron";
import type { Grade, Imagem } from "./grade";
import { Stockfish } from "./stockfish";

/** O Stockfish, se o dono o pôs na pasta de dados do app. */
export function motor(): Stockfish | null {
  const exe = path.join(app.getPath("userData"), "motores", "stockfish.exe");
  return fs.existsSync(exe) ? new Stockfish(exe) : null;
}

/** A foto em pixels, e o pedaço do tabuleiro ampliado para a IA ler. */
export function abrirFoto(jpg: string): Imagem {
  const i = nativeImage.createFromBuffer(Buffer.from(jpg, "base64")), { width, height } = i.getSize();
  return { w: width, h: height, px: i.toBitmap() };
}
/** Um pedaço da foto, ampliado. */
export function pedaco(im: Imagem, g: { x: number; y: number; w: number; h: number }): string {
  const x = Math.max(0, Math.round(g.x)), y = Math.max(0, Math.round(g.y));
  return nativeImage.createFromBitmap(Buffer.from(im.px), { width: im.w, height: im.h }).crop({ x, y, width: Math.min(im.w - x, Math.round(g.w)), height: Math.min(im.h - y, Math.round(g.h)) }).resize({ width: 1000 }).toJPEG(90).toString("base64");
}
const TRACOS = ["111101101101111", "010110010010111", "111001111100111", "111001111001111", "101101111001001", "111100111001111", "111100111101111", "111001001001001", "111101111101111", "111101111001111"];
/** Uma folha branca com as casas ampliadas, seis por linha, cada uma com o número em cima. */
export function folha(im: Imagem, g: Grade, casas: number[]): string {
  const L = 104, T = 36, V = 20, col = Math.min(6, casas.length), w = col * (L + V) + V, h = Math.ceil(casas.length / 6) * (L + T + V) + V, px = Buffer.alloc(w * h * 4, 255), cw = g.w / g.col, ch = g.h / g.lin;
  casas.forEach((c, i) => {
    const x0 = V + (i % 6) * (L + V), y0 = V + Math.floor(i / 6) * (L + T + V), ox = g.x + (c % g.col) * cw, oy = g.y + Math.floor(c / g.col) * ch;
    [...String(i + 1)].forEach((d, k) => [...TRACOS[Number(d)]].forEach((t, n) => { if (t === "1") for (let y = 0; y < 5; y++) for (let x = 0; x < 5; x++) { const q = ((y0 + Math.floor(n / 3) * 5 + y) * w + x0 + 40 + k * 20 + (n % 3) * 5 + x) * 4; px[q] = px[q + 1] = px[q + 2] = 0; } }));
    for (let y = 0; y < L; y++) for (let x = 0; x < L; x++) {
      const sx = Math.min(im.w - 1, Math.floor(ox + (x / L) * cw)), sy = Math.min(im.h - 1, Math.floor(oy + (y / L) * ch)), a = ((y0 + T + y) * w + x0 + x) * 4, b = (sy * im.w + sx) * 4;
      px[a] = im.px[b]; px[a + 1] = im.px[b + 1]; px[a + 2] = im.px[b + 2];
    }
  });
  return nativeImage.createFromBitmap(px, { width: w, height: h }).toJPEG(92).toString("base64");
}
