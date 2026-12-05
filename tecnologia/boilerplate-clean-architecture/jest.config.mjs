/** @type {import('jest').Config} */
export default {
  preset: "ts-jest/presets/default-esm",
  testEnvironment: "node",
  extensionsToTreatAsEsm: [".ts"],
  testMatch: ["**/src/pruebas/**/*.pruebas.ts"],
  moduleNameMapper: {
    "^(\\.{1,2}/.*)\\.ts$": "$1",
  },
  transform: {
    "^.+\\.tsx?$": [
      "ts-jest",
      {
        useESM: true,
        tsconfig: "tsconfig.pruebas.json",
      },
    ],
  },
  collectCoverage: true,
  collectCoverageFrom: [
    "src/**/*.ts",
    "!src/pruebas/**/*.ts",
    "!src/demo.ts",
  ],
  coverageThreshold: {
    "src/**/dominio/**/*.ts": { lines: 80 },
    "src/**/aplicacion/**/*.ts": { lines: 80 },
  },
  coverageDirectory: "coverage",
  coverageReporters: ["text", "html", "lcov"],
};
