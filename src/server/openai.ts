export interface ApiConfig {
  baseUrl: string;
  model: string;
  apiKey?: string;
}

export function normalizeApiUrl(raw: string): string {
  const url = URL.canParse(raw) ? new URL(raw) : null;
  if (!url || url.username || url.password || url.search || url.hash) {
    throw new Error('请填写有效的 API 地址，地址中不要包含凭据、查询参数或片段。');
  }
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
  if (url.protocol !== 'https:' && !(local && url.protocol === 'http:')) {
    throw new Error('远程 API 请使用 HTTPS。本机服务可使用 http://localhost 或 http://127.0.0.1。');
  }
  return url.origin + url.pathname.replace(/\/+$/, '').replace(/\/chat\/completions$/, '');
}

export async function chatCompletion(config: ApiConfig, prompt: string, timeoutMs = 40_000): Promise<string> {
  const baseUrl = normalizeApiUrl(config.baseUrl);
  if (!config.model.trim()) throw new Error('请填写模型名称。');
  const res = await fetch(baseUrl + '/chat/completions', {
    method: 'POST',
    redirect: 'error',
    headers: {
      'Content-Type': 'application/json',
      ...(config.apiKey ? { Authorization: 'Bearer ' + config.apiKey } : {}),
    },
    body: JSON.stringify({ model: config.model, messages: [{ role: 'user', content: prompt }], stream: false }),
    signal: AbortSignal.timeout(timeoutMs),
  }).catch((err) => {
    throw new Error(err?.name === 'TimeoutError' ? 'API 请求超时' : 'API 连接失败，请检查地址和网络');
  });
  // Never surface a provider's raw error body, which can include request data.
  if (!res.ok) {
    await res.body?.cancel();
    const hint = [401, 403].includes(res.status) ? '请检查密钥和权限' :
      res.status === 429 ? '请检查配额或稍后重试' : '请检查地址和模型名称';
    throw new Error(`API 请求失败（HTTP ${res.status}），${hint}`);
  }
  const data = await res.json().catch(() => null) as {
    choices?: { finish_reason?: string; message?: { content?: string; refusal?: string } }[];
  } | null;
  const choice = data?.choices?.[0];
  if ((choice?.finish_reason && choice.finish_reason !== 'stop') || choice?.message?.refusal ||
      typeof choice?.message?.content !== 'string' || !choice.message.content.trim()) {
    throw new Error('API 未返回完整的 Chat Completions 文本');
  }
  return choice.message.content;
}
