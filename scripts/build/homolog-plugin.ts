import type { Plugin } from 'vite';
import { isPrereleaseName } from '../ci/release-name.mjs';

/** Identificação do build de homologação (spec 006, CA-006-30 a 32). */
export function homologationPlugin(version: string): Plugin {
  // Falha ao carregar a config: nunca sai versão sem identificação e sem `noindex`.
  if (version === '') throw new Error('HOMOLOG_VERSION presente e vazia');
  if (!isPrereleaseName(version)) {
    throw new Error(`HOMOLOG_VERSION: "${version}" não é de pré-versão`);
  }

  return {
    name: 'homologation',
    transformIndexHtml: () => [
      { tag: 'meta', attrs: { name: 'robots', content: 'noindex, nofollow' }, injectTo: 'head' },
      // O nome validado não tem caractere que precise de escape em HTML.
      {
        tag: 'header',
        attrs: { class: 'homolog' },
        children: `Homologação: ${version}`,
        injectTo: 'body-prepend',
      },
    ],
  };
}
