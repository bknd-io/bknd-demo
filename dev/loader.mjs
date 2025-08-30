// Node ESM loader that remaps "node:sqlite" to your polyfill
export async function resolve(specifier, context, nextResolve) {
   if (specifier === "node:sqlite") {
      // Point to a file that provides the API you need
      return {
         url: new URL("./sqlite.mjs", import.meta.url).href,
         shortCircuit: true,
      };
   }
   return nextResolve(specifier, context);
}
