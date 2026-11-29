import { defineConfig } from 'vite';
import preact from '@preact/preset-vite';
import { homologationPlugin } from './scripts/build/homolog-plugin';

// Ausente: build comum. Presente, mesmo vazia: build de homologação, validado pelo plugin.
const homologVersion = process.env.HOMOLOG_VERSION;

export default defineConfig({
  // Relativa em todo build: o de homologação é servido em sub-URL e só difere pela identificação.
  base: './',
  plugins: [preact(), homologVersion !== undefined && homologationPlugin(homologVersion)],
  build: { target: 'es2022', sourcemap: true },
});
