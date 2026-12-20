import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
export default defineConfig({ base: process.env.VITE_DEMO === '1' ? './' : '/', plugins: [react()] })
