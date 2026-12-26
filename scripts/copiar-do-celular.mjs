// 21/12: uma fonte só para os dois aparelhos. As regras puras da Academia e do Estudo moram no
// celular (elysium-m/src/lib); daqui saem:
//   src/compartilhado/*.ts                       cópia usada pelo processo principal (voz, sincronia)
//   src/renderer/dashboard/js/gerado/treino.js   as mesmas regras para a tela da Academia (NxTreino)
//   src/renderer/dashboard/js/gerado/estudo.js   conteúdo, sessões e gerador de contas (NxEstudo)
//   src/renderer/dashboard/js/gerado/palco.js    o palco da Início: escolha, desenhos, céu e arranjo (NxPalco)
//   src/renderer/dashboard/js/gerado/planeta.js  o planeta do ícone, em camadas (NxPlaneta)
//   src/renderer/dashboard/js/gerado/dia.js      a semana, o dia montado e o fechar do dia (NxDia)
//   src/renderer/dashboard/css/gerado/areas.css  a cor de cada área (academia, estudo, música…)
// Mudou uma regra? Muda no celular e roda `node scripts/copiar-do-celular.mjs`. O teste
// compartilhado.test.ts acusa cópia velha quando o repo do celular está ao lado.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { buildSync } from "esbuild";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
// `ELYSIUM_M` diz onde está o repositório do celular quando ele não está ao lado.
const CASA = process.env.ELYSIUM_M ?? path.resolve(RAIZ, "..", "elysium-m");
export const CELULAR = path.join(CASA, "src", "lib");
const AVISO = "// GERADO por scripts/copiar-do-celular.mjs a partir de elysium-m/src/lib. Não editar aqui.\n";
const PACOTES = { treino: ["NxTreino", ["treinoAtivo", "academiaExtras", "numeros", "partesDoCorpo"]], estudo: ["NxEstudo", ["estudoSessao", "simulado", "cadernoDeErros", "redacaoNota", "fsrs", "geradorMatematica", "entradaPalco"]], palco: ["NxPalco", ["palco", "palcoArte", "desenhos", "destaques", "layoutInicio", "ceu", "semanaDeTreino", "gradeInicio", "teclas", "../widgets/icones"]], planeta: ["NxPlaneta", ["planetaArte"]], dia: ["NxDia", ["meuDia"]] };

/** 22/12: as imagens das partes do corpo, as mesmas nos dois. */
export const CORPO = { de: path.resolve(CELULAR, "..", "..", "assets", "corpo"), para: path.join(RAIZ, "src", "renderer", "dashboard", "img", "corpo") };

/** Os arquivos que deveriam existir: caminho relativo → conteúdo (com \n). */
export function gerar() {
  const saida = {};
  for (const m of ["treinoAtivo", "academiaExtras", "fsrs", "numeros", "tempo", "partesDoCorpo", "cadernoDeErros", "redacaoNota"]) {
    const t = fs.readFileSync(path.join(CELULAR, `${m}.ts`), "utf8").replace(/\r\n/g, "\n").replace("from './rpc'", "from './tiposAcademia'");
    saida[`src/compartilhado/${m}.ts`] = AVISO + t;
  }
  for (const [nome, [global, modulos]] of Object.entries(PACOTES)) {
    const r = buildSync({
      stdin: { contents: modulos.map((m) => `export * from './${m}';`).join("\n"), resolveDir: CELULAR, loader: "ts" },
      bundle: true, write: false, format: "iife", globalName: global, target: "es2022", charset: "utf8", legalComments: "none", minifySyntax: true, minifyWhitespace: nome === "estudo",
    });
    saida[`src/renderer/dashboard/js/gerado/${nome}.js`] = AVISO + r.outputFiles[0].text.replace(/\r\n/g, "\n").replaceAll(`../${path.basename(CASA)}/`, "../elysium-m/");
  }
  const areas = buildSync({ entryPoints: [path.join(CELULAR, "..", "theme", "areas.ts")], bundle: true, write: false, format: "iife", globalName: "A" });
  const { AREAS, corDaArea } = new Function(`${areas.outputFiles[0].text}; return A;`)();
  const cores = (claro) => AREAS.map((a) => `--area-${a}: ${corDaArea(a, { claro }).cor};`).join(" ");
  saida["src/renderer/dashboard/css/gerado/areas.css"] = `/* GERADO por scripts/copiar-do-celular.mjs a partir de elysium-m/src/theme/areas.ts. Não editar aqui. */\n:root { ${cores(false)} }\nbody.theme-claro { ${cores(true)} }\n`;
  const s = sprite();
  saida["src/renderer/dashboard/js/gerado/icones.js"] = AVISO + s.js;
  saida["src/renderer/dashboard/css/gerado/areas.css"] += `/* A cor da área também manda no ícone Colorido que está dentro dela. */\n${s.areas}\n`;
  return saida;
}

/** Os nomes que o PC usa desde antes para os mesmos desenhos. */
const APELIDOS = { mais: "more-horizontal", refresh: "refresh-cw", rotate: "rotate-cw", volume: "volume-2", edit: "edit-3", trash: "trash-2", external: "external-link", alert: "alert-triangle", "cpu-chip": "cpu" };
/** 24/12: a família de ícones, as duas peles no mesmo símbolo; css/icones.css diz qual aparece. */
function sprite() {
  const r = buildSync({ entryPoints: [path.join(CELULAR, "formasDosIcones.ts")], bundle: true, write: false, format: "iife", globalName: "I", target: "es2022" });
  const { FORMAS, CORES_DO_ICONE, COR_DA_AREA, CHEIAS, camadas, meio } = new Function(`${r.outputFiles[0].text}; return I;`)();
  const parada = (o, cor, opaco = 1) => `<stop offset="${o}" stop-color="${cor}" stop-opacity="${opaco}"/>`;
  const defs = `<defs><linearGradient id="ig-luz" x1="0" y1="0" x2="0" y2="1">${parada(0, "#fff", 0.45)}${parada(0.5, "#fff", 0)}${parada(1, "#000", 0.16)}</linearGradient>`
    + Object.entries(CORES_DO_ICONE).map(([k, [a, b]]) => `<linearGradient id="ig-${k}" x1=".15" y1="0" x2=".6" y2="1">${parada(0, a)}${parada(1, b)}</linearGradient>`).join("") + "</defs>";
  const tinta = (c, cor) => (c === "luz" ? "url(#ig-luz)" : c === "deg" ? `url(#ig-${cor})` : c);
  // No Colorido, a cor passa por três variáveis: quem está dentro de uma área usa a cor dela.
  const deArea = (n, c) => { const [a, b] = CORES_DO_ICONE[FORMAS[n].cor]; return c === b ? `var(--is,${c})` : c === meio(a, b) ? `var(--im,${c})` : c; };
  const comArea = (n, c) => `<path d="${c.d}" style="${[c.cheio ? `fill:${c.cheio === "deg" ? `var(--ig,url(#ig-${FORMAS[n].cor}))` : deArea(n, tinta(c.cheio))}` : "", c.traco ? `stroke:${deArea(n, c.traco)};stroke-width:${c.largura}` : "", c.opaco ? `opacity:${c.opaco}` : ""].filter(Boolean).join(";")}"/>`;
  const pele = (n, qual) => qual === "colorido" ? camadas(n, qual).map((c) => comArea(n, c)).join("") : camadas(n, qual).map((c) => `<path d="${c.d}"${c.cheio ? ` fill="${tinta(c.cheio, FORMAS[n].cor)}"` : ""}${c.traco ? ` stroke="${c.traco}" stroke-width="${c.largura}"` : ""}${c.corpo ? ` style="opacity:var(--ic,${c.opaco})"` : c.opaco ? ` opacity="${c.opaco}"` : ""}/>`).join("");
  const simbolo = (id, n) => `<symbol id="i-${id}" viewBox="0 0 24 24" fill="none" stroke-linecap="round" stroke-linejoin="round">${FORMAS[n].cor ? `<g style="display:var(--ib,inline)">${pele(n, "basico")}</g><g style="display:var(--ix,none)">${pele(n, "colorido")}</g>` : pele(n, "basico")}</symbol>`;
  const nomes = [...Object.keys(FORMAS).map((n) => [n, n]), ...Object.entries(APELIDOS)];
  const areas = Object.entries(COR_DA_AREA).map(([a, k]) => { const [x, y] = CORES_DO_ICONE[k]; return `[style*="--area-${a})"] { --ig: url(#ig-${k}); --is: ${y}; --im: ${meio(x, y)}; --cheia: var(--cheia-${k}); }`; }).join("\n") + `\n:root { ${Object.entries(CHEIAS).map(([k, [x, y]]) => `--cheia-${k}: linear-gradient(145deg, ${x}, ${y});`).join(" ")} }`;
  return { areas, js: `const ICONES_SPRITE = new Set(${JSON.stringify(nomes.map(([id]) => id))});\ndocument.getElementById("ico-sprite").innerHTML = \`${defs}\n${nomes.map(([id, n]) => simbolo(id, n)).join("\n")}\`;\n` };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  for (const [arq, texto] of Object.entries(gerar())) {
    const destino = path.join(RAIZ, arq);
    fs.mkdirSync(path.dirname(destino), { recursive: true });
    fs.writeFileSync(destino, texto);
    console.log(`${arq} (${Math.round(texto.length / 1024)} KB)`);
  }
  fs.cpSync(CORPO.de, CORPO.para, { recursive: true });
}
