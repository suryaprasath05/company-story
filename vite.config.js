import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Relative base permits deployment to a GitHub Pages repository subpath.
export default defineConfig({ plugins: [react()], base: './' });
