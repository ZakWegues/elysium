import Store from "electron-store";

/**
 * 26/12: o que o celular cria sem internet nasce com um id provisório. Se a resposta do PC se perde no
 * caminho, ele manda de novo; aqui fica qual id de verdade cada provisório ganhou, para não criar duas
 * vezes (nem ressuscitar o que já foi apagado aqui).
 */
const store = new Store<{ ids: Record<string, string> }>({ name: "nascidos-na-rua", defaults: { ids: {} } });
const MAXIMO = 500;

export function idDoNascido(tempId: unknown): string | undefined {
  return typeof tempId === "string" ? store.get("ids", {})[tempId] : undefined;
}

export function anotarNascido(tempId: unknown, id: string): void {
  if (typeof tempId !== "string" || !tempId || tempId.length > 60) return;
  store.set("ids", Object.fromEntries([...Object.entries(store.get("ids", {})), [tempId, id]].slice(-MAXIMO)));
}
