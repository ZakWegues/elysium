import { app } from "electron";
import * as path from "node:path";

/**
 * 29/11: um executável, dois papéis. `ELYSIUM.exe --despertador` é só o despertador (sem janela e
 * sem carregar o resto do app — ver `despertador/despertador.ts`); sem o argumento, o app inteiro.
 *
 * 25/12: `npm run dev` usa pasta de dados própria (e a porta 4300, ver config.ts). Antes ele abria os dados
 * do app instalado e, com aquele aberto, fechava sem dizer por quê.
 */
if (process.argv.includes("--dev") && !app.isPackaged && !app.commandLine.hasSwitch("user-data-dir")) app.setPath("userData", path.join(app.getPath("appData"), "elysium-dev"));
if (process.argv.includes("--despertador")) require("../despertador/despertador");
else require("./main");
