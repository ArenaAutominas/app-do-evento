import 'dotenv/config';
import http from 'http';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const GEMINI_KEY = process.env.GEMINI_API_KEY || process.env.API_KEY || '';

const ai = GEMINI_KEY
  ? new GoogleGenAI({
      apiKey: GEMINI_KEY,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    })
  : null;

const ALLOWED_AGENTS = new Set([
  'curator',
  'spatial_guide',
  'copilot',
  'guardian',
  'privacy_concierge',
  'exhibitor_copilot',
]);

async function startServer() {
  const app = express();
  const httpServer = http.createServer(app);
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      geminiConfigured: Boolean(ai),
    });
  });

  app.post('/api/agents/run', async (req, res) => {
    try {
      const { agent, systemInstruction, prompt } = req.body ?? {};

      if (
        typeof agent !== 'string' ||
        !ALLOWED_AGENTS.has(agent) ||
        typeof prompt !== 'string' ||
        prompt.trim().length === 0 ||
        prompt.length > 12000
      ) {
        res.status(400).json({ ok: false, fallbackRequired: true, reason: 'Parâmetros inválidos.' });
        return;
      }

      if (!ai) {
        res.status(200).json({
          ok: false,
          fallbackRequired: true,
          reason: 'Chave Gemini ausente no ambiente; utilizando Inteligência Local.',
        });
        return;
      }

      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: prompt,
        config: {
          systemInstruction:
            typeof systemInstruction === 'string' && systemInstruction.trim().length > 0
              ? systemInstruction
              : 'Responda sempre em Português do Brasil (pt-BR) natural e retorne apenas JSON válido.',
          responseMimeType: 'application/json',
        },
      });

      const rawText = (response.text ?? '').trim();
      if (!rawText) {
        res.status(200).json({ ok: false, fallbackRequired: true, reason: 'Resposta vazia do modelo.' });
        return;
      }

      const parsed = JSON.parse(rawText);
      res.status(200).json({
        ok: true,
        engineSource: 'gemini',
        data: parsed,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Erro ao consultar Gemini.';
      res.status(200).json({
        ok: false,
        fallbackRequired: true,
        reason: message,
      });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: {
          server: httpServer,
        },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Servidor App do Participante ativo na porta ${PORT}`);
  });
}

startServer().catch((error) => {
  console.error('Falha ao iniciar servidor:', error);
  process.exit(1);
});
