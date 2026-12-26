# Radar de Pautas · GitHub de Segurança

Gera um vídeo vertical 1080x1920 (um por vez, só depois da sua aprovação).

Gemini é para a voz. Nemotron (NVIDIA) é para montar o roteiro do vídeo.

## Publicar na Vercel
1. Suba esta pasta em um repositório e importe na Vercel (sem build).
2. Em Settings > Environment Variables, crie as obrigatórias:
   - `PANEL_PASSWORD` — senha do painel (a mesma para voz e roteiro)
   - `GEMINI_API_KEY` — chave do Gemini, para a voz
   - `NVIDIA_API_KEY` — chave da NVIDIA, para o roteiro com Nemotron
3. Opcionais:
   - `GEMINI_TTS_MODEL` (padrão `gemini-3.1-flash-tts-preview`)
   - `TTS_VOICE` (padrão `Kore`)
   - `NVIDIA_MODEL` (padrão `nvidia/nemotron-3-ultra-550b-a55b`)
   - `GITHUB_TOKEN` — opcional, mas recomendado: aumenta muito o limite de
     consultas ao GitHub (Tendências e leitura de repositório passam pelo
     proxy `/api/github`, com cache). Para criar: GitHub > Settings >
     Developer settings > Personal access tokens > Fine-grained tokens >
     Generate new token, acesso somente leitura a repositórios públicos
     (Public Repositories, read-only), validade longa. Cole o token só na
     Vercel (Environment Variables), nunca em chat nem no código.
4. Depois de salvar variáveis novas, faça redeploy para elas valerem.

## Usar
Link do repositório > conferir dados > preencher o que faz, diferencial e requisitos >
senha do painel > montar roteiro com esses dados ou com Nemotron >
gerar voz (ou enviar áudios) > revisar > aprovar > gerar.

O roteiro do Nemotron só usa os dados e comandos lidos na tela; se falhar,
o roteiro manual não é apagado. A frase do rodapé troca uma vez por parte.
Use o Chrome atualizado.

## Tendências, cores e publicar
- Tendências — IA em alta: busca repositórios recentes do GitHub por filtro
  (IA, Segurança/Red Team, Agentes), mais estrelas primeiro; tocar num
  resultado lê o repositório. Atalhos de vídeos em alta abrem buscas prontas
  no YouTube, Instagram e TikTok.
- Cores em gradiente: Instagram, Red Team, Cyber Roxo, Azul Neon,
  Verde Matrix, Dourado, Pôr do Sol, Oceano, Violeta & Rosa,
  Menta & Grafite, Coral & Vinho, Lavanda & Azul e Esmeralda & Ouro
  aplicam gradiente no fundo, faixa, título, rodapé e barra do vídeo.
- Publicar no Instagram/YouTube/TikTok: copia a legenda, baixa o vídeo e
  abre a página oficial de upload para você confirmar o post (no celular,
  usa o compartilhamento do aparelho quando disponível). Sem postagem
  automática e sem guardar senha.
