import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  worker: { format: 'es' },
  test: { include: ['src/**/*.test.ts', 'src/**/*.test.tsx'] },
  // Browser audits write downloads here; Windows can briefly lock them while saving.
  server: { watch: { ignored: ['**/dist-check/**', '**/.verification/**'] } },
})
