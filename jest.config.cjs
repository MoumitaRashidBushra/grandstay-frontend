/** @type {import('jest').Config} */
// Unit tests run through scripts/jest.cjs. Babel emits CommonJS, so this
// config does not use Jest's ESM loader.
module.exports = {
  testEnvironment: "jsdom",
  roots: ["<rootDir>/src"],
  testMatch: ["**/*.test.ts", "**/*.test.tsx"],
  setupFiles: ["<rootDir>/src/test/jest-env.cjs"],
  setupFilesAfterEnv: ["<rootDir>/src/test/setup.ts"],
  moduleNameMapper: {
    "\\.(png|jpe?g|gif|svg|webp)$": "<rootDir>/src/test/fileMock.cjs",
  },
  transform: {
    "^.+\\.tsx?$": [
      "babel-jest",
      {
        babelrc: false,
        configFile: false,
        presets: [
          ["@babel/preset-env", { targets: { node: "current" } }],
          ["@babel/preset-react", { runtime: "automatic" }],
          "@babel/preset-typescript",
        ],
        plugins: ["./babel-plugin-import-meta-env.cjs"],
      },
    ],
  },
  collectCoverageFrom: [
    "src/**/*.{ts,tsx}",
    "!src/**/*.test.{ts,tsx}",
    "!src/test/**",
  ],
  coverageProvider: "v8",
  coverageReporters: ["text", "html"],
  coverageThreshold: {
    global: {
      statements: 15,
      branches: 5,
      functions: 7,
      lines: 15,
    },
  },
};
