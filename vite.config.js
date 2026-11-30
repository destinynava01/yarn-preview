// Vite is the tool that runs your site while you work on it (`npm run dev`) and packs it up for the internet
// (`npm run build`). You almost never need to touch this file.
//   react()        lets Vite understand React's .jsx files
//   tailwindcss()  turns Tailwind class names (like "text-xl font-bold") into real CSS
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
})
