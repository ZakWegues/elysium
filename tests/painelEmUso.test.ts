import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const boot = readFileSync("src/renderer/dashboard/js/boot.js", "utf8").replace(/\r\n/g, "\n");
const fonte = boot.slice(boot.indexOf("function painelEmUso"));

type Campo = Record<string, unknown>;
const campo = (c: Campo = {}): Campo => ({ tagName: "INPUT", type: "text", id: "", readOnly: false, value: "", defaultValue: "", form: null, ...c });

function emUso(m: { campos?: Campo[]; aberto?: string; bolha?: string } & Record<string, unknown> = {}): boolean {
  const base: Record<string, unknown> = {
    appState: "idle", ttsFalando: false, aoVivo: { ligado: false }, bolhaEmCurso: null, telasGerando: new Map(), anexosPendentes: [], bolhaEmEdicao: null,
    timerEstado: { totalMs: 1500, restaMs: 1500, fim: null }, acad: { tela: { t: "inicio" }, salvar: null, encerrou: null }, est: { foto: null }, estRota: () => ({ nome: "inicio" }),
    timeline: { querySelector: (s: string) => (s === m.bolha ? {} : null) },
    document: { querySelector: (s: string) => (m.aberto && s.split(", ").includes(m.aberto) ? {} : null), querySelectorAll: () => m.campos ?? [] },
  };
  for (const k of Object.keys(m)) if (k in base) base[k] = m[k];
  return new Function(...Object.keys(base), `${fonte}; return painelEmUso();`)(...Object.values(base)) as boolean;
}

/** 25/12: o painel guardado só sai da memória se nada ali se perder. Na dúvida, está em uso. */
describe("o painel está em uso?", () => {
  it("parado, com tudo gravado: pode soltar", () => {
    expect(emUso()).toBe(false);
    expect(emUso({ campos: [campo(), campo({ value: "Bom dia", defaultValue: "Bom dia" }), campo({ readOnly: true, value: "Ctrl+Shift+J" }), campo({ type: "range", value: "70", defaultValue: "50" }), campo({ id: "paleta-input", value: "spotify" })] })).toBe(false);
  });
  it.each<[string, Parameters<typeof emUso>[0]]>([
    ["anexo por mandar", { anexosPendentes: [{}] }],
    ["editando a última pergunta", { bolhaEmEdicao: {} }],
    ["timer rodando", { timerEstado: { totalMs: 1500, restaMs: 1500, fim: 99 } }],
    ["timer pausado no meio", { timerEstado: { totalMs: 1500, restaMs: 700, fim: null } }],
    ["texto pela metade em qualquer campo", { campos: [campo({ id: "tc-novo", value: "tarefa pela" })] }],
    ["rotina de antes, mudada", { campos: [campo({ tagName: "TEXTAREA", value: "b", defaultValue: "a" })] }],
    ["caixinha mudada num formulário", { campos: [campo({ type: "checkbox", form: {}, checked: true, defaultChecked: false })] }],
    ["escolha mudada num formulário", { campos: [campo({ tagName: "SELECT", form: {}, selectedIndex: 2, options: [{ defaultSelected: false }, { defaultSelected: false }, { defaultSelected: false }] })] }],
    ["ficha em edição", { acad: { tela: { t: "editarFicha" } } }],
    ["treino em edição", { acad: { tela: { t: "editar" } } }],
    ["resumo do treino por salvar", { acad: { tela: { t: "resumo" } } }],
    ["ficha lida da foto por salvar", { acad: { tela: { t: "ficha" } } }],
    ["treino terminado que o serviço ainda não confirmou", { acad: { tela: { t: "inicio" }, encerrou: "x" } }],
    ["foto da redação escolhida", { est: { foto: {} } }],
    ["correção da redação aberta", { estRota: () => ({ nome: "correcao" }) }],
    ["gaveta aberta", { aberto: "#gaveta-veu.aberto" }],
    ["pergunta na tela", { aberto: ".u-veu" }],
    ["tela cheia aberta", { aberto: ".tela-cheia" }],
    ["conversa ao vivo", { aoVivo: { ligado: true } }],
    ["conversa ao vivo que só existe na tela", { bolha: ".bubble.reply" }],
    ["tela sendo montada", { telasGerando: new Map([["t", {}]]) }],
    ["ela respondendo", { appState: "processing" }],
    ["ela falando", { ttsFalando: true }],
  ])("%s: fica", (_n, m) => expect(emUso(m)).toBe(true));
  it("lista com a escolha de fábrica não conta como mudada", () => {
    expect(emUso({ campos: [campo({ tagName: "SELECT", form: {}, selectedIndex: 0, options: [{ defaultSelected: false }, {}] }), campo({ tagName: "SELECT", form: {}, selectedIndex: 1, options: [{ defaultSelected: false }, { defaultSelected: true }] })] })).toBe(false);
  });
});
