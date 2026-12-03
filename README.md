# 🪐 Planeto AI

Um assistente de chat com interface web, feito pela Planeto Studios e movido pelo Claude (API da Anthropic).

## Recursos

- Conversa em tempo real: a resposta aparece enquanto é gerada (streaming).
- Histórico salvo no navegador, com botão **Nova conversa**.
- Formatação Markdown nas respostas (negrito, listas, blocos de código, links).
- Sugestões de perguntas na tela inicial e layout que funciona no celular e no tablet.
- Pode ser instalado como **app com ícone** na tela inicial (PWA).
- Senha de acesso opcional (`APP_PASSWORD`).

## Como rodar

Requisitos: Node.js 22.9 ou superior.

```bash
npm install
cp .env.example .env   # depois coloque sua chave em ANTHROPIC_API_KEY
npm start
```

Abra <http://localhost:3000> no navegador.

A chave da API é criada em <https://console.anthropic.com>. Nunca envie o arquivo `.env` para o GitHub (ele já está no `.gitignore`).

## Usar no tablet ou celular como app (sem PC)

O servidor precisa ficar na internet; o tablet só abre o site e o instala como app.

### 1. Publicar no Render (gratuito)

1. Crie uma conta em <https://render.com> entrando com o GitHub.
2. Clique em **New → Blueprint** e escolha o repositório `Planeto-A-`. O Render lê o arquivo `render.yaml` e já configura tudo.
3. Quando pedir as variáveis, preencha:
   - `ANTHROPIC_API_KEY`: sua chave da API.
   - `APP_PASSWORD`: uma senha sua. **Use uma**, senão qualquer pessoa com o endereço gasta seus créditos.
4. Aguarde o deploy e copie o endereço, algo como `https://planeto-ai.onrender.com`.

No plano gratuito o servidor "dorme" depois de um tempo sem uso; a primeira mensagem depois disso pode demorar cerca de 1 minuto.

### 2. Instalar no tablet

- **Android (Chrome):** abra o endereço, toque em **⬇ Instalar app** no topo (ou menu ⋮ → **Instalar app** / **Adicionar à tela inicial**).
- **iPad / iPhone (Safari):** abra o endereço, toque em **Compartilhar** (quadrado com seta) → **Adicionar à Tela de Início**.

O ícone 🪐 aparece na tela inicial e o Planeto AI abre em tela cheia, como um app. Na primeira mensagem ele pede a senha e a guarda no aparelho.

## Estrutura

```
server.js          # servidor Express + rota /api/chat (chama o Claude com streaming)
public/index.html  # página do chat
public/style.css   # visual
public/app.js      # lógica do chat no navegador
public/sw.js       # service worker (permite instalar como app)
public/manifest.webmanifest  # nome, cores e ícones do app
public/icons/      # ícones do app
render.yaml        # configuração de publicação no Render
```

## Personalizar

- **Personalidade:** edite `SYSTEM_PROMPT` em `server.js`.
- **Modelo:** altere `MODEL` em `server.js` (padrão: `claude-opus-5-5`).
- **Cores:** altere as variáveis em `:root` no `public/style.css`.
