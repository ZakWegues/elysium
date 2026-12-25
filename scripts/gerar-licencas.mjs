/** Refaz a lista de LICENCAS-DE-TERCEIROS.md pelos package-lock. Uso: node scripts/gerar-licencas.mjs */
import fs from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";

const raiz = fileURLToPath(new URL("..", import.meta.url));
const MARCA = "<!-- lista gerada por scripts/gerar-licencas.mjs -->";

function listar(lock, nivel) {
  const por = new Map();
  for (const [pasta, p] of Object.entries(JSON.parse(fs.readFileSync(raiz + lock, "utf8")).packages)) {
    if (!pasta || p.dev || p.devOptional) continue;
    const licenca = p.license ?? "Ver o pacote";
    por.set(licenca, (por.get(licenca) ?? new Set()).add(`${pasta.split("node_modules/").pop()} ${p.version}`));
  }
  return [...por].sort((a, b) => b[1].size - a[1].size || (a[0] < b[0] ? -1 : 1)).map(([l, x]) => `${nivel} ${l}\n\n${[...x].sort().join(", ")}\n`).join("\n");
}

export function comLista(texto) {
  const [topo] = texto.replace(/\r\n/g, "\n").split(MARCA);
  return `${topo}${MARCA}\n\n## Aplicativo\n\n${listar("package-lock.json", "###")}\n## Telas inteligentes (\`ui-render\`)\n\n${listar("ui-render/package-lock.json", "###")}`;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const arq = raiz + "LICENCAS-DE-TERCEIROS.md";
  fs.writeFileSync(arq, comLista(fs.readFileSync(arq, "utf8")));
}
