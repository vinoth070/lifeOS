import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type, ThinkingLevel } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

// Simple per-IP in-memory rate limiter for AI routes (30 requests / 5 minutes)
const rateBuckets = new Map<string, { count: number; resetAt: number }>();
function checkRateLimit(ip: string): boolean {
  const now = Date.now();
  const bucket = rateBuckets.get(ip);
  if (!bucket || now > bucket.resetAt) {
    rateBuckets.set(ip, { count: 1, resetAt: now + 5 * 60 * 1000 });
    return true;
  }
  if (bucket.count >= 30) {
    return false;
  }
  bucket.count += 1;
  return true;
}

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error('GEMINI_API_KEY is not configured on the server.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function withTimeout<T>(promise: Promise<T>, ms = 12_000): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_resolve, reject) => {
        timer = setTimeout(() => reject(new Error('AI request timed out. Please try again.')), ms);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

async function withRetry<T>(fn: () => Promise<T>, maxAttempts = 2): Promise<T> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await withTimeout(fn(), 12_000);
    } catch (err) {
      lastError = err;
      if (attempt < maxAttempts) {
        await new Promise((r) => setTimeout(r, 350 * attempt));
      }
    }
  }
  throw lastError;
}

// Short-lived in-memory response cache (60s) to avoid repeated identical AI calls
const coachCache = new Map<string, { expiresAt: number; payload: Record<string, unknown> }>();

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '256kb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      status: 'ok',
      aiConfigured: Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY'),
      timestamp: new Date().toISOString(),
    });
  });

  // 1. Tamil & English Voice Transcript -> Structured Task Preview
  app.post('/api/ai/parse-voice', async (req: Request, res: Response) => {
    const clientIp = req.ip || 'local';
    if (!checkRateLimit(clientIp)) {
      res.status(429).json({ error: 'Too many requests. Please wait a few moments before trying again.' });
      return;
    }

    const { transcript, language, referenceDate, timezone } = req.body ?? {};
    if (typeof transcript !== 'string' || transcript.trim().length === 0 || transcript.length > 4000) {
      res.status(400).json({ error: 'Please provide a valid voice transcript (1 to 4000 characters).' });
      return;
    }

    const safeLang = language === 'ta' ? 'ta' : 'en';
    const safeDate =
      typeof referenceDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(referenceDate)
        ? referenceDate
        : new Date().toISOString().slice(0, 10);
    const safeTz = typeof timezone === 'string' && timezone.length <= 64 ? timezone : 'Asia/Kolkata';

    try {
      const ai = getAiClient();
      const systemInstruction = [
        'You are the LIFEOS voice task parser for an older adult user who speaks Tamil and/or English.',
        `Today's local reference date is ${safeDate} (timezone: ${safeTz}).`,
        'Extract all intended tasks or reminders from the transcript.',
        'Understand Tamil relative date phrases accurately: இன்று (today), நாளை / நாளைக்கு (tomorrow = referenceDate + 1 day), நாளை மறுநாள் (day after tomorrow = referenceDate + 2 days).',
        'Understand Tamil time phrases accurately: காலை (morning, AM), மதியம் (afternoon, PM), மாலை (evening, PM), இரவு (night, PM).',
        'Convert times to 24-hour HH:MM format. If time is not stated, return an empty string "" and set needsConfirmation=true with a clear short note.',
        'Preserve the task title cleanly in the same language the user spoke (Tamil if spoken in Tamil, English if spoken in English).',
        'Never invent tasks that were not mentioned in the transcript.',
      ].join(' ');

      const response = await withRetry(() =>
        ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: `Transcript (${safeLang}): "${transcript.trim()}"`,
          config: {
            systemInstruction,
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                detectedLanguage: { type: Type.STRING, description: 'en, ta, or mixed' },
                tasks: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      title: { type: Type.STRING },
                      plannedDate: { type: Type.STRING, description: 'YYYY-MM-DD' },
                      startTime: { type: Type.STRING, description: 'HH:MM or empty string' },
                      category: {
                        type: Type.STRING,
                        description: 'One of: personal, work, family, health, fitness, learning, finance, household, other',
                      },
                      priority: { type: Type.STRING, description: 'One of: low, medium, high' },
                      needsConfirmation: { type: Type.BOOLEAN },
                      ambiguityNote: { type: Type.STRING },
                    },
                    required: ['title', 'plannedDate', 'startTime', 'category', 'priority', 'needsConfirmation', 'ambiguityNote'],
                  },
                },
              },
              required: ['detectedLanguage', 'tasks'],
            },
          },
        }),
      );

      const rawText = (response.text ?? '{}').trim();
      const parsed = JSON.parse(rawText);
      const validCategories = new Set([
        'personal', 'work', 'family', 'health', 'fitness', 'learning', 'finance', 'household', 'other',
      ]);
      const validPriorities = new Set(['low', 'medium', 'high']);

      const sanitizedTasks = Array.isArray(parsed.tasks)
        ? parsed.tasks.slice(0, 15).map((item: Record<string, unknown>) => ({
            title: typeof item.title === 'string' ? item.title.trim().slice(0, 200) : '',
            plannedDate:
              typeof item.plannedDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(item.plannedDate)
                ? item.plannedDate
                : safeDate,
            startTime:
              typeof item.startTime === 'string' && /^\d{2}:\d{2}$/.test(item.startTime) ? item.startTime : '',
            category:
              typeof item.category === 'string' && validCategories.has(item.category) ? item.category : 'personal',
            priority:
              typeof item.priority === 'string' && validPriorities.has(item.priority) ? item.priority : 'medium',
            needsConfirmation: Boolean(item.needsConfirmation),
            ambiguityNote: typeof item.ambiguityNote === 'string' ? item.ambiguityNote.slice(0, 200) : '',
          })).filter((t: { title: string }) => t.title.length > 0)
        : [];

      res.json({
        detectedLanguage: typeof parsed.detectedLanguage === 'string' ? parsed.detectedLanguage : safeLang,
        tasks: sanitizedTasks,
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unable to parse voice input right now.';
      res.status(502).json({ error: message });
    }
  });

  // 2. AI Personal Life Coach & Mistake Pattern Analysis (Fast, Concise, Cached)
  app.post('/api/ai/coach', async (req: Request, res: Response) => {
    const clientIp = req.ip || 'local';
    if (!checkRateLimit(clientIp)) {
      res.status(429).json({ error: 'Too many requests. Please wait a few moments before trying again.' });
      return;
    }

    const { prompt, mode, language, context } = req.body ?? {};
    if (typeof prompt !== 'string' || prompt.trim().length === 0 || prompt.length > 2000) {
      res.status(400).json({ error: 'Please enter a valid question (1 to 2000 characters).' });
      return;
    }

    const safeLang = language === 'ta' ? 'ta' : 'en';
    const safeMode = typeof mode === 'string' ? mode.slice(0, 40) : 'general';
    const safeContextStr = JSON.stringify(context ?? {}).slice(0, 8000);

    const cacheKey = `${clientIp}|${safeLang}|${safeMode}|${prompt.trim().toLowerCase()}|${safeContextStr.length}`;
    const cached = coachCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      res.json(cached.payload);
      return;
    }

    try {
      const ai = getAiClient();
      const langInstruction =
        safeLang === 'ta'
          ? 'Respond completely in warm, respectful, natural, everyday Tamil Unicode (suitable for an elder/father). Keep every point short and clear.'
          : 'Respond in warm, respectful, simple everyday English suitable for an older adult. Keep every point short and clear.';

      const systemInstruction = [
        'You are the LIFEOS Personal Life Assistant.',
        langInstruction,
        'You deeply understand everyday English, natural Tamil Unicode, and Tanglish (Tamil written in English letters, e.g., "nalai morning walking", "iniki 500 rs selavu").',
        'Strict Rules:',
        '1. Use ONLY the actual recorded data provided in the user context JSON. NEVER invent personal activity records, expenses, meals, or tasks.',
        '2. If data for a topic is empty or missing, state clearly that no records exist yet instead of guessing.',
        '3. Never shame, blame, or negatively label the user. Be encouraging, calm, and practical.',
        '4. Never prescribe strict diets, extreme calorie cuts, supplements, or medical treatments. Gently advise consulting a qualified doctor for medical or dietary conditions.',
        '5. Never claim that you already saved or modified database records. If the user asks to create/reschedule a task, add a reminder, log an expense/income, create a goal, or draft a diary entry, populate suggestedAction cleanly so the app can show an editable confirmation card.',
        '6. If no database action is requested (pure advice, summary, or general question), set suggestedAction.actionType to "NONE" and leave other suggestedAction fields empty/zero.',
        '7. Keep the answer concise and fast to read: a 1-2 sentence summary, and at most 2 to 4 short bullet items in recordedFacts, calculatedStats, and practicalSuggestions.',
      ].join(' ');

      const response = await withRetry(() =>
        ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: `Mode: ${safeMode}\nUser request: ${prompt.trim()}\nUser recorded context JSON: ${safeContextStr}`,
          config: {
            systemInstruction,
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                summary: { type: Type.STRING },
                recordedFacts: { type: Type.ARRAY, items: { type: Type.STRING } },
                calculatedStats: { type: Type.ARRAY, items: { type: Type.STRING } },
                practicalSuggestions: { type: Type.ARRAY, items: { type: Type.STRING } },
                uncertaintyNote: { type: Type.STRING },
                suggestedAction: {
                  type: Type.OBJECT,
                  properties: {
                    actionType: {
                      type: Type.STRING,
                      description: 'One of: NONE, CREATE_TASK, UPDATE_TASK, COMPLETE_TASK, CREATE_REMINDER, ADD_EXPENSE, ADD_INCOME, CREATE_DIARY_DRAFT, CREATE_GOAL',
                    },
                    title: { type: Type.STRING },
                    date: { type: Type.STRING, description: 'YYYY-MM-DD or empty string' },
                    time: { type: Type.STRING, description: 'HH:MM or empty string' },
                    amountRupees: { type: Type.NUMBER },
                    category: { type: Type.STRING },
                    note: { type: Type.STRING },
                  },
                  required: ['actionType', 'title', 'date', 'time', 'amountRupees', 'category', 'note'],
                },
              },
              required: [
                'summary',
                'recordedFacts',
                'calculatedStats',
                'practicalSuggestions',
                'uncertaintyNote',
                'suggestedAction',
              ],
            },
          },
        }),
      );

      const rawText = (response.text ?? '{}').trim();
      const parsed = JSON.parse(rawText);
      const validActionTypes = new Set([
        'CREATE_TASK',
        'UPDATE_TASK',
        'COMPLETE_TASK',
        'CREATE_REMINDER',
        'ADD_EXPENSE',
        'ADD_INCOME',
        'CREATE_DIARY_DRAFT',
        'CREATE_GOAL',
      ]);

      const rawAction = parsed.suggestedAction as Record<string, unknown> | undefined;
      const sanitizedAction =
        rawAction &&
        typeof rawAction.actionType === 'string' &&
        validActionTypes.has(rawAction.actionType) &&
        typeof rawAction.title === 'string' &&
        rawAction.title.trim().length > 0
          ? {
              actionType: rawAction.actionType,
              title: rawAction.title.trim().slice(0, 200),
              date:
                typeof rawAction.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(rawAction.date)
                  ? rawAction.date
                  : undefined,
              time:
                typeof rawAction.time === 'string' && /^\d{2}:\d{2}$/.test(rawAction.time)
                  ? rawAction.time
                  : undefined,
              amountRupees:
                typeof rawAction.amountRupees === 'number' && Number.isFinite(rawAction.amountRupees) && rawAction.amountRupees > 0
                  ? Math.min(rawAction.amountRupees, 10_000_000)
                  : undefined,
              category: typeof rawAction.category === 'string' ? rawAction.category.slice(0, 40) : undefined,
              note: typeof rawAction.note === 'string' ? rawAction.note.slice(0, 500) : undefined,
            }
          : undefined;

      const payload = {
        summary: typeof parsed.summary === 'string' ? parsed.summary : '',
        recordedFacts: Array.isArray(parsed.recordedFacts) ? parsed.recordedFacts.slice(0, 5) : [],
        calculatedStats: Array.isArray(parsed.calculatedStats) ? parsed.calculatedStats.slice(0, 5) : [],
        practicalSuggestions: Array.isArray(parsed.practicalSuggestions) ? parsed.practicalSuggestions.slice(0, 5) : [],
        uncertaintyNote: typeof parsed.uncertaintyNote === 'string' ? parsed.uncertaintyNote : '',
        ...(sanitizedAction ? { suggestedAction: sanitizedAction } : {}),
      };

      // Cache for 60s (cap cache size to 100 entries)
      if (coachCache.size > 100) {
        coachCache.clear();
      }
      coachCache.set(cacheKey, { expiresAt: Date.now() + 60_000, payload });

      res.json(payload);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unable to reach AI Coach right now.';
      res.status(502).json({ error: message });
    }
  });

  if (!isProduction) {
    // HMR is intentionally disabled in this hosted dev environment.
    // Vite 8 still injects /@vite/client and attempts a port-24678 WebSocket unless intercepted,
    // so serve a faithful zero-WebSocket shim that preserves CSS updateStyle/removeStyle and hot context APIs.
    app.get('/@vite/client', (_req: Request, res: Response) => {
      res.type('application/javascript').send(`
const sheetsMap = new Map();
if ("document" in globalThis) {
  document.querySelectorAll("style[data-vite-dev-id]").forEach((el) => {
    sheetsMap.set(el.getAttribute("data-vite-dev-id"), el);
  });
}
let lastInsertedStyle;
export function updateStyle(id, content) {
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement("style");
    style.setAttribute("type", "text/css");
    style.setAttribute("data-vite-dev-id", id);
    style.textContent = content;
    if (!lastInsertedStyle) {
      document.head.appendChild(style);
      setTimeout(() => { lastInsertedStyle = undefined; }, 0);
    } else {
      lastInsertedStyle.insertAdjacentElement("afterend", style);
    }
    lastInsertedStyle = style;
  } else if (style.textContent !== content) {
    style.textContent = content;
  }
  sheetsMap.set(id, style);
}
export function removeStyle(id) {
  const style = sheetsMap.get(id);
  if (style) {
    document.head.removeChild(style);
    sheetsMap.delete(id);
  }
}
export function createHotContext() {
  return {
    data: {},
    accept() {},
    acceptExports() {},
    dispose() {},
    prune() {},
    decline() {},
    invalidate() {},
    on() {},
    off() {},
    send() {},
  };
}
export function injectQuery(url, queryToInject) {
  if (url[0] !== "." && url[0] !== "/") return url;
  const pathname = url.replace(/[?#].*$/, "");
  const { search, hash } = new URL(url, "http://vite.dev");
  return \`\${pathname}?\${queryToInject}\${search ? "&" + search.slice(1) : ""}\${hash || ""}\`;
}
export class ErrorOverlay extends HTMLElement {}
`);
    });

    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req: Request, res: Response) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`LIFEOS server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start LIFEOS server:', err);
  process.exit(1);
});
