import { describe, expect, it } from "vitest";
import { COMO_RESOLVER, SO_DELE } from "../src/services/lume/guias";
import { lugarDe, situacao } from "../src/services/lume/lugar";

describe("Lume: o que sabe de cada app", () => {
  // Nome que não existe na lista seria uma linha que nunca chega ao cérebro.
  const telas: [string, string, string?][] = [["Spotify Premium", "Spotify"], ["Discord", "Discord"], ["Pasta1 - Excel", "EXCEL"], ["OBS 30.2 - Perfil", "obs64"], ["Gerenciador de Tarefas", "Taskmgr"], ["NVIDIA App", "NVIDIA app"], ["Caixa de entrada - Gmail - Google Chrome", "chrome", "https://mail.google.com/mail/u/0/"], ["Carrinho - Google Chrome", "chrome", "https://www.kabum.com.br/carrinho"], ["Projeto - Visual Studio Code", "Code"], ["Painel de Controle", "explorer"]];
  it.each(telas)("%s traz a linha dele", (titulo, processo, url) => { const l = lugarDe({ titulo, processo }, url ?? ""); expect(Object.keys(SO_DELE), l.app).toContain(l.app); expect(situacao(l)).toContain(SO_DELE[l.app]); });
  it("toda linha é curta e de um app que o Lume reconhece", async () => {
    const fonte = (await import("node:fs")).readFileSync("src/services/lume/lugar.ts", "utf8");
    for (const [app, guia] of Object.entries(SO_DELE)) { expect(guia.length, app).toBeLessThanOrEqual(430); expect(fonte.includes(`\n${app}|`) || fonte.includes(`faz("${app}"`), app).toBe(true); }
    for (const [p, c] of Object.entries(COMO_RESOLVER)) expect(c.length, p).toBeLessThanOrEqual(260);
  });
});
