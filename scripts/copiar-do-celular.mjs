// 21/12: uma fonte só para os dois aparelhos. As regras puras da Academia e do Estudo moram no
// celular (elysium-m/src/lib); daqui saem:
//   src/compartilhado/*.ts                       cópia usada pelo processo principal (voz, sincronia)
//   src/renderer/dashboard/js/gerado/treino.js   as mesmas regras para a tela da Academia (NxTreino)
//   src/renderer/dashboard/js/gerado/estudo.js   conteúdo, sessões e gerador de contas (NxEstudo)
//   src/renderer/dashboard/js/gerado/palco.js    o palco da Início: escolha, desenhos, céu e arranjo (NxPalco)
//   src/renderer/dashboard/js/gerado/planeta.js  o planeta do ícone, em camadas (NxPlaneta)
//   src/renderer/dashboard/css/gerado/areas.css  a cor de cada área (academia, estudo, música…)
// Mudou uma regra? Muda no celular e roda `node scripts/copiar-do-celular.mjs`. O teste
// compartilhado.test.ts acusa cópia velha quando o repo do celular está ao lado.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { buildSync } from "esbuild";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
export const CELULAR = path.resolve(RAIZ, "..", "elysium-m", "src", "lib");
const AVISO = "// GERADO por scripts/copiar-do-celular.mjs a partir de elysium-m/src/lib. Não editar aqui.\n";
const PACOTES = { treino: ["NxTreino", ["treinoAtivo", "academiaExtras", "numeros", "partesDoCorpo"]], estudo: ["NxEstudo", ["estudoSessao", "fsrs", "geradorMatematica", "entradaPalco"]], palco: ["NxPalco", ["palco", "palcoArte", "desenhos", "destaques", "layoutInicio", "ceu", "semanaDeTreino", "gradeInicio", "teclas", "../widgets/icones"]], planeta: ["NxPlaneta", ["planetaArte"]] };

/** 22/12: as imagens das partes do corpo, as mesmas nos dois. */
export const CORPO = { de: path.resolve(CELULAR, "..", "..", "assets", "corpo"), para: path.join(RAIZ, "src", "renderer", "dashboard", "img", "corpo") };

/** Os arquivos que deveriam existir: caminho relativo → conteúdo (com \n). */
export function gerar() {
  const saida = {};
  for (const m of ["treinoAtivo", "academiaExtras", "fsrs", "numeros", "tempo", "partesDoCorpo"]) {
    const t = fs.readFileSync(path.join(CELULAR, `${m}.ts`), "utf8").replace(/\r\n/g, "\n").replace("from './rpc'", "from './tiposAcademia'");
    saida[`src/compartilhado/${m}.ts`] = AVISO + t;
  }
  for (const [nome, [global, modulos]] of Object.entries(PACOTES)) {
    const r = buildSync({
      stdin: { contents: modulos.map((m) => `export * from './${m}';`).join("\n"), resolveDir: CELULAR, loader: "ts" },
      bundle: true, write: false, format: "iife", globalName: global, target: "es2022", charset: "utf8", legalComments: "none", minifySyntax: true, minifyWhitespace: nome === "estudo",
    });
    saida[`src/renderer/dashboard/js/gerado/${nome}.js`] = AVISO + r.outputFiles[0].text.replace(/\r\n/g, "\n");
  }
  const areas = buildSync({ entryPoints: [path.join(CELULAR, "..", "theme", "areas.ts")], bundle: true, write: false, format: "iife", globalName: "A" });
  const { AREAS, corDaArea } = new Function(`${areas.outputFiles[0].text}; return A;`)();
  const cores = (claro) => AREAS.map((a) => `--area-${a}: ${corDaArea(a, { claro }).cor};`).join(" ");
  saida["src/renderer/dashboard/css/gerado/areas.css"] = `/* GERADO por scripts/copiar-do-celular.mjs a partir de elysium-m/src/theme/areas.ts. Não editar aqui. */\n:root { ${cores(false)} }\nbody.theme-claro { ${cores(true)} }\n`;
  return saida;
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
