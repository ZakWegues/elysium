/**
 * Monta o conteúdo pronto do Estudo: lê `conteudo/estudo/*.md` (apostilas, questões, obras, provas,
 * redação) e grava um JSON só no PC e no celular. Rodar depois de editar qualquer .md:
 *   npm run build && node scripts/montar-estudo.mjs
 *
 * Formato de cada tema:
 *   # id-do-tema          (o id do edital.ts)
 *   texto da apostila em markdown
 *   ? enunciado (pode ter várias linhas)
 *   * a certa
 *   - errada (quatro)
 *   > explicação
 */
import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const PASTA = path.join(RAIZ, "conteudo", "estudo");
const ler = (n) => readFileSync(path.join(PASTA, n), "utf8").replace(/\r\n/g, "\n");
const { MATERIAS, TEMAS } = createRequire(import.meta.url)(path.join(RAIZ, "dist", "services", "edital.js"));

const erros = [];
/** Posição da certa sorteada pelo próprio id: a mesma questão sai sempre igual. */
function questao(bruta, dono) {
  const alternativas = [bruta.certa, ...bruta.erradas];
  if (alternativas.length !== 5 || new Set(alternativas).size !== 5) erros.push(`${dono}: "${bruta.enunciado.slice(0, 50)}" tem ${alternativas.length} alternativas (ou repetidas)`);
  if (!bruta.explicacao) erros.push(`${dono}: "${bruta.enunciado.slice(0, 50)}" sem explicação`);
  const h = createHash("sha1").update(`${dono}|${bruta.enunciado}`).digest();
  const ordem = [0, 1, 2, 3, 4];
  for (let i = 4; i > 0; i--) { const j = h[i] % (i + 1); [ordem[i], ordem[j]] = [ordem[j], ordem[i]]; }
  // As telas juntam linhas seguidas num parágrafo só: cada linha do enunciado (verso, fala, dado) vira um.
  return { id: `p${h.toString("hex").slice(0, 9)}`, e: bruta.enunciado.replace(/\n+/g, "\n\n"), a: ordem.map((k) => alternativas[k]), c: ordem.indexOf(0), x: bruta.explicacao };
}

/** `# id` + texto + questões. */
function blocos(texto) {
  return texto.split(/^# /m).slice(1).map((b) => {
    const [cab, ...linhas] = b.split("\n");
    const corpo = []; const qs = []; let q = null;
    for (const l of linhas) {
      if (l.startsWith("? ")) { q = { enunciado: l.slice(2), certa: "", erradas: [], explicacao: "" }; qs.push(q); continue; }
      if (!q) { corpo.push(l); continue; }
      if (l.startsWith("* ")) q.certa = l.slice(2).trim();
      else if (q.certa && l.startsWith("- ")) q.erradas.push(l.slice(2).trim());
      else if (l.startsWith("> ")) q.explicacao = l.slice(2).trim();
      else if (l.trim() && !q.certa) q.enunciado += `\n${l}`;
      else if (!q.certa) q.enunciado += "\n";
    }
    for (const x of qs) x.enunciado = x.enunciado.trim();
    return { cab: cab.trim(), texto: corpo.join("\n").trim(), qs };
  });
}

const temas = {};
for (const m of MATERIAS) {
  for (const b of blocos(ler(`${m.id}.md`))) {
    if (!TEMAS.some((t) => t.id === b.cab)) { erros.push(`${m.id}.md: tema desconhecido "${b.cab}"`); continue; }
    temas[b.cab] = { t: b.texto, q: b.qs.map((q) => questao(q, b.cab)), v: [] };
  }
}
const videos = existsSync(path.join(PASTA, "videos.json")) ? JSON.parse(ler("videos.json")) : {};
for (const [id, v] of Object.entries(videos)) if (temas[id]) temas[id].v = v;
for (const t of TEMAS) if (!temas[t.id]) erros.push(`falta o tema ${t.id}`);

const obras = blocos(ler("obras.md")).map((b) => {
  const [id, titulo, autor, ano] = b.cab.split(" | ");
  return { id, titulo, autor, ano, t: b.texto, q: b.qs.map((q) => questao(q, id)) };
});
const extra = JSON.parse(ler("provas.json"));

if (erros.length) { console.error(erros.join("\n")); process.exit(1); }
const pacote = { materias: MATERIAS.map((m) => ({ ...m, temas: TEMAS.filter((t) => t.materia === m.id).map((t) => ({ id: t.id, nome: t.nome })) })), temas, obras, ...extra };
const corpo = JSON.stringify(pacote);
const versao = createHash("sha1").update(corpo).digest("hex").slice(0, 8);
const saida = JSON.stringify({ versao, ...pacote }) + "\n";
const destinos = [path.join(RAIZ, "src", "services", "conteudoEstudo.json"), path.join(RAIZ, "..", "elysium-m", "src", "lib", "conteudoEstudo.json")];
for (const d of destinos) writeFileSync(d, saida);
const n = Object.values(temas).reduce((s, t) => s + t.q.length, 0) + obras.reduce((s, o) => s + o.q.length, 0);
console.log(`pacote ${versao}: ${Object.keys(temas).length} temas, ${obras.length} obras, ${n} questões, ${Math.round(saida.length / 1024)} KB`);
