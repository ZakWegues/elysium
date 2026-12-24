import { describe, expect, it } from "vitest";
import { teclaDoAtalho } from "../src/services/teclaDoAtalho";

describe("tecla de segurar do atalho do Lume", () => {
  it.each([["Control+Shift+PageDown", 0x22], ["Control+Space", 0x20], ["Alt+F9", 0x78], ["Control+Shift+L", 0x4c], ["Alt+1", 0x31], ["Control+Ç", 0], ["", 0]])("%s", (a, vk) => { expect(teclaDoAtalho(a)).toBe(vk); });
});
