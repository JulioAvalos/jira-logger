import { Router, Request, Response } from 'express';
import axios from 'axios';

const router = Router();

function getGithubHeaders(): Record<string, string> {
  return {
    Authorization: `token ${process.env.GITHUB_TOKEN}`,
    Accept: 'application/vnd.github.v3+json',
  };
}

// GET /api/github/my-prs
router.get('/my-prs', async (_req: Request, res: Response) => {
  try {
    const headers = getGithubHeaders();

    const userRes = await axios.get(`${process.env.GITHUB_BASE_URL}/user`, {
      headers,
      timeout: 8000,
    });
    const username: string = userRes.data.login;

    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
    const dateStr = thirtyDaysAgo.toISOString().split('T')[0];

    const searchRes = await axios.get(`${process.env.GITHUB_BASE_URL}/search/issues`, {
      headers,
      params: {
        q: `author:${username} is:pr updated:>${dateStr}`,
        sort: 'updated',
        order: 'desc',
        per_page: 20,
      },
      timeout: 10000,
    });

    interface GitHubItem {
      number: number;
      title: string;
      html_url: string;
      repository_url?: string;
      state: string;
      updated_at: string;
    }

    const prs = ((searchRes.data.items as GitHubItem[]) || []).map((item) => {
      const repoUrl = item.repository_url ?? '';
      const repoName = repoUrl.split('/').slice(-2).join('/');
      return {
        number: item.number,
        title: item.title,
        html_url: item.html_url,
        repoName,
        state: item.state,
        updated_at: item.updated_at,
      };
    });

    res.json({ prs });
  } catch (err: unknown) {
    if (axios.isAxiosError(err)) {
      const status = err.response?.status;
      if (status === 401) return res.status(401).json({ error: 'Token de GitHub inválido o expirado' });
      return res.status(status ?? 500).json({ error: err.response?.data?.message ?? err.message });
    }
    res.status(500).json({ error: err instanceof Error ? err.message : 'Unknown error' });
  }
});

export default router;
