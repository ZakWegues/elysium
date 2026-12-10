import { describe, expect, it } from "vitest";
import { lerLinhaDeContadores } from "../src/services/contadoresVivos";

describe("GPU e rede do Monitor (09/12)", () => {
  it("lê a linha do PowerShell e limita o que não faz sentido", () => {
    expect(lerLinhaDeContadores('{"gpu":37.25,"gpuTemp":47.4,"down":1200,"up":85}')).toEqual({
      gpu_pct: 37.3, gpu_temp: 47.4, net_down_kbps: 1200, net_up_kbps: 85,
    });
    expect(lerLinhaDeContadores('{"gpu":250,"gpuTemp":null,"down":-1,"up":"x"}')).toEqual({
      gpu_pct: 100, gpu_temp: null, net_down_kbps: null, net_up_kbps: null,
    });
    expect(lerLinhaDeContadores("lixo")).toBeNull();
  });
});
