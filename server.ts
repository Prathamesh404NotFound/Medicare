import 'dotenv/config';
import express from 'express';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === 'production';

function getGeminiClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, timestamp: new Date().toISOString() });
  });

  app.post('/api/insights/analyze', async (req, res) => {
    try {
      const { question, summaryContext, language } = req.body ?? {};
      if (typeof question !== 'string' || question.trim().length < 3) {
        return res.status(400).json({ error: 'Please enter a specific question (at least 3 characters).' });
      }
      if (question.length > 1200) {
        return res.status(400).json({ error: 'Question is too long (maximum 1200 characters).' });
      }

      const ai = getGeminiClient();
      if (!ai) {
        return res.status(503).json({
          error: 'Gemini API key is not configured on the server. Configure GEMINI_API_KEY in Settings > Secrets to use Smart Thinking Insights.',
          code: 'API_KEY_MISSING',
        });
      }

      const safeContext =
        typeof summaryContext === 'string' ? summaryContext.slice(0, 6000) : 'No summary context provided.';
      const targetLang =
        language === 'hi' ? 'Hindi' : language === 'mr' ? 'Marathi' : 'English';

      const systemInstruction = [
        'You are an informational medication-schedule and adherence organizer inside MediCare.',
        'Strict safety rules:',
        '1. Never diagnose conditions, prescribe medicines, or recommend changing medication dosages.',
        '2. Focus strictly on practical adherence habits, reminder timing organization, refill readiness, and questions the user can ask their licensed doctor or pharmacist.',
        '3. Always remind the user in one concise closing sentence to consult their doctor or pharmacist for medical advice.',
        `4. Respond clearly in ${targetLang}.`,
      ].join('\n');

      const interaction = await ai.interactions.create({
        model: 'gemini-4-carbon',
        input: `User Question:\n${question.trim()}\n\nUser Schedule & Adherence Context:\n${safeContext}`,
        system_instruction: systemInstruction,
        generation_config: {
          thinking_level: 'high',
        },
        store: false,
      });

      const thoughtSummaries = (interaction.steps ?? [])
        .filter((s) => s.type === 'thought')
        .map((s) =>
          (s.summary ?? [])
            .filter((block) => block.type === 'text')
            .map((block) => block.text)
            .join(''),
        )
        .filter(Boolean);

      return res.json({
        answer: interaction.output_text || 'No response generated.',
        thoughtSummaries,
        model: 'gemini-4-carbon',
      });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      const statusMatch = message.match(/\b(400|401|403|404|429|500|503)\b/);
      const statusCode = statusMatch ? Number(statusMatch[1]) : 500;

      if (statusCode === 429 || message.includes('RESOURCE_EXHAUSTED')) {
        return res.status(429).json({
          error: 'Deep thinking insights use Gemini 4 Carbon, which requires a billing-enabled API key or higher quota. You can select a billing-enabled key in Settings > Secrets.',
          code: 'RESOURCE_EXHAUSTED',
        });
      }
      if (statusCode === 403 || statusCode === 400 || message.includes('API_KEY_INVALID')) {
        return res.status(statusCode).json({
          error: 'The configured API key cannot access Gemini 4 Carbon. Please verify your key in Settings > Secrets.',
          code: 'API_KEY_ERROR',
        });
      }
      return res.status(500).json({
        error: 'Unable to analyze insights right now. Please try again shortly.',
      });
    }
  });

  app.post('/api/contact', (req, res) => {
    const { name, email, subject, message } = req.body ?? {};
    if (
      typeof name !== 'string' ||
      !name.trim() ||
      typeof email !== 'string' ||
      !email.includes('@') ||
      typeof subject !== 'string' ||
      !subject.trim() ||
      typeof message !== 'string' ||
      message.trim().length < 5
    ) {
      return res.status(400).json({ error: 'Please complete all required fields with valid details.' });
    }
    return res.json({
      received: true,
      referenceId: `MC-${Date.now().toString(36).toUpperCase()}`,
      receivedAt: new Date().toISOString(),
    });
  });

  app.post('/api/caregiver/notify', (req, res) => {
    const { caregiverName, caregiverEmail, includeMedicineName, medicineName, scheduledTime } =
      req.body ?? {};
    if (typeof caregiverEmail !== 'string' || !caregiverEmail.includes('@')) {
      return res.status(400).json({ error: 'Valid caregiver email is required.' });
    }
    const payloadPreview = includeMedicineName
      ? `Missed dose alert for ${medicineName || 'scheduled medication'} at ${scheduledTime || 'scheduled time'}`
      : `Missed dose alert recorded at ${scheduledTime || 'scheduled time'} (medication details hidden per privacy settings)`;

    return res.json({
      queued: true,
      deliveryMode: 'in_app_audit',
      note: `Alert logged for ${caregiverName || caregiverEmail}. External email/SMS relay requires configuring an email provider or Firebase Cloud Functions.`,
      preview: payloadPreview,
      timestamp: new Date().toISOString(),
    });
  });

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexPath = path.join(distDir, 'index.html');
      if (fs.existsSync(indexPath)) {
        res.sendFile(indexPath);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`MediCare server listening on http://localhost:${PORT}`);
  });
}

startServer();
