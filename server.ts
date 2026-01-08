import { serve } from 'bun';
import { readdir } from 'fs/promises';
import { join } from 'path';

const PORT = 3000;

// Função para servir arquivos estáticos
async function serveStatic(path: string): Promise<Response | null> {
  try {
    const file = Bun.file(path);
    if (await file.exists()) {
      return new Response(file);
    }
  } catch (error) {
    console.error('Error serving file:', error);
  }
  return null;
}

serve({
  port: PORT,
  async fetch(req) {
    const url = new URL(req.url);
    let pathname = url.pathname;

    // Servir index.html na raiz
    if (pathname === '/') {
      pathname = '/index.html';
    }

    // Tentar servir da pasta public primeiro
    if (pathname.startsWith('/')) {
      const publicPath = join(process.cwd(), 'public', pathname);
      const response = await serveStatic(publicPath);
      if (response) return response;
    }

    // Servir arquivos TypeScript/TSX da pasta src
    if (pathname.startsWith('/src/')) {
      const srcPath = join(process.cwd(), pathname);
      try {
        const file = Bun.file(srcPath);
        if (await file.exists()) {
          // Bun transpila automaticamente TypeScript/TSX
          const transpiled = await Bun.build({
            entrypoints: [srcPath],
            target: 'browser',
            format: 'esm',
          });

          if (transpiled.outputs.length > 0) {
            return new Response(transpiled.outputs[0], {
              headers: {
                'Content-Type': 'application/javascript',
              },
            });
          }
        }
      } catch (error) {
        console.error('Error transpiling:', error);
      }
    }

    // Fallback para index.html (SPA routing)
    const indexPath = join(process.cwd(), 'public', 'index.html');
    const response = await serveStatic(indexPath);
    if (response) return response;

    return new Response('Not Found', { status: 404 });
  },
});

console.log(`🚀 Servidor rodando em http://localhost:${PORT}`);
console.log('📝 Abra o navegador e acesse a URL acima!');