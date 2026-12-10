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

/**
 * 09/12 (o dono: "um gradiente mais agressivo, com mais tons, com mais personalidade") — até 4
 * cores da capa, não só uma: os pixels vão para 12 faixas de matiz (de 30° em 30°), cada faixa
 * pesa pela vivacidade, e as que têm presença (≥ 7% do peso) viram uma cor cada, da mais forte
 * para a mais fraca. Capa sem cor nenhuma (preto e branco) dá só a dominante. Pura.
 */
export function coresDominantes(px: Uint8Array, max = 4): string[] {
  const faixas = Array.from({ length: 12 }, () => ({ r: 0, g: 0, b: 0, w: 0 }));
  let total = 0;
  for (let i = 0; i + 3 < px.length; i += 4) {
    const B = px[i], G = px[i + 1], R = px[i + 2], A = px[i + 3];
    if (A < 128) continue;
    const mx = Math.max(R, G, B), mn = Math.min(R, G, B), d = mx - mn;
    const sat = mx ? d / mx : 0;
    if (sat < 0.18 || mx < 40) continue;
    let h = d === 0 ? 0 : mx === R ? ((G - B) / d) % 6 : mx === G ? (B - R) / d + 2 : (R - G) / d + 4;
    h = (h * 60 + 360) % 360;
    const w = sat * sat * (0.3 + mx / 255);
    const f = faixas[Math.floor(h / 30) % 12];
    f.r += R * w; f.g += G * w; f.b += B * w; f.w += w; total += w;
  }
  const hex = (f: { r: number; g: number; b: number; w: number }) =>
    "#" + [f.r, f.g, f.b].map((v) => Math.round(v / f.w).toString(16).padStart(2, "0")).join("").toUpperCase();
  const fortes = total ? faixas.filter((f) => f.w / total >= 0.07).sort((a, b) => b.w - a.w).slice(0, max).map(hex) : [];
  if (fortes.length) return fortes;
  const uma = corDominante(px);
  return uma ? [uma] : [];
}

type Medida = { cor: string | null; cores: string[] };
const cache = new Map<string, Medida | null>();
const andando = new Map<string, Promise<Medida | null>>();

async function medir(url: string): Promise<Medida | null> {
  try {
    const r = await fetch(url, { signal: AbortSignal.timeout(8000) });
    if (!r.ok) return null;
    const { nativeImage } = await import("electron");
    const img = nativeImage.createFromBuffer(Buffer.from(await r.arrayBuffer()));
    if (img.isEmpty()) return null;
    const px = img.resize({ width: 24, height: 24 }).toBitmap();
    return { cor: corDominante(px), cores: coresDominantes(px) };
  } catch {
    return null;
  }
}

/**
 * A cor da capa, esperando no máximo `esperaMs` (a primeira vez); depois vem do cache. Só https
 * (as capas do Spotify). Sem cor ainda, null — a próxima consulta já pega.
 */
export async function corDaCapa(url: string | null | undefined, esperaMs = 1500): Promise<string | null> {
  return (await medidaDaCapa(url, esperaMs))?.cor ?? null;
}

/** 09/12: as cores da capa (até 4), pelo mesmo cache da `corDaCapa`. */
export async function coresDaCapa(url: string | null | undefined, esperaMs = 1500): Promise<string[] | null> {
  return (await medidaDaCapa(url, esperaMs))?.cores ?? null;
}

async function medidaDaCapa(url: string | null | undefined, esperaMs: number): Promise<Medida | null> {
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
