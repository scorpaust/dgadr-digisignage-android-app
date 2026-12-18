// Corre os testes em TypeScript com o ts-node do projeto, sem depender da
// sintaxe de variáveis de ambiente da shell (funciona em Windows e Linux).
const path = require("path");
process.env.TS_NODE_PROJECT = path.join(__dirname, "..", "tsconfig.test.json");
require("ts-node/register");
require("./schedule.test.ts");
require("./greetings.test.ts");
