import { describe, expect, it } from "vitest";
import { blocoDoApp, paginaPedida, perguntaSobreOApp, resumoDasReleases, SECOES, secoesDaPergunta, telaDaPergunta } from "../src/services/manualDoApp";

const NOTAS = `## Novidades
- Tema Básico: o novo padrão, chapado e limpo.
- Ao vivo em segundo plano: a conversa continua com o app fechado.

## Mudanças
- Ely sem o PC mais rápida: a resposta aparece aos poucos.

## Para testar
- Ajustes → Aparência: Básico em Claro.

versionCode 52`;

describe("manual do app (13/12 noite)", () => {
  it("o erro que ele viu: Google Agenda não tem caminho no celular, e a regra proíbe inventar", () => {
    const b = blocoDoApp("onde eu ligo o google agenda?", "", "");
    expect(b).toContain("NÃO dá para ligar pelo celular");
    expect(b).toMatch(/Nunca invente menu/);
    expect(b).toMatch(/PRIMEIRO no celular/);
  });

  it("celular primeiro; o PC só quando ele fala do PC", () => {
    expect(secoesDaPergunta("onde fica o tema escuro?")[0].id).toBe("cel-aj-aparencia");
    expect(secoesDaPergunta("onde ficam os ajustes no pc, no desktop?")[0].id).toBe("pc-ajustes");
    expect(secoesDaPergunta("como ligo a bolha por cima dos apps")[0].id).toBe("cel-aj-avisos");
  });

  it("conversa comum não leva o manual (não gasta token)", () => {
    expect(perguntaSobreOApp("troco a placa-mãe A520M por uma B550?")).toBe(false);
    expect(blocoDoApp("qual a capital da França?", "", "x")).toBe("");
    expect(perguntaSobreOApp("o que mudou na última atualização?")).toBe(true);
  });

  it("histórico só entra quando pergunta de versão/novidade/problema", () => {
    expect(blocoDoApp("o que mudou na última atualização?", "", "- Celular 2.29.0: Tema Básico")).toContain("Celular 2.29.0");
    expect(blocoDoApp("onde fica o tema?", "", "- Celular 2.29.0: Tema Básico")).not.toContain("Celular 2.29.0");
  });

  it("releases → uma linha por versão, sem o Para testar", () => {
    const r = resumoDasReleases(
      [{ tag_name: "v2.29.0", published_at: "2026-12-13T15:00:00Z", body: NOTAS }],
      [{ tag_name: "v2.76.1", published_at: "2026-12-12T10:00:00Z", body: "## Novidades\n- **OpenRouter:** entra no lugar do Mistral." }],
    );
    expect(r.split("\n")[0]).toBe("- Celular 2.29.0 (13/12/2026): Tema Básico; Ao vivo em segundo plano; Ely sem o PC mais rápida");
    expect(r.split("\n")[1]).toBe("- PC 2.76.1 (12/12/2026): OpenRouter");
    expect(r).not.toContain("Claro");
  });

  it("me leva lá: as páginas que ele pede", () => {
    expect(paginaPedida("me leva para a página de monitorar o PC")).toEqual({ tela: "pc/monitor", rotulo: "Monitor do PC" });
    expect(paginaPedida("Ely, abre os ajustes de aparência")?.tela).toBe("ajustes/aparencia");
    expect(paginaPedida("abre a tela de notificações")?.tela).toBe("ajustes/avisos");
    expect(paginaPedida("vai pro trackpad")?.tela).toBe("pc/trackpad");
    expect(paginaPedida("abre os ajustes")?.tela).toBe("ajustes");
    // App de fora e conversa não são página do app.
    expect(paginaPedida("abre o YouTube")).toBeNull();
    expect(paginaPedida("abre o spotify no pc")).toBeNull();
    expect(paginaPedida("o monitor do pc está alto?")).toBeNull();
  });

  it("onde fica → o botão leva à página", () => {
    expect(telaDaPergunta("onde fica o modo escuro?")).toEqual({ tela: "ajustes/aparencia", rotulo: "Aparência" });
    expect(telaDaPergunta("o que é o tema básico?")).toBeNull();
  });

  it("toda seção com tela aponta para uma página conhecida", () => {
    const conhecidas = /^(inicio|chat|hoje|estudo|academia|pc|ajustes|pc\/(monitor|processos|programas|janelas|armazenamento|energia|transferencia|spotify|lembretes|trackpad)|tour|ajustes\/(pc|aparencia|ely|modos|memoria|avisos|pareamento|sobre|lume|shizuku))$/;
    for (const s of SECOES) if (s.tela) expect(s.tela).toMatch(conhecidas);
  });
});
