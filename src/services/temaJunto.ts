import type { AppConfig } from "../main/config";

/**
 * 26/12: o mesmo visual no PC e no celular. Vale a última troca, de qualquer um dos dois: cada lado
 * guarda a hora em que mudou (`em`; 0 = nunca mudou desde que isto existe) e a mais nova ganha.
 * Os nomes no fio são os do celular; o PC traduz para os temas dele. Fundo de tela não vai junto.
 */
export const FAMILIAS = ["dark", "glass", "stark"] as const, CORES = ["elisio", "mare", "crepusculo", "neon"] as const;
export interface TemaJunto {
  /** A chave de Ajustes, em Aparência. Desligada, cada aparelho fica com o seu. */
  junto: boolean;
  em: number;
  familia: (typeof FAMILIAS)[number]; cor: (typeof CORES)[number];
  modo: AppConfig["temaModo"];
  designs: { inicio: "basico" | "colorido"; mesa: "basico" | "colorido"; icones: "basico" | "colorido"; lume: AppConfig["lumeDesign"] };
}
const STARK: Record<TemaJunto["cor"], string> = { elisio: "stark-mark", mare: "stark", crepusculo: "stark-noite", neon: "stark-neon" };
/** O que, mudando no PC, conta como "mudou o visual". */
export const DO_VISUAL = ["theme", "temaModo", "designInicio", "designCentral", "designIcones", "lumeDesign"] as const;

/** Pura. */
export function temaParaOCelular(c: AppConfig): TemaJunto {
  const stark = Object.entries(STARK).find(([, id]) => id === c.theme)?.[0], [grupo, cor] = c.theme.split("-");
  return {
    junto: c.temaJunto, em: c.temaEm,
    familia: stark ? "stark" : grupo === "glass" ? "glass" : "dark",
    cor: (stark ?? CORES.find((x) => x === cor) ?? "elisio") as TemaJunto["cor"],
    modo: c.temaModo,
    designs: { inicio: c.designInicio, mesa: c.designCentral, icones: c.designIcones ?? c.designInicio, lume: c.lumeDesign },
  };
}

const um = <T extends string>(v: unknown, l: readonly T[]): T | undefined => l.find((x) => x === v);
/**
 * O que gravar no PC quando o celular manda o visual dele; {} = nada a fazer (chave desligada, ou o
 * PC mudou depois). Campo que falta ou não existe aqui fica como está. Pura.
 */
export function temaDoCelular(p: Record<string, unknown>, c: AppConfig, agora: number): Partial<AppConfig> {
  const chave = typeof p["junto"] === "boolean" ? { temaJunto: p["junto"] } : {};
  const em = Math.min(agora, Number(p["em"] ?? agora) || 0);
  if (!(chave.temaJunto ?? c.temaJunto) || em <= c.temaEm) return chave;
  const hoje = temaParaOCelular(c), familia = um(p["familia"], FAMILIAS) ?? hoje.familia, cor = um(p["cor"], CORES) ?? hoje.cor;
  // A Noite do PC não existe no celular: lá ela aparece como Básico, e só trocar a cor não a tira daqui.
  const base = familia === "dark" && hoje.familia === "dark" && c.theme.startsWith("dark") ? "dark" : familia === "dark" ? "basico" : familia;
  const d = (typeof p["designs"] === "object" && p["designs"] ? p["designs"] : {}) as Record<string, unknown>, dois = ["basico", "colorido"] as const;
  const novo = {
    theme: base === "stark" ? STARK[cor] : `${base}-${cor}`, temaModo: um(p["modo"], ["auto", "claro", "escuro"] as const),
    designInicio: um(d["inicio"], dois), designCentral: um(d["mesa"], dois), designIcones: um(d["icones"], dois), lumeDesign: um(d["lume"], ["galatico", "basico", "colorido"] as const),
  };
  return { ...chave, ...Object.fromEntries(Object.entries(novo).filter(([, v]) => v !== undefined)), temaEm: em };
}
