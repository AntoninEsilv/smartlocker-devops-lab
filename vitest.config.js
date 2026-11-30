import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    // Integration tests talk to MongoDB Atlas over the network: allow some latency
    testTimeout: 20000,
    hookTimeout: 30000,
    coverage: {
      provider: 'v8',
      include: ['src/**/*.js']
    }
  }
})
