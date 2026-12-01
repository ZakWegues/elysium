/**
 * 01/12 (o dono: "o player colorido junto com a música, os dois players") — a cor que manda na
 * capa do álbum, para o player do PC e o do celular pintarem o fundo. Uma vez por capa (cache), a
 * imagem baixada encolhida para 24 px; a conta é a mesma do Midia.kt do celular: média dos pixels
 * puxada pelos mais vivos (o cinza quase não conta).
 */

/** BGRA (o `toBitmap` do Electron) → "#RRGGBB". Null se não há pixel visível. Pura. */
export function corDominante(px: Uint8Array): string | null {
  let r = 0, g = 0, b = 0, peso = 0;
  for (let i = 0; i + 3 < px.length; i += 4) {
    const B = px[i], G = px[i + 1], R = px[i + 2], A = px[i + 3];
    if (A < 128) continue;
    const max = Math.max(R, G, B), min = Math.min(R, G, B);
    const sat = max ? (max - min) / max : 0;
    const w = sat * sat * (0.3 + max / 255) + 0.02;
    r += R * w; g += G * w; b += B * w; peso += w;
  }
  if (!peso) return null;
  return "#" + [r, g, b].map((v) => Math.round(v / peso).toString(16).padStart(2, "0")).join("").toUpperCase();
}

const cache = new Map<string, string | null>();
const andando = new Map<string, Promise<string | null>>();

async function medir(url: string): Promise<string | null> {
  try {
    const r = await fetch(url, { signal: AbortSignal.timeout(8000) });
    if (!r.ok) return null;
    const { nativeImage } = await import("electron");
    const img = nativeImage.createFromBuffer(Buffer.from(await r.arrayBuffer()));
    if (img.isEmpty()) return null;
    return corDominante(img.resize({ width: 24, height: 24 }).toBitmap());
  } catch {
    return null;
  }
}

/**
 * A cor da capa, esperando no máximo `esperaMs` (a primeira vez); depois vem do cache. Só https
 * (as capas do Spotify). Sem cor ainda, null — a próxima consulta já pega.
 */
export async function corDaCapa(url: string | null | undefined, esperaMs = 1500): Promise<string | null> {
  if (!url || !url.startsWith("https://")) return null;
  if (cache.has(url)) return cache.get(url) ?? null;
  let p = andando.get(url);
  if (!p) {
    p = medir(url).then((cor) => {
      cache.set(url, cor);
      andando.delete(url);
      if (cache.size > 80) cache.delete(cache.keys().next().value as string);
      return cor;
    });
    andando.set(url, p);
  }
  return Promise.race([p, new Promise<null>((ok) => setTimeout(() => ok(null), esperaMs))]);
}
