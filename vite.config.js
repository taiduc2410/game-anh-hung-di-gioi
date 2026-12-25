import { defineConfig } from 'vite';

export default defineConfig({
    base: './',
    publicDir: false,
    assetsInclude: ['**/*.glb', '**/*.gltf'],
    server: {
        watch: {
            ignored: ['**/assets/models/**']
        }
    },
    build: {
        outDir: 'dist',
        emptyOutDir: true
    }
});
