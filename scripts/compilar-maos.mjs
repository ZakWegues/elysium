import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync } from "node:fs";
import path from "node:path";

// O programa das mãos do Lume (src/lume/maos.cs) vira dist/lume/maos.exe com o compilador que já vem
// no Windows (.NET 4). Assim o repositório não guarda um .exe.
const NET = path.join(process.env.WINDIR ?? "C:\\Windows", "Microsoft.NET\\Framework64\\v4.0.30319");
const csc = path.join(NET, "csc.exe");
if (process.platform !== "win32" || !existsSync(csc)) {
  console.error("Sem o compilador do .NET 4: o Lume não funciona neste build.");
  process.exit(process.platform === "win32" ? 1 : 0);
}
mkdirSync("dist/lume", { recursive: true });
execFileSync(csc, [
  "/nologo", "/optimize", "/target:exe", "/out:dist\\lume\\maos.exe", "/r:System.Drawing.dll", "/r:System.Web.Extensions.dll",
  ...["UIAutomationClient", "UIAutomationTypes", "WindowsBase"].map((d) => `/r:${path.join(NET, "WPF", d + ".dll")}`),
  // O leitor de texto do próprio Windows (leitor.cs) fala pelo WinRT.
  ...["Media", "Foundation", "Graphics", "Storage", "Globalization"].map((d) => `/r:${path.join(process.env.WINDIR ?? "C:\\Windows", "System32\\WinMetadata", `Windows.${d}.winmd`)}`),
  ...["System.Runtime", "System.Runtime.WindowsRuntime"].map((d) => `/r:${path.join(NET, d + ".dll")}`),
  "src\\lume\\maos.cs", "src\\lume\\leitor.cs",
], { stdio: "inherit" });
console.log("Mãos do Lume prontas em dist/lume/maos.exe");
