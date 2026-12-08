const { TextDecoder, TextEncoder } = require("node:util");

global.TextDecoder = TextDecoder;
global.TextEncoder = TextEncoder;

globalThis.__IMPORT_META_ENV__ = {
  MODE: "test",
  DEV: true,
  PROD: false,
  SSR: false,
  VITE_API_BASE_URL: "http://localhost:3000/api/v1",
};
