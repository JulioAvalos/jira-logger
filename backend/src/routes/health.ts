import { Router, Request, Response } from 'express';
import axios from 'axios';

const router = Router();

router.get('/', async (_req: Request, res: Response) => {
  const result = {
    jira: { ok: false, user: null as string | null, error: null as string | null },
    github: { ok: false, user: null as string | null, error: null as string | null },
    openai: { ok: false, error: null as string | null },
  };

  try {
    const jiraAuth = Buffer.from(`${process.env.JIRA_EMAIL}:${process.env.JIRA_API_TOKEN}`).toString('base64');
    const jiraRes = await axios.get(`${process.env.JIRA_BASE_URL}/rest/api/3/myself`, {
      headers: { Authorization: `Basic ${jiraAuth}`, Accept: 'application/json' },
      timeout: 8000,
    });
    result.jira = { ok: true, user: jiraRes.data.displayName, error: null };
  } catch (e: unknown) {
    if (axios.isAxiosError(e)) result.jira.error = e.response?.data?.message ?? e.message;
    else if (e instanceof Error) result.jira.error = e.message;
  }

  try {
    const githubRes = await axios.get(`${process.env.GITHUB_BASE_URL}/user`, {
      headers: {
        Authorization: `token ${process.env.GITHUB_TOKEN}`,
        Accept: 'application/vnd.github.v3+json',
      },
      timeout: 8000,
    });
    result.github = { ok: true, user: githubRes.data.login, error: null };
  } catch (e: unknown) {
    if (axios.isAxiosError(e)) result.github.error = e.response?.data?.message ?? e.message;
    else if (e instanceof Error) result.github.error = e.message;
  }

  try {
    await axios.post(
      'https://api.openai.com/v1/chat/completions',
      {
        model: 'gpt-4o',
        messages: [{ role: 'user', content: 'ping' }],
        max_tokens: 1,
      },
      {
        headers: {
          Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
          'Content-Type': 'application/json',
        },
        timeout: 10000,
      }
    );
    result.openai = { ok: true, error: null };
  } catch (e: unknown) {
    if (axios.isAxiosError(e)) result.openai.error = e.response?.data?.error?.message ?? e.message;
    else if (e instanceof Error) result.openai.error = e.message;
  }

  res.json(result);
});

export default router;
