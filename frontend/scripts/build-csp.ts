// Usage : node scripts/build-csp.ts <dossier du site> <fichier Nginx à écrire>
// (npm run csp, après npm run build). Lancé par Node directement, sans compilation :
// Node 22 retire lui-même les types (d'où l'extension .ts dans l'import).

import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { buildPolicy, findUnhashable, hashScript, inlineScripts, nginxDirective } from "./csp.ts";

const [siteDir, outputFile] = process.argv.slice(2);
if (!siteDir || !outputFile) {
  console.error("Usage : node scripts/build-csp.ts <dossier du site> <fichier Nginx>");
  process.exit(2);
}

const pages = readdirSync(siteDir, { recursive: true, encoding: "utf8" })
  .filter((file) => file.endsWith(".html"))
  .map((file) => join(siteDir, file));

if (pages.length === 0) {
  console.error(`Aucune page HTML dans ${siteDir} : lancer npm run build d'abord.`);
  process.exit(1);
}

const hashes = new Set<string>();
const problems: string[] = [];
for (const page of pages) {
  const html = readFileSync(page, "utf8");
  for (const code of inlineScripts(html)) hashes.add(hashScript(code));
  for (const tag of findUnhashable(html)) problems.push(`${page} : ${tag.slice(0, 120)}`);
}

if (problems.length > 0) {
  console.error("Code en ligne impossible à autoriser par empreinte (la CSP le bloquerait) :");
  for (const problem of problems) console.error(`  ${problem}`);
  process.exit(1);
}

writeFileSync(outputFile, nginxDirective(buildPolicy(hashes)));
console.log(`CSP : ${pages.length} pages, ${hashes.size} scripts en ligne autorisés -> ${outputFile}`);
