import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { naHora } from "../src/services/naHora";

beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); });

it("entrega a última na hora, renova por trás e só espera quando ficou velha demais", async () => {
  let n = 0;
  const ler = naHora(() => new Promise<number>((r) => setTimeout(() => r(++n), 3000)), 60_000, 600_000);
  const primeira = Promise.all([ler(), ler()]);
  await vi.advanceTimersByTimeAsync(3000);
  expect(await primeira).toEqual([1, 1]);
  await vi.advanceTimersByTimeAsync(70_000);
  expect(await ler()).toBe(1);
  await vi.advanceTimersByTimeAsync(3000);
  expect(await ler()).toBe(2);
  await vi.advanceTimersByTimeAsync(700_000);
  const velha = ler();
  await vi.advanceTimersByTimeAsync(3000);
  expect(await velha).toBe(3);
});

it("uma busca que falha não derruba a última leitura", async () => {
  let falha = false;
  const ler = naHora(async () => { if (falha) throw new Error("sem resposta"); return "ok"; }, 1000, 60_000);
  expect(await ler()).toBe("ok");
  falha = true;
  await vi.advanceTimersByTimeAsync(5000);
  expect(await ler()).toBe("ok");
});
