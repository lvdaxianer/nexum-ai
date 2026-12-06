import solid from "vite-plugin-solid"
import { defineConfig } from "vite"

export default defineConfig({
  root: "example",
  plugins: [solid()],
  server: { port: 5199, strictPort: true },
})
