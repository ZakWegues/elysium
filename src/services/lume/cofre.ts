import { semAcento } from "./regras";

/**
 * "Meus dados" e o cofre de senhas do Lume (24/12). Tudo cifrado pela conta do Windows. A ficha só
 * vale depois que ele confere; a senha só sai daqui para o site ou programa em que foi guardada, e
 * nenhuma das duas vai para o cérebro (ver ficha.ts).
 */
export interface Ficha { conferida: boolean; campos: Record<string, string>; outros: { nome: string; valor: string }[] }
export interface Senha { onde: string; usuario: string; senha: string }

/** Os campos de sempre: [chave que o cérebro usa, nome na tela]. */
export const CAMPOS_DA_FICHA: [string, string][] = [
  ["nome", "Nome completo"], ["nascimento", "Data de nascimento"], ["email", "E-mail"], ["telefone", "Telefone"],
  ["cpf", "CPF"], ["rg", "RG"], ["escola", "Escola"], ["curso", "Curso"], ["serie", "Série ou turma"],
  ["cep", "CEP"], ["endereco", "Rua e número"], ["bairro", "Bairro"], ["cidade", "Cidade"], ["estado", "Estado"],
];
const texto = (x: unknown, max: number) => String(x ?? "").replace(/[\r\n\t]+/g, " ").trim().slice(0, max);
/** Cartão e senha de banco ficam de fora, mesmo que ele digite sem pensar. Pura. */
const PROIBIDO = /cart[aã]o|cvv|cvc|senha|token|\bpin\b/i;

/** Só o que é da ficha, no tamanho certo. Pura. */
export function limparFicha(x: unknown): Ficha {
  const o = (x && typeof x === "object" ? x : {}) as Partial<Ficha>;
  const campos: Record<string, string> = {};
  for (const [k] of CAMPOS_DA_FICHA) { const v = texto(o.campos?.[k], 160); if (v) campos[k] = v; }
  const outros = (Array.isArray(o.outros) ? o.outros : []).map((c) => ({ nome: texto(c?.nome, 40).replace(/[{}]/g, ""), valor: texto(c?.valor, 300) }))
    .filter((c) => c.nome && c.valor && !PROIBIDO.test(c.nome)).slice(0, 20);
  return { conferida: o.conferida === true, campos, outros };
}

/** O que o Lume pode escrever: apelido → valor. Vazio enquanto ele não conferiu. Pura. */
export function fichaParaUsar(f: Ficha): Record<string, string> {
  if (!f.conferida) return {};
  const r: Record<string, string> = { ...f.campos };
  if (r.nome) { r["primeiro nome"] = r.nome.split(" ")[0]; if (r.nome.includes(" ")) r.sobrenome = r.nome.split(" ").slice(1).join(" "); }
  for (const c of f.outros) r[semAcento(c.nome)] ??= c.valor;
  return r;
}

/** "https://www.Site.com/entrar" → "site.com"; "Steam.exe" → "steam". Pura. */
export function lugarDaSenha(onde: unknown): string {
  const t = texto(onde, 200).toLowerCase();
  if (!t) return "";
  if (/^[a-z]+:\/\//.test(t) || /^[^\s/]+\.[a-z]{2,}(?:[/:?#]|$)/.test(t) && !t.endsWith(".exe")) {
    try { return new URL(/^[a-z]+:\/\//.test(t) ? t : `https://${t}`).hostname.replace(/^www\./, ""); } catch { return ""; }
  }
  return t.replace(/\.exe$/, "");
}

/** Endereços que tratam de dinheiro: a senha deles não entra no cofre. Pura. */
const BANCO = /\b(banco|bank|itau|bradesco|santander|caixa|nubank|bancointer|bb|picpay|mercadopago|paypal|c6bank|binance|sicoob|sicredi)\b/;

/** O nome é de banco ou de pagamento. Pura. */
export const ehBanco = (nome: string): boolean => BANCO.test(semAcento(nome).replace(/[.-]/g, " "));
export function limparSenhas(x: unknown): Senha[] {
  const vistos = new Set<string>();
  return (Array.isArray(x) ? x : []).map((s) => ({ onde: lugarDaSenha(s?.onde), usuario: texto(s?.usuario, 120), senha: String(s?.senha ?? "").slice(0, 200) }))
    .filter((s) => s.onde && s.senha && !BANCO.test(s.onde.replace(/[.-]/g, " ")) && !vistos.has(s.onde) && !!vistos.add(s.onde)).slice(0, 100);
}

/**
 * A senha deste lugar. No navegador vale o endereço de TODAS as páginas em volta do campo (um quadro
 * do site certo dentro de um site falso não basta), sempre https; fora dele, o nome do programa. Pura.
 */
export function senhaPara(senhas: Senha[], onde: { url: string; urls?: string[]; processo: string }): { valor: string; usuario: string } | { falta: string } {
  if (!senhas.length) return { falta: "Não tenho a senha daqui guardada." };
  const urls = onde.urls?.length ? onde.urls : onde.url ? [onde.url] : [];
  if (urls.length) {
    const lugares: string[] = [];
    for (const u of urls) {
      try { const x = new URL(u); if (x.protocol !== "https:") return { falta: "Esta página não é segura (sem https), então não coloquei a senha." }; lugares.push(x.hostname.toLowerCase().replace(/^www\./, "")); }
      catch { return { falta: "Não consegui conferir o endereço desta página." }; }
    }
    const s = senhas.find((s) => s.onde.includes(".") && lugares.every((h) => h === s.onde || h.endsWith(`.${s.onde}`)));
    return s ? { valor: s.senha, usuario: s.usuario } : { falta: `Não tenho senha guardada para ${lugares[0]}.` };
  }
  if (/^(chrome|msedge|firefox|opera|brave|vivaldi|arc)$/i.test(onde.processo)) return { falta: "Não consegui conferir o endereço desta página." };
  const s = senhas.find((s) => s.onde === onde.processo.toLowerCase().replace(/\.exe$/, ""));
  return s ? { valor: s.senha, usuario: s.usuario } : { falta: `Não tenho senha guardada para ${onde.processo || "este programa"}.` };
}
