// Planeto AI - lógica do chat no navegador
const chat = document.getElementById("chat");
const form = document.getElementById("form");
const texto = document.getElementById("texto");
const botaoEnviar = document.getElementById("enviar");
const boasVindas = document.getElementById("boas-vindas");

const CHAVE = "planeto-ai-conversa";
const CHAVE_SENHA = "planeto-ai-senha";

function lerSenha() {
  try { return localStorage.getItem(CHAVE_SENHA) || ""; } catch { return ""; }
}
function gravarSenha(senha) {
  try { localStorage.setItem(CHAVE_SENHA, senha); } catch {}
}
let conversa = carregar();
let ocupado = false;

function carregar() {
  try { return JSON.parse(localStorage.getItem(CHAVE)) || []; } catch { return []; }
}
function salvar() {
  try { localStorage.setItem(CHAVE, JSON.stringify(conversa)); } catch {}
}

// --- Markdown simples e seguro (escapa HTML antes de formatar) ---
function escapar(s) {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}
function inline(s) {
  return s
    .replace(/`([^`]+)`/g, "<code>$1</code>")
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
    .replace(/(^|[^*])\*([^*\n]+)\*/g, "$1<em>$2</em>")
    .replace(/(^|\W)_([^_\n]+)_(?=\W|$)/g, "$1<em>$2</em>")
    .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');
}
function markdown(md) {
  const partes = md.split(/```/);
  return partes.map((parte, i) => {
    if (i % 2 === 1) {
      const codigo = parte.replace(/^[\w+-]*\n/, "");
      return `<pre><code>${escapar(codigo)}</code></pre>`;
    }
    const linhas = escapar(parte).split("\n");
    let html = "", lista = null, paragrafo = [];
    const fecharP = () => { if (paragrafo.length) { html += `<p>${inline(paragrafo.join("<br>"))}</p>`; paragrafo = []; } };
    const fecharL = () => { if (lista) { html += `</${lista}>`; lista = null; } };
    for (const linha of linhas) {
      let m;
      if ((m = linha.match(/^(#{1,6})\s+(.*)/))) {
        fecharP(); fecharL();
        const n = Math.min(m[1].length + 1, 3);
        html += `<h${n}>${inline(m[2])}</h${n}>`;
      } else if ((m = linha.match(/^\s*[-*]\s+(.*)/)) || (m = linha.match(/^\s*\d+\.\s+(.*)/))) {
        fecharP();
        const tipo = /^\s*\d+\./.test(linha) ? "ol" : "ul";
        if (lista !== tipo) { fecharL(); html += `<${tipo}>`; lista = tipo; }
        html += `<li>${inline(m[1])}</li>`;
      } else if (!linha.trim()) {
        fecharP(); fecharL();
      } else {
        fecharL(); paragrafo.push(linha);
      }
    }
    fecharP(); fecharL();
    return html;
  }).join("");
}

// --- Interface ---
function adicionarMensagem(role, conteudo, classeExtra = "") {
  boasVindas.hidden = true;
  const div = document.createElement("div");
  div.className = `msg ${role === "user" ? "usuario" : "ia"} ${classeExtra}`;
  div.innerHTML = `<div class="avatar">${role === "user" ? "🧑" : "🪐"}</div><div class="balao"></div>`;
  const balao = div.querySelector(".balao");
  if (role === "user") balao.textContent = conteudo;
  else balao.innerHTML = markdown(conteudo);
  chat.appendChild(div);
  rolar();
  return balao;
}
function rolar() { chat.scrollTop = chat.scrollHeight; }

function renderizarTudo() {
  chat.querySelectorAll(".msg").forEach((m) => m.remove());
  boasVindas.hidden = conversa.length > 0;
  for (const m of conversa) adicionarMensagem(m.role, m.content);
}

function ajustarAltura() {
  texto.style.height = "auto";
  texto.style.height = Math.min(texto.scrollHeight, 200) + "px";
}

async function enviar(mensagem) {
  mensagem = mensagem.trim();
  if (!mensagem || ocupado) return;
  ocupado = true; botaoEnviar.disabled = true;

  conversa.push({ role: "user", content: mensagem });
  salvar();
  adicionarMensagem("user", mensagem);
  texto.value = ""; ajustarAltura();

  const balao = adicionarMensagem("assistant", "");
  balao.classList.add("digitando");
  let resposta = "";
  let erro = null;

  try {
    const pedir = () => fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Planeto-Senha": lerSenha() },
      body: JSON.stringify({ messages: conversa }),
    });
    let r = await pedir();
    // Servidor protegido por senha: pede ao usuário e tenta de novo.
    while (r.status === 401) {
      const senha = prompt(lerSenha() ? "Senha incorreta. Digite a senha do Planeto AI:" : "Digite a senha do Planeto AI:");
      if (senha === null) throw new Error("É preciso a senha para conversar com o Planeto AI.");
      gravarSenha(senha);
      r = await pedir();
    }
    if (!r.ok || !r.body) {
      const dados = await r.json().catch(() => ({}));
      throw new Error(dados.error || `Erro ${r.status}`);
    }
    const leitor = r.body.getReader();
    const decodificador = new TextDecoder();
    let buffer = "";
    while (true) {
      const { value, done } = await leitor.read();
      if (done) break;
      buffer += decodificador.decode(value, { stream: true });
      const eventos = buffer.split("\n\n");
      buffer = eventos.pop();
      for (const bloco of eventos) {
        const tipo = bloco.match(/^event: (.*)$/m)?.[1];
        const dados = JSON.parse(bloco.match(/^data: (.*)$/m)?.[1] || "{}");
        if (tipo === "delta") {
          resposta += dados.text;
          balao.innerHTML = markdown(resposta);
          rolar();
        } else if (tipo === "error") {
          erro = dados.error;
        }
      }
    }
  } catch (e) {
    erro = e.message || "Falha de conexão com o servidor.";
  }

  balao.classList.remove("digitando");
  if (resposta) {
    conversa.push({ role: "assistant", content: resposta });
  } else {
    // Remove a pergunta sem resposta para manter a conversa válida.
    conversa.pop();
  }
  if (erro) {
    balao.parentElement.classList.add("erro");
    if (resposta) balao.insertAdjacentHTML("beforeend", `<p>⚠️ ${escapar(erro)}</p>`);
    else balao.textContent = "⚠️ " + erro;
  }
  salvar();
  ocupado = false; botaoEnviar.disabled = false;
  texto.focus();
}

form.addEventListener("submit", (e) => { e.preventDefault(); enviar(texto.value); });
texto.addEventListener("input", ajustarAltura);
texto.addEventListener("keydown", (e) => {
  if (e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); form.requestSubmit(); }
});
document.querySelectorAll(".sugestao").forEach((b) => b.addEventListener("click", () => enviar(b.textContent)));
document.getElementById("nova").addEventListener("click", () => {
  if (ocupado) return;
  conversa = []; salvar(); renderizarTudo(); texto.focus();
});

// --- App instalável (PWA) ---
if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => navigator.serviceWorker.register("/sw.js").catch(() => {}));
}
const botaoInstalar = document.getElementById("instalar");
let pedidoInstalacao = null;
window.addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault();
  pedidoInstalacao = e;
  botaoInstalar.hidden = false;
});
botaoInstalar.addEventListener("click", async () => {
  if (!pedidoInstalacao) return;
  pedidoInstalacao.prompt();
  await pedidoInstalacao.userChoice;
  pedidoInstalacao = null;
  botaoInstalar.hidden = true;
});
window.addEventListener("appinstalled", () => { botaoInstalar.hidden = true; });

renderizarTudo();
texto.focus();
