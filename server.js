import express from "express";
import Anthropic from "@anthropic-ai/sdk";
import { createHash, timingSafeEqual } from "node:crypto";

const PORT = process.env.PORT || 3000;
const MODEL = "claude-opus-5-5";
const MAX_HISTORY = 40; // número máximo de mensagens enviadas por requisição
const MAX_CHARS = 20000; // tamanho máximo de cada mensagem
// Se definida, só quem souber esta senha consegue conversar (recomendado quando o site é público).
const APP_PASSWORD = process.env.APP_PASSWORD || "";

const SYSTEM_PROMPT = `Você é o Planeto AI, um assistente de chat simpático, curioso e prestativo, criado pela Planeto Studios.
- Responda no mesmo idioma do usuário (por padrão, português do Brasil).
- Seja claro e direto; use Markdown (listas, negrito, blocos de código) quando ajudar a leitura.
- Se não souber algo, diga isso com honestidade em vez de inventar.`;

// O cliente lê ANTHROPIC_API_KEY (ou um login feito com `ant auth login`).
const client = new Anthropic();
const app = express();

app.use(express.json({ limit: "1mb" }));
app.use(express.static("public"));

function validarMensagens(messages) {
  if (!Array.isArray(messages) || messages.length === 0) return null;
  const limpas = messages.slice(-MAX_HISTORY).map((m) => ({
    role: m?.role === "assistant" ? "assistant" : "user",
    content: String(m?.content ?? "").slice(0, MAX_CHARS),
  }));
  // A conversa deve começar e terminar com uma mensagem do usuário.
  while (limpas.length && limpas[0].role !== "user") limpas.shift();
  if (!limpas.length || limpas.at(-1).role !== "user") return null;
  if (limpas.some((m) => !m.content.trim())) return null;
  return limpas;
}

function senhaCorreta(recebida) {
  if (!APP_PASSWORD) return true;
  const hash = (v) => createHash("sha256").update(String(v)).digest();
  return timingSafeEqual(hash(recebida ?? ""), hash(APP_PASSWORD));
}

app.post("/api/chat", async (req, res) => {
  if (!senhaCorreta(req.get("X-Planeto-Senha"))) {
    return res.status(401).json({ error: "Senha incorreta." });
  }
  const messages = validarMensagens(req.body?.messages);
  if (!messages) {
    return res.status(400).json({ error: "Mensagens inválidas." });
  }

  // Server-Sent Events: envia o texto aos poucos, conforme é gerado.
  res.writeHead(200, {
    "Content-Type": "text/event-stream; charset=utf-8",
    "Cache-Control": "no-cache",
    Connection: "keep-alive",
  });
  const enviar = (evento, dados) =>
    res.write(`event: ${evento}\ndata: ${JSON.stringify(dados)}\n\n`);

  const stream = client.beta.messages.stream({
    model: MODEL,
    max_tokens: 64000,
    system: SYSTEM_PROMPT,
    output_config: { effort: "low" }, // conversa: respostas rápidas
    // Se o modelo recusar por política de segurança, a API tenta outro modelo automaticamente.
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    messages,
  });

  res.on("close", () => stream.abort());

  try {
    for await (const event of stream) {
      if (event.type === "content_block_delta" && event.delta.type === "text_delta") {
        enviar("delta", { text: event.delta.text });
      }
    }
    const final = await stream.finalMessage();
    if (final.stop_reason === "refusal") {
      enviar("delta", { text: "\n\n_Desculpe, não posso ajudar com esse pedido._" });
    } else if (final.stop_reason === "max_tokens") {
      enviar("delta", { text: "\n\n_(resposta interrompida por ser muito longa)_" });
    }
    enviar("done", {});
  } catch (err) {
    if (stream.aborted) return; // o usuário fechou a página ou cancelou
    let msg = "Ocorreu um erro ao falar com a IA. Tente novamente.";
    if (err instanceof Anthropic.AuthenticationError) {
      msg = "Chave da API inválida ou ausente. Configure ANTHROPIC_API_KEY no arquivo .env.";
    } else if (err instanceof Anthropic.RateLimitError) {
      msg = "Muitas requisições no momento. Aguarde um pouco e tente de novo.";
    } else if (err instanceof Anthropic.APIError) {
      msg = `Erro da API (${err.status ?? "?"}): ${err.message}`;
    }
    console.error(err);
    enviar("error", { error: msg });
  } finally {
    res.end();
  }
});

app.listen(PORT, () => {
  console.log(`🪐 Planeto AI rodando em http://localhost:${PORT}`);
  if (!process.env.ANTHROPIC_API_KEY) {
    console.warn("⚠️  ANTHROPIC_API_KEY não definida. Crie um arquivo .env (veja .env.example).");
  }
  if (!APP_PASSWORD) {
    console.warn("ℹ️  APP_PASSWORD não definida: qualquer pessoa com o endereço poderá usar o chat.");
  }
});
