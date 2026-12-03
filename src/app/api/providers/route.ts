import { NextResponse } from 'next/server';
import { getServerProviderStatus } from '@/lib/server/providers';

export async function GET() {
  return NextResponse.json({
    ok: true,
    providers: getServerProviderStatus(),
  });
}
