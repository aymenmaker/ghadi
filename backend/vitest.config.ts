import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    // Les tests ont leur propre base : tes données de démonstration ne sont jamais touchées.
    env: { BD_NOM: 'ghadi_test', NODE_ENV: 'test' },
    globalSetup: './tests/preparer-base.ts',
    // Tous les fichiers utilisent la même base : on les lance l'un après l'autre.
    fileParallelism: false,
    testTimeout: 15_000,
  },
});
