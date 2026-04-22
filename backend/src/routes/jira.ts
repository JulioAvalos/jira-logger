import { Router, Request, Response } from 'express';
import axios from 'axios';

const router = Router();

function getJiraHeaders(): Record<string, string> {
  const token = Buffer.from(`${process.env.JIRA_EMAIL}:${process.env.JIRA_API_TOKEN}`).toString('base64');
  return {
    Authorization: `Basic ${token}`,
    Accept: 'application/json',
    'Content-Type': 'application/json',
  };
}

function parseTimeToSeconds(timeStr: string): number {
  if (!timeStr) return 0;
  const str = timeStr.trim().toLowerCase();

  const decimalHours = str.match(/^(\d+(?:\.\d+))h$/);
  if (decimalHours) return Math.round(parseFloat(decimalHours[1]) * 3600);

  let seconds = 0;
  const hours = str.match(/(\d+)h/);
  const minutes = str.match(/(\d+)m/);
  if (hours) seconds += parseInt(hours[1]) * 3600;
  if (minutes) seconds += parseInt(minutes[1]) * 60;

  if (!hours && !minutes) {
    const onlyNum = parseInt(str);
    if (!isNaN(onlyNum)) seconds = onlyNum * 60;
  }

  return seconds;
}

// GET /api/jira/my-issues
router.get('/my-issues', async (_req: Request, res: Response) => {
  try {
    const headers = getJiraHeaders();
    const fields = 'id,key,summary,status,issuetype,project';

    let jql = `assignee = currentUser() AND sprint in openSprints() AND statusCategory != Done ORDER BY updated DESC`;
    let data: Record<string, unknown>;

    try {
      const response = await axios.post(
        `${process.env.JIRA_BASE_URL}/rest/api/3/search`,
        { jql, fields: fields.split(','), maxResults: 50 },
        { headers, timeout: 10000 }
      );
      data = response.data;
    } catch (err: unknown) {
      if (axios.isAxiosError(err) && err.response?.status === 400) {
        jql = `assignee = currentUser() AND statusCategory != Done ORDER BY updated DESC`;
        const fallback = await axios.post(
          `${process.env.JIRA_BASE_URL}/rest/api/3/search`,
          { jql, fields: fields.split(','), maxResults: 50 },
          { headers, timeout: 10000 }
        );
        data = fallback.data;
      } else {
        throw err;
      }
    }

    const issues = ((data.issues as Array<Record<string, unknown>>) || []).map((issue: Record<string, unknown>) => {
      const fields = issue.fields as Record<string, Record<string, unknown>>;
      return {
        id: issue.id,
        key: issue.key,
        summary: fields.summary,
        status: (fields.status as Record<string, string>)?.name,
        issueType: (fields.issuetype as Record<string, string>)?.name,
        projectKey: (fields.project as Record<string, string>)?.key,
        projectName: (fields.project as Record<string, string>)?.name,
      };
    });

    res.json({ issues });
  } catch (err: unknown) {
    if (axios.isAxiosError(err)) {
      const status = err.response?.status;
      if (status === 401) return res.status(401).json({ error: 'Token inválido o expirado' });
      return res.status(status ?? 500).json({ error: err.response?.data?.errorMessages?.[0] ?? err.message });
    }
    res.status(500).json({ error: err instanceof Error ? err.message : 'Unknown error' });
  }
});

// POST /api/jira/worklog
router.post('/worklog', async (req: Request, res: Response) => {
  try {
    const { issueKey, description, timeSpent, started, prLink } = req.body as {
      issueKey: string;
      description: string;
      timeSpent: string;
      started: string;
      prLink?: string;
    };

    if (!issueKey || !description || !timeSpent || !started) {
      return res.status(400).json({ error: 'Campos requeridos: issueKey, description, timeSpent, started' });
    }

    const timeSpentSeconds = parseTimeToSeconds(timeSpent);
    if (timeSpentSeconds <= 0) {
      return res.status(400).json({ error: 'Formato de tiempo inválido. Usa: 1h, 30m, 1h 30m, 1.5h' });
    }

    let commentText = `Actividad: ${description}`;
    if (prLink) commentText += `\n\nPR: ${prLink}`;

    const body = {
      timeSpentSeconds,
      started,
      comment: {
        type: 'doc',
        version: 1,
        content: [
          {
            type: 'paragraph',
            content: [{ type: 'text', text: commentText }],
          },
        ],
      },
    };

    const response = await axios.post(
      `${process.env.JIRA_BASE_URL}/rest/api/3/issue/${issueKey}/worklog`,
      body,
      { headers: getJiraHeaders(), timeout: 10000 }
    );

    res.json({ success: true, worklog: response.data });
  } catch (err: unknown) {
    if (axios.isAxiosError(err)) {
      const status = err.response?.status;
      if (status === 401) return res.status(401).json({ error: 'Token inválido o expirado' });
      if (status === 404) return res.status(404).json({ error: 'Issue no encontrada' });
      if (status === 400) {
        const msgs = err.response?.data?.errorMessages as string[] | undefined;
        return res.status(400).json({ error: msgs?.length ? msgs[0] : JSON.stringify(err.response?.data) });
      }
      return res.status(status ?? 500).json({ error: err.message });
    }
    res.status(500).json({ error: err instanceof Error ? err.message : 'Unknown error' });
  }
});

// GET /api/jira/my-worklogs?period=day|week|month
router.get('/my-worklogs', async (req: Request, res: Response) => {
  try {
    const { period = 'day' } = req.query as { period?: string };
    const headers = getJiraHeaders();

    const now = new Date();
    let startDate: Date;
    if (period === 'day') {
      startDate = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    } else if (period === 'week') {
      const day = now.getDay();
      const diff = now.getDate() - day + (day === 0 ? -6 : 1);
      startDate = new Date(now.getFullYear(), now.getMonth(), diff);
    } else {
      startDate = new Date(now.getFullYear(), now.getMonth(), 1);
    }

    const myselfRes = await axios.get(`${process.env.JIRA_BASE_URL}/rest/api/3/myself`, {
      headers,
      timeout: 8000,
    });
    const accountId: string = myselfRes.data.accountId;

    let jql = `assignee = currentUser() AND sprint in openSprints()`;
    let issuesData: Record<string, unknown>;
    try {
      const issuesRes = await axios.post(
        `${process.env.JIRA_BASE_URL}/rest/api/3/search`,
        { jql, fields: ['summary', 'key'], maxResults: 50 },
        { headers, timeout: 10000 }
      );
      issuesData = issuesRes.data;
    } catch {
      jql = `assignee = currentUser() AND statusCategory != Done`;
      const fallback = await axios.post(
        `${process.env.JIRA_BASE_URL}/rest/api/3/search`,
        { jql, fields: ['summary', 'key'], maxResults: 50 },
        { headers, timeout: 10000 }
      );
      issuesData = fallback.data;
    }

    interface JiraIssue {
      key: string;
      fields: { summary: string };
    }
    interface JiraWorklog {
      id: string;
      author?: { accountId: string };
      started: string;
      timeSpentSeconds: number;
      comment?: { content?: Array<{ content?: Array<{ type: string; text: string }> }> };
    }

    const issues = (issuesData.issues as JiraIssue[]) || [];
    const worklogs: Array<{
      id: string;
      issueKey: string;
      issueSummary: string;
      timeSpentSeconds: number;
      started: string;
      comment: string;
    }> = [];
    let totalSeconds = 0;

    for (const issue of issues) {
      try {
        const wlRes = await axios.get(
          `${process.env.JIRA_BASE_URL}/rest/api/3/issue/${issue.key}/worklog`,
          { headers, timeout: 8000 }
        );
        for (const wl of (wlRes.data.worklogs as JiraWorklog[]) || []) {
          if (wl.author?.accountId !== accountId) continue;
          const startedDate = new Date(wl.started);
          if (startedDate < startDate) continue;

          let commentText = '';
          if (wl.comment?.content) {
            for (const block of wl.comment.content) {
              for (const node of block.content || []) {
                if (node.type === 'text') commentText += node.text;
              }
            }
          }

          worklogs.push({
            id: wl.id,
            issueKey: issue.key,
            issueSummary: issue.fields.summary,
            timeSpentSeconds: wl.timeSpentSeconds,
            started: wl.started,
            comment: commentText,
          });
          totalSeconds += wl.timeSpentSeconds;
        }
      } catch {
        // Skip issues with worklog access errors
      }
    }

    worklogs.sort((a, b) => new Date(b.started).getTime() - new Date(a.started).getTime());
    res.json({ totalSeconds, worklogs });
  } catch (err: unknown) {
    if (axios.isAxiosError(err)) {
      const status = err.response?.status;
      if (status === 401) return res.status(401).json({ error: 'Token inválido o expirado' });
      return res.status(status ?? 500).json({ error: err.message });
    }
    res.status(500).json({ error: err instanceof Error ? err.message : 'Unknown error' });
  }
});

export default router;
