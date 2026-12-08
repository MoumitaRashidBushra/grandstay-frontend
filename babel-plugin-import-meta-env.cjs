// Jest compiles tests to CommonJS, which cannot parse import.meta.
// Vite reads VITE_* from import.meta.env; tests read the same names from a global.
module.exports = function importMetaEnvPlugin() {
  return {
    name: "import-meta-env",
    visitor: {
      MemberExpression(path) {
        const object = path.node.object;
        const property = path.node.property;

        if (
          path.node.computed ||
          object.type !== "MetaProperty" ||
          object.meta.name !== "import" ||
          object.property.name !== "meta" ||
          property.type !== "Identifier" ||
          property.name !== "env"
        ) {
          return;
        }

        path.replaceWithSourceString("globalThis.__IMPORT_META_ENV__");
      },
    },
  };
};
