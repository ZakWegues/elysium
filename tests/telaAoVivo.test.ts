import { describe, expect, it, vi } from "vitest";

vi.mock("electron", () => ({ app: { isPackaged: false }, BrowserWindow: class {}, desktopCapturer: {}, ipcMain: { on: () => {} }, screen: {}, session: {} }));
const { cursorNormalizado } = await import("../src/services/telaAoVivo");

describe("tela ao vivo (14/12)", () => {
  it("cursor em 0–1 dentro da tela principal, preso nas bordas", () => {
    const b = { x: 0, y: 0, width: 1920, height: 1080 };
    expect(cursorNormalizado({ x: 960, y: 540 }, b)).toEqual({ x: 0.5, y: 0.5 });
    expect(cursorNormalizado({ x: -50, y: 2000 }, b)).toEqual({ x: 0, y: 1 });
    expect(cursorNormalizado({ x: 2020, y: 100 }, { x: 1920, y: 0, width: 1920, height: 1080 })).toEqual({ x: 0.0521, y: 0.0926 });
  });
});
