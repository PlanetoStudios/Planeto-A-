# 🪐 Planeto AI

Um assistente de chat com interface web, feito pela Planeto Studios e movido pelo Claude (API da Anthropic).

## Recursos

- Conversa em tempo real: a resposta aparece enquanto é gerada (streaming).
- Histórico salvo no navegador, com botão **Nova conversa**.
- Formatação Markdown nas respostas (negrito, listas, blocos de código, links).
- Sugestões de perguntas na tela inicial e layout que funciona no celular.

## Como rodar

Requisitos: Node.js 20.12 ou superior.

```bash
npm install
cp .env.example .env   # depois coloque sua chave em ANTHROPIC_API_KEY
npm start
```

Abra <http://localhost:3000> no navegador.

A chave da API é criada em <https://console.anthropic.com>. Nunca envie o arquivo `.env` para o GitHub (ele já está no `.gitignore`).

## Estrutura

```
server.js          # servidor Express + rota /api/chat (chama o Claude com streaming)
public/index.html  # página do chat
public/style.css   # visual
public/app.js      # lógica do chat no navegador
```

## Personalizar

- **Personalidade:** edite `SYSTEM_PROMPT` em `server.js`.
- **Modelo:** altere `MODEL` em `server.js` (padrão: `claude-opus-5-5`).
- **Cores:** altere as variáveis em `:root` no `public/style.css`.
