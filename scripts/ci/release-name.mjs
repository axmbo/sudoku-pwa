// @ts-check
// Nome de pré-versão (spec 006, CA-006-27). Uso: node scripts/ci/release-name.mjs <nome>

const PRERELEASE_NAME =
  /^v(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)-[0-9A-Za-z-]+(\.[0-9A-Za-z-]+)*$/;

/** @param {string} name */
export function isPrereleaseName(name) {
  return PRERELEASE_NAME.test(name);
}

if (import.meta.main) {
  const name = process.argv[2] ?? '';
  if (!isPrereleaseName(name)) {
    console.error(`"${name}" não é de pré-versão`);
    process.exit(1);
  }
}
