interface Conversation {
  id?: string;
  metadata?: { projectId?: string };
  annotations?: { title?: string };
  state?: { summary?: string; runState?: string };
}

// GetConversation can return the conversation directly or in an envelope.
export function unwrapConversation(response: Conversation & { conversation?: Conversation }): Conversation {
  return response.conversation ?? response;
}

interface ConversationInfo {
  title?: string;
  projectId?: string;
}

const cache = new Map<string, ConversationInfo & { expiresAt: number }>();

// Only query the conversation named by the caller. The most recently updated
// conversation may be a background task in a different project.
export async function fetchConversationInfo(conversationId: string): Promise<ConversationInfo> {
  if (!conversationId || conversationId === 'unassigned') return {};

  const cached = cache.get(conversationId);
  if (cached && cached.expiresAt > Date.now()) return cached;

  const address = process.env.ANTIGRAVITY_LS_ADDRESS?.trim();
  const csrfToken = process.env.ANTIGRAVITY_CSRF_TOKEN?.trim();
  if (!address || !csrfToken) return {};

  try {
    const res = await fetch(
      `http://${address}/product.v1.ConversationService/GetConversation`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Connect-Protocol-Version': '1',
          'x-antigravity-csrf-token': csrfToken,
        },
        body: JSON.stringify({ conversationId }),
        signal: AbortSignal.timeout(800),
      },
    );

    if (!res.ok) return {};
    const json = (await res.json()) as Conversation & { conversation?: Conversation };
    const conv = unwrapConversation(json);
    if (conv.id && conv.id !== conversationId) return {};
    const info = {
      title: conv.annotations?.title?.trim() || conv.state?.summary?.trim() || undefined,
      projectId: conv.metadata?.projectId?.trim(),
    };
    cache.set(conversationId, { ...info, expiresAt: Date.now() + 30_000 });
    return info;
  } catch {
    return {};
  }
}

export async function fetchConversationTitle(conversationId: string): Promise<string | undefined> {
  return (await fetchConversationInfo(conversationId)).title;
}
