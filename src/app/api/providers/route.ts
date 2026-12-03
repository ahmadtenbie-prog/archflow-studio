import { NextResponse } from 'next/server';
import {
  getServerProviderStatus,
  testRunningHubConnection,
} from '@/lib/server/providers';

export async function GET() {
  return NextResponse.json({
    ok: true,
    providers: getServerProviderStatus(),
  });
}

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as {
      runninghubKey?: string;
      runninghubBaseUrl?: string;
    };
    const apiKey =
      body.runninghubKey?.trim() ||
      request.headers.get('x-runninghub-key')?.trim();
    const baseUrl =
      body.runninghubBaseUrl?.trim() ||
      request.headers.get('x-runninghub-base-url')?.trim();

    const result = await testRunningHubConnection({ apiKey, baseUrl });
    return NextResponse.json({
      ...result,
      providers: getServerProviderStatus(),
    });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        message: err instanceof Error ? err.message : 'فشل فحص الاتصال',
      },
      { status: 500 }
    );
  }
}
