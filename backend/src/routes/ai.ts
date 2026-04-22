import { Router, Request, Response } from 'express';
import axios from 'axios';

const router = Router();

interface JiraIssue {
  key: string;
  summary: string;
  project?: string;
  projectKey?: string;
}

interface SuggestTaskBody {
  description: string;
  issues: JiraIssue[];
}

// POST /api/ai/suggest-task
router.post('/suggest-task', async (req: Request, res: Response) => {
  try {
    const { description, issues } = req.body as SuggestTaskBody;

    if (!description || !issues?.length) {
      return res.status(400).json({ error: 'Se requieren description e issues' });
    }

    const issueList = issues
      .map((i) => `- ${i.key}: ${i.summary} [Project: ${i.project ?? i.projectKey}]`)
      .join('\n');

    const userPrompt = `Descripción del trabajo: "${description}"\n\nTareas disponibles:\n${issueList}`;

    const response = await axios.post(
      'https://api.openai.com/v1/chat/completions',
      {
        model: 'gpt-4o',
        messages: [
          {
            role: 'system',
            content: `Eres un asistente que mapea descripciones de trabajo a tareas de Jira.
Analiza la descripción del usuario y determina cuál de las tareas disponibles es la más relevante.
Responde ÚNICAMENTE con un JSON válido, sin markdown, sin explicaciones extra.
Formato de respuesta:
{
  "suggested": "PROJ-123",
  "confidence": 0.87,
  "alternatives": ["PROJ-456", "PROJ-789"],
  "reasoning": "Breve explicación de por qué elegiste esta tarea"
}`,
          },
          { role: 'user', content: userPrompt },
        ],
        max_tokens: 300,
        temperature: 0.1,
      },
      {
        headers: {
          Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
          'Content-Type': 'application/json',
        },
        timeout: 15000,
      }
    );

    const content: string = response.data.choices[0]?.message?.content?.trim();
    const suggestion = JSON.parse(content) as unknown;
    res.json(suggestion);
  } catch (err: unknown) {
    if (err instanceof SyntaxError) {
      return res.status(500).json({ error: 'La IA devolvió una respuesta inválida' });
    }
    if (axios.isAxiosError(err)) {
      const status = err.response?.status;
      if (status === 401) return res.status(401).json({ error: 'API Key de OpenAI inválida' });
      return res.status(status ?? 500).json({ error: err.response?.data?.error?.message ?? err.message });
    }
    res.status(500).json({ error: err instanceof Error ? err.message : 'Unknown error' });
  }
});

export default router;
