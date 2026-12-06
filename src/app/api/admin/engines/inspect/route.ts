import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { isAdminEmail } from '@/lib/supabase/admin';

interface RawRhNode {
  nodeId?: string | number;
  node_id?: string | number;
  id?: string | number;
  nodeName?: string;
  class_type?: string;
  classType?: string;
  fieldName?: string;
  fieldType?: string;
  fieldValue?: unknown;
  defaultValue?: unknown;
  value?: unknown;
  description?: string;
}

function extractAppId(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;
  if (/^\d{6,}$/.test(trimmed)) return trimmed;

  const urlMatch =
    trimmed.match(/\/(?:ai-detail|webapp|ai-app|workflow)\/(\d{6,})/i) ??
    trimmed.match(/(?:appId|webappId|id)=(\d{6,})/i) ??
    trimmed.match(/(\d{10,})/);
  return urlMatch ? urlMatch[1] : null;
}

function decodeHtmlEntities(str: string): string {
  return str
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .trim();
}

function extractMetaTag(html: string, key: string): string | null {
  const escaped = key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const patterns = [
    new RegExp(
      `<meta[^>]+(?:property|name)=["']${escaped}["'][^>]+content=["']([^"']+)["']`,
      'i'
    ),
    new RegExp(
      `<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["']${escaped}["']`,
      'i'
    ),
  ];
  for (const re of patterns) {
    const m = html.match(re);
    if (m?.[1]) return decodeHtmlEntities(m[1]);
  }
  return null;
}

function extractTitleTag(html: string): string | null {
  const m = html.match(/<title[^>]*>([^<]+)<\/title>/i);
  if (!m?.[1]) return null;
  return decodeHtmlEntities(m[1]).replace(/\s*[-|–]\s*RunningHub.*$/i, '').trim();
}

function analyzeNodeList(nodes: RawRhNode[]): {
  image_node_id: string | null;
  prompt_node_id: string | null;
  default_prompt: string | null;
} {
  let image_node_id: string | null = null;
  let prompt_node_id: string | null = null;
  let default_prompt: string | null = null;

  for (const node of nodes) {
    const nid = node.nodeId ?? node.node_id ?? node.id;
    const nodeIdStr = nid != null ? String(nid) : null;
    if (!nodeIdStr) continue;

    const signature = [
      node.nodeName,
      node.class_type,
      node.classType,
      node.fieldName,
      node.fieldType,
      node.description,
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();

    const isImage =
      signature.includes('loadimage') ||
      signature.includes('image') ||
      node.fieldType?.toUpperCase() === 'IMAGE';

    const isPrompt =
      signature.includes('cliptextencode') ||
      signature.includes('prompt') ||
      signature.includes('text') ||
      signature.includes('string') ||
      node.fieldType?.toUpperCase() === 'STRING';

    if (!image_node_id && isImage) {
      image_node_id = nodeIdStr;
      continue;
    }

    if (!prompt_node_id && isPrompt) {
      prompt_node_id = nodeIdStr;
      const rawVal = node.fieldValue ?? node.defaultValue ?? node.value;
      if (typeof rawVal === 'string' && rawVal.trim()) {
        default_prompt = rawVal.trim();
      }
    }
  }

  return { image_node_id, prompt_node_id, default_prompt };
}

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();
  if (authError || !user) {
    return NextResponse.json({ ok: false, error: 'Unauthorized' }, { status: 401 });
  }
  if (!isAdminEmail(user.email)) {
    return NextResponse.json({ ok: false, error: 'Forbidden' }, { status: 403 });
  }

  const body = (await request.json().catch(() => ({}))) as { urlOrId?: string };
  const rawInput = body.urlOrId?.trim() ?? '';
  const appId = extractAppId(rawInput);
  if (!appId) {
    return NextResponse.json(
      { ok: false, error: 'تعذر استخراج App ID من الرابط أو النص المدخل' },
      { status: 400 }
    );
  }

  const apiKey = process.env.RUNNINGHUB_API_KEY?.trim() ?? '';
  let nodes: RawRhNode[] = [];
  let apiName: string | null = null;
  let apiDescription: string | null = null;
  let apiPreviewImage: string | null = null;

  // 1) Try RunningHub OpenAPI node list / app info endpoints
  if (apiKey) {
    const endpoints: Array<{ url: string; method: 'POST' | 'GET'; body?: unknown }> = [
      {
        url: 'https://www.runninghub.ai/api/openapi/getNodeListByAppId',
        method: 'POST',
        body: { apiKey, appId, webappId: appId },
      },
      {
        url: `https://www.runninghub.ai/api/webapp/apiCallDemo?webappId=${encodeURIComponent(appId)}`,
        method: 'GET',
      },
    ];

    for (const ep of endpoints) {
      try {
        const res = await fetch(ep.url, {
          method: ep.method,
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${apiKey}`,
          },
          body: ep.method === 'POST' ? JSON.stringify(ep.body) : undefined,
          signal: AbortSignal.timeout(8000),
        });
        if (!res.ok) continue;
        const json = (await res.json().catch(() => null)) as Record<string, unknown> | null;
        if (!json) continue;

        const dataObj =
          (json.data && typeof json.data === 'object' && !Array.isArray(json.data)
            ? (json.data as Record<string, unknown>)
            : json) as Record<string, unknown>;

        if (typeof dataObj.webappName === 'string' && dataObj.webappName.trim()) {
          apiName = apiName ?? dataObj.webappName.trim();
        } else if (typeof dataObj.name === 'string' && dataObj.name.trim()) {
          apiName = apiName ?? dataObj.name.trim();
        }
        if (typeof dataObj.description === 'string' && dataObj.description.trim()) {
          apiDescription = apiDescription ?? dataObj.description.trim();
        }
        if (typeof dataObj.cover === 'string' && dataObj.cover.trim()) {
          apiPreviewImage = apiPreviewImage ?? dataObj.cover.trim();
        } else if (typeof dataObj.thumbnail === 'string' && dataObj.thumbnail.trim()) {
          apiPreviewImage = apiPreviewImage ?? dataObj.thumbnail.trim();
        }

        const candidateList =
          (Array.isArray(json.data) ? json.data : null) ??
          (Array.isArray(dataObj.nodeInfoList) ? dataObj.nodeInfoList : null) ??
          (Array.isArray(dataObj.nodeList) ? dataObj.nodeList : null) ??
          (Array.isArray(dataObj.list) ? dataObj.list : null);

        if (candidateList && candidateList.length > 0) {
          nodes = candidateList as RawRhNode[];
          break;
        }
      } catch {
        // try next endpoint or OG fallback
      }
    }
  }

  // 2) OpenGraph metadata fallback from the RunningHub app page
  let ogTitle: string | null = null;
  let ogImage: string | null = null;
  let ogDescription: string | null = null;
  try {
    const pageUrl = rawInput.startsWith('http')
      ? rawInput
      : `https://www.runninghub.ai/ai-detail/${appId}`;
    const pageRes = await fetch(pageUrl, {
      headers: {
        'User-Agent':
          'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36',
        Accept: 'text/html,application/xhtml+xml',
      },
      signal: AbortSignal.timeout(8000),
    });
    if (pageRes.ok) {
      const html = await pageRes.text();
      ogTitle = extractMetaTag(html, 'og:title') ?? extractTitleTag(html);
      ogImage = extractMetaTag(html, 'og:image');
      ogDescription =
        extractMetaTag(html, 'og:description') ?? extractMetaTag(html, 'description');
    }
  } catch {
    // ignore HTML fetch errors
  }

  const parsedNodes = analyzeNodeList(nodes);

  return NextResponse.json({
    ok: true,
    app_id: appId,
    name: apiName || ogTitle || `محرك معماري #${appId.slice(-4)}`,
    description: apiDescription || ogDescription || '',
    preview_image_url: apiPreviewImage || ogImage || '',
    image_node_id: parsedNodes.image_node_id || '1',
    prompt_node_id: parsedNodes.prompt_node_id || '5',
    default_prompt: parsedNodes.default_prompt || '',
    suggested_credit_cost: 7,
    estimated_cost_usd: 0.07,
  });
}
