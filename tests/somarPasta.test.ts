import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { expect, it, vi } from "vitest";

vi.mock("electron", () => ({ app: { getPath: () => "C:/tmp" }, shell: {} }));
import { somarPasta } from "../src/actions/armazenamento";

it("soma a pasta inteira, não segue atalho e não cai em arquivo estranho", async () => {
  const raiz = fs.mkdtempSync(path.join(os.tmpdir(), "soma-"));
  try {
    fs.mkdirSync(path.join(raiz, "a", "b"), { recursive: true });
    fs.writeFileSync(path.join(raiz, "um"), Buffer.alloc(100));
    fs.writeFileSync(path.join(raiz, "a", "b", "dois"), Buffer.alloc(50));
    fs.symlinkSync(path.join(raiz, "some"), path.join(raiz, "a", "volta"), "junction");
    fs.symlinkSync(raiz, path.join(raiz, "a", "laco"), "junction");
    expect(await somarPasta(raiz)).toBe(150);
  } finally { fs.rmSync(raiz, { recursive: true, force: true }); }
  expect(await somarPasta(path.join(raiz, "nao-existe"))).toBe(0);
}, 20_000);
