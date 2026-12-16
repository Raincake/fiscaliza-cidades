#!/usr/bin/env python3
"""Servidor local do Fiscaliza Cidades (só para testes neste computador).

Uso: python3 servidor-local.py [porta]   (padrão 5240, só em 127.0.0.1)

Segurança e conforto:
- nunca lista pastas (devolve a página 404);
- nunca entrega nomes que começam com "_" ou "." (pastas internas, .git, .env…);
- a raiz "/" abre o index.html da raiz, que leva ao app;
- sem cache: o navegador sempre pega o JS e o CSS mais novos;
- erros 404 usam o 404.html da raiz, igual ao GitHub Pages;
- /publicado/ mostra a cópia pronta para publicar (pasta _publicar), se existir, sem abrir o site público.
"""
import http.server
import os
import sys
from functools import partial
from urllib.parse import unquote, urlsplit

RAIZ = os.path.dirname(os.path.abspath(__file__))
PAGINA_404 = os.path.join(RAIZ, '404.html')
PUBLICADO = '/publicado/'
PASTA_PUBLICADA = os.path.join(RAIZ, '_publicar')


class Manipulador(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Cache-Control', 'no-store')
        self.send_header('X-Content-Type-Options', 'nosniff')
        self.send_header('Referrer-Policy', 'strict-origin-when-cross-origin')
        super().end_headers()

    def translate_path(self, path):
        caminho = urlsplit(path).path
        if caminho.startswith(PUBLICADO):
            resto = caminho[len(PUBLICADO) - 1:]
            return super().translate_path(resto).replace(RAIZ, PASTA_PUBLICADA, 1)
        return super().translate_path(path)

    def _proibido(self):
        caminho = unquote(urlsplit(self.path).path)
        if caminho == PUBLICADO[:-1]:
            caminho = PUBLICADO
        if caminho.startswith(PUBLICADO):
            caminho = caminho[len(PUBLICADO) - 1:]
        partes = [p for p in caminho.split('/') if p]
        return any(p.startswith(('_', '.')) for p in partes)

    def send_head(self):
        if urlsplit(self.path).path == '/favicon.ico':
            # O ícone vem embutido em cada página; o pedido automático do navegador não vira erro.
            self.send_response(204)
            self.end_headers()
            return None
        if self._proibido():
            self.send_error(404)
            return None
        return super().send_head()

    def list_directory(self, path):
        # Pasta sem index.html: nunca lista o conteúdo.
        self.send_error(404)
        return None

    def send_error(self, code, message=None, explain=None):
        if code == 404 and os.path.isfile(PAGINA_404):
            with open(PAGINA_404, 'rb') as f:
                corpo = f.read()
            self.send_response(404)
            self.send_header('Content-Type', 'text/html; charset=utf-8')
            self.send_header('Content-Length', str(len(corpo)))
            self.end_headers()
            if self.command != 'HEAD':
                self.wfile.write(corpo)
            return
        super().send_error(code, message, explain)

    def log_message(self, formato, *args):
        sys.stderr.write('%s %s\n' % (self.log_date_time_string(), formato % args))


if __name__ == '__main__':
    porta = int(sys.argv[1]) if len(sys.argv) > 1 else 5240
    servidor = http.server.ThreadingHTTPServer(('127.0.0.1', porta), partial(Manipulador, directory=RAIZ))
    print(f'Fiscaliza Cidades em http://localhost:{porta}/  (Ctrl+C para parar)')
    try:
        servidor.serve_forever()
    except KeyboardInterrupt:
        pass
