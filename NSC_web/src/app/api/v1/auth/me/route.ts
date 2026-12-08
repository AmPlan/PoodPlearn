import { NextResponse } from 'next/server';
import { headers } from 'next/headers';

import { auth, handleAuthError } from '@/server/auth';
import { withApiHandler } from '@/lib/server/api-handler';

// Get current session
export const GET = withApiHandler(async () => {
  try {
    const session = await auth.api.getSession({
      headers: await headers(),
    });

    if (!session) {
      return NextResponse.json({ authenticated: false }, { status: 401 });
    }

    return NextResponse.json({ authenticated: true, session });
  } catch (error) {
    return handleAuthError(error, 'Unable to load session');
  }
});
