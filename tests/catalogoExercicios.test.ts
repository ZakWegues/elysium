import { describe, expect, it } from "vitest";
import { CATALOGO, exercicioDoCatalogo } from "../src/services/catalogoExercicios";
import { mapaDosMusculos } from "../src/services/desenhoExercicio";

describe("catálogo dos exercícios (20/12)", () => {
  it("acha pelo nome como as fichas escrevem", () => {
    const casos: [string, string][] = [
      ["Supino Sentado (Máquina)", "supino-maquina"], ["Crucifixo (Máquina)", "crucifixo-maquina"], ["Voador", "crucifixo-maquina"],
      ["Rosca Direta (Halter)", "rosca-direta-halter"], ["Rosca por Trás do Corpo (Cabo)", "rosca-tras-cabo"], ["Rosca Scott (Máquina)", "rosca-scott"],
      ["Leg Press 45° (Máquina)", "leg-press"], ["Cadeira Extensora (Máquina)", "cadeira-extensora"], ["Cadeira Adutora (Máquina)", "cadeira-adutora"],
      ["Panturrilha em Pé (Máquina)", "panturrilha-pe"], ["Panturrilha Sentado (Máquina)", "panturrilha-sentado"], ["Puxada Alta (Cabo)", "puxada-alta"],
      ["Remada Iso-Lateral (Máquina)", "remada-maquina"], ["Desenvolvimento de Ombros (Halter)", "desenvolvimento-halter"], ["Tríceps na Polia com Corda", "triceps-corda"],
      ["Elevação Lateral (Halter)", "elevacao-lateral"], ["Encolhimento (Halter)", "encolhimento"], ["Esteira", "esteira"],
      ["Cadeira Flexora (Máquina)", "cadeira-flexora"], ["Elevação Pélvica (Máquina)", "elevacao-pelvica"],
    ];
    for (const [nome, id] of casos) expect(exercicioDoCatalogo(nome)?.id, nome).toBe(id);
    expect(exercicioDoCatalogo("Farmer walk")).toBeNull();
  });
  it("biblioteca maior (21/12): cada nome cai nele mesmo e os parecidos não se misturam", () => {
    for (const c of CATALOGO) expect(exercicioDoCatalogo(c.nome)?.id, c.nome).toBe(c.id);
    const casos: [string, string][] = [["Agachamento Hack", "agachamento-hack"], ["Crucifixo inverso (máquina)", "crucifixo-inverso"], ["Rosca direta", "rosca-direta-halter"], ["Rosca Direta (Barra W)", "rosca-barra"], ["Levantamento terra romeno", "stiff"], ["Abdominal infra", "elevacao-pernas"]];
    for (const [nome, id] of casos) expect(exercicioDoCatalogo(nome)?.id, nome).toBe(id);
  });
  it("todo exercício tem passos, músculo principal e id único", () => {
    expect(new Set(CATALOGO.map((c) => c.id)).size).toBe(CATALOGO.length);
    for (const c of CATALOGO) { expect(c.passos.length, c.id).toBeGreaterThanOrEqual(3); expect(c.primarios.length, c.id).toBeGreaterThan(0); }
  });
  it("mapa acende só os músculos do exercício", () => {
    const svg = mapaDosMusculos(["peito"], ["triceps"]);
    expect(svg.startsWith("<svg")).toBe(true);
    expect((svg.match(/fill="currentColor"\/>/g) ?? []).length).toBe(2);
    expect((svg.match(/fill-opacity=".45"/g) ?? []).length).toBe(2);
  });
});
