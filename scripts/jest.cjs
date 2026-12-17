#!/usr/bin/env node
// Stable entry for `npx jest` and `npm test`.
// Babel compiles this suite to CommonJS. Do not pass --experimental-vm-modules:
// React.lazy then receives a module namespace and the tests fail.

const { spawnSync } = require("node:child_process");
const { existsSync } = require("node:fs");
const path = require("node:path");

const jestBin = path.resolve(__dirname, "../node_modules/jest/bin/jest.js");

if (!existsSync(jestBin)) {
  console.error(
    "Jest is not installed. Run npm install in grandstay-frontend.",
  );
  process.exit(1);
}

const result = spawnSync(
  process.execPath,
  [...process.execArgv, jestBin, ...process.argv.slice(2)],
  { stdio: "inherit" },
);
process.exit(result.status === null ? 1 : result.status);
