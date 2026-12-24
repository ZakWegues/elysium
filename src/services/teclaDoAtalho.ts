const NOMES: Record<string, number> = { Space: 0x20, PageUp: 0x21, PageDown: 0x22, End: 0x23, Home: 0x24, Insert: 0x2d, Delete: 0x2e };
/** O código do Windows da última tecla do atalho ("Control+Shift+PageDown" → 0x22), para saber se ele a segura. 0 = não sei: vale só o toque. */
export function teclaDoAtalho(atalho: string): number {
  const t = atalho.split("+").pop() ?? "", f = /^F(\d{1,2})$/.exec(t);
  return NOMES[t] ?? (f && +f[1] >= 1 && +f[1] <= 24 ? 0x6f + Number(f[1]) : /^[A-Z0-9]$/.test(t) ? t.charCodeAt(0) : 0);
}
