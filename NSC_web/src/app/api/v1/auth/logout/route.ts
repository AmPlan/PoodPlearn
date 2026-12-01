import { NextResponse } from 'next/server';
import { headers } from 'next/headers';

import { auth, handleAuthError } from '@/server/auth';
import { withApiHandler } from '@/lib/server/api-handler';

// Log out
export const POST = withApiHandler(async () => {
  try {
    await auth.api.signOut({
      headers: await headers(),
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleAuthError(error, 'Unable to log out');
  }
});
