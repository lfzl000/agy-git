interface CacheEntry {
  title?: string;
  expiresAt: number;
}

export interface LatestConversationMeta {
  id: string;
  projectId?: string;
}

const TITLE_CACHE_TTL_MS = 30_000;
const titleCache = new Map<string, CacheEntry>();

function getLsCredentials(): { address: string; csrfToken: string } | null {
  const address = process.env.ANTIGRAVITY_LS_ADDRESS?.trim();
  const csrfToken = process.env.ANTIGRAVITY_CSRF_TOKEN?.trim();
  if (!address || !csrfToken) return null;
  return { address, csrfToken };
}

/**
 * Optionally fetch the human-readable conversation title from the local Antigravity Language Server.
 * Fails soft (returns undefined) when running outside LS env or on timeout.
 */
export async function fetchConversationTitle(conversationId: string): Promise<string | undefined> {
  if (!conversationId || conversationId === 'unassigned') return undefined;

  const now = Date.now();
  const cached = titleCache.get(conversationId);
  if (cached && cached.expiresAt > now) {
    return cached.title;
  }

  const creds = getLsCredentials();
  if (!creds) {
    return undefined;
  }

  try {
    const res = await fetch(
      `http://${creds.address}/product.v1.ConversationService/GetConversation`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Connect-Protocol-Version': '1',
          'x-antigravity-csrf-token': creds.csrfToken,
        },
        body: JSON.stringify({ conversationId }),
        signal: AbortSignal.timeout(400),
      },
    );

    if (!res.ok) {
      titleCache.set(conversationId, { title: undefined, expiresAt: now + TITLE_CACHE_TTL_MS });
      return undefined;
    }

    const json = (await res.json()) as {
      conversation?: {
        annotations?: { title?: string };
        state?: { summary?: string };
      };
    };

    const title =
      json.conversation?.annotations?.title?.trim() ||
      json.conversation?.state?.summary?.trim() ||
      undefined;

    titleCache.set(conversationId, { title, expiresAt: now + TITLE_CACHE_TTL_MS });
    return title;
  } catch {
    titleCache.set(conversationId, { title: undefined, expiresAt: now + TITLE_CACHE_TTL_MS });
    return undefined;
  }
}

/**
 * Query ConversationService/ListConversations to get the most recently active non-internal conversation.
 */
export async function fetchLatestConversationMeta(): Promise<LatestConversationMeta | null> {
  const creds = getLsCredentials();
  if (!creds) return null;

  try {
    const res = await fetch(
      `http://${creds.address}/product.v1.ConversationService/ListConversations`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Connect-Protocol-Version': '1',
          'x-antigravity-csrf-token': creds.csrfToken,
        },
        body: JSON.stringify({ pageSize: 5, includeArchived: false }),
        signal: AbortSignal.timeout(300),
      },
    );

    if (!res.ok) return null;

    const json = (await res.json()) as {
      conversations?: Array<{
        id?: string;
        metadata?: { projectId?: string; tags?: string[] };
        annotations?: { tags?: string[] };
      }>;
    };

    const list = json.conversations ?? [];
    for (const conv of list) {
      if (!conv.id) continue;
      const tags = [...(conv.metadata?.tags ?? []), ...(conv.annotations?.tags ?? [])];
      if (tags.includes('agy-git-internal')) continue;
      const projectId =
        conv.metadata?.projectId && conv.metadata.projectId !== 'outside-of-project'
          ? conv.metadata.projectId
          : undefined;
      return { id: conv.id, projectId };
    }
    return null;
  } catch {
    return null;
  }
}
