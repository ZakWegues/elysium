/**
 * 29/11: um executável, dois papéis. `ELYSIUM.exe --despertador` é só o despertador (sem janela e
 * sem carregar o resto do app — ver `despertador/despertador.ts`); sem o argumento, o app inteiro.
 */
if (process.argv.includes("--despertador")) require("../despertador/despertador");
else require("./main");
