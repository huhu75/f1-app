const path = require("path");
const { getDefaultConfig } = require("expo/metro-config");

const config = getDefaultConfig(__dirname);

// Code partagé avec le site : règles de points, joueurs, saisons, accès aux données.
const sharedDir = path.resolve(__dirname, "../src/lib");
const isShared = (file) => file.startsWith(sharedDir + path.sep);

config.watchFolders = [...(config.watchFolders ?? []), sharedDir];

config.resolver.resolveRequest = (context, moduleName, platform) => {
  if (isShared(context.originModulePath)) {
    // Le client Supabase du site lit des variables NEXT_PUBLIC_* : l'app fournit le sien.
    if (moduleName === "./supabase") {
      return { type: "sourceFile", filePath: path.resolve(__dirname, "src/supabase.ts") };
    }
    // Les paquets npm viennent toujours de mobile/node_modules, jamais de ceux du site.
    if (!moduleName.startsWith(".") && !path.isAbsolute(moduleName)) {
      return context.resolveRequest(
        { ...context, originModulePath: path.resolve(__dirname, "package.json") },
        moduleName,
        platform
      );
    }
  }
  return context.resolveRequest(context, moduleName, platform);
};

module.exports = config;
