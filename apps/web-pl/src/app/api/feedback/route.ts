import { NextRequest, NextResponse } from 'next/server';
import { timingSafeEqual } from 'crypto';
import { checkRateLimit, listFeedbackEntries, saveFeedbackEntry, type FeedbackEntry } from '@sdf/platform';

export type { FeedbackEntry } from '@sdf/platform';

function clientIdentifier(req: NextRequest): string {
  return (
    req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ??
    req.headers.get('x-real-ip') ??
    'anonymous'
  );
}

function keysMatch(supplied: string | null, expected: string): boolean {
  if (!supplied) return false;
  const a = Buffer.from(supplied);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

// POST /api/feedback
export async function POST(req: NextRequest) {
  try {
    // Every accepted POST is a database row; cap it per client so the form
    // cannot be used to flood the feedback table.
    const rateLimit = await checkRateLimit({
      namespace: 'feedback',
      identifier: clientIdentifier(req),
      limit: Number(process.env.FEEDBACK_RATE_LIMIT ?? 5),
      windowMs: Number(process.env.FEEDBACK_RATE_WINDOW_MS ?? 10 * 60_000),
    });
    if (!rateLimit.allowed) {
      return NextResponse.json(
        { error: 'Too many submissions, please try again later.', retryAfterMs: rateLimit.retryAfterMs },
        { status: 429 },
      );
    }

    const body = await req.json() as {
      rating?: unknown;
      improvements?: unknown;
      comment?: unknown;
      email?: unknown;
    };

    const rating = typeof body.rating === 'number' && body.rating >= 1 && body.rating <= 5
      ? body.rating
      : null;
    if (!rating) {
      return NextResponse.json({ error: 'rating is required (1–5)' }, { status: 400 });
    }

    const improvements = Array.isArray(body.improvements)
      ? (body.improvements as unknown[]).filter((x): x is string => typeof x === 'string').slice(0, 10)
      : [];

    const comment = typeof body.comment === 'string' && body.comment.trim().length > 0
      ? body.comment.trim().slice(0, 2000)
      : null;

    const email = typeof body.email === 'string' && body.email.includes('@')
      ? body.email.trim().slice(0, 200)
      : null;

    const entry: FeedbackEntry = await saveFeedbackEntry({
      rating,
      improvements,
      comment,
      email,
    });

    // Log to stdout for ops visibility; primary persistence lives in Postgres when configured.
    console.log('[feedback]', JSON.stringify({ ...entry, email: entry.email ? '[redacted]' : null }));

    return NextResponse.json({ ok: true, id: entry.id });
  } catch {
    return NextResponse.json({ error: 'invalid request' }, { status: 400 });
  }
}

// GET /api/feedback — returns all responses (used by admin page).
// Requires ADMIN_KEY, supplied via the x-admin-key header or ?key= query param —
// feedback entries contain e-mail addresses and must not be publicly listable.
// In production the list is refused outright while ADMIN_KEY is unset.
export async function GET(req: NextRequest) {
  const adminKey = process.env.ADMIN_KEY;
  if (!adminKey) {
    // Fail closed: without ADMIN_KEY the list would be public, and it holds
    // e-mail addresses. Only allow keyless access during local development.
    if (process.env.NODE_ENV === 'production') {
      return NextResponse.json(
        { error: 'feedback listing is disabled until ADMIN_KEY is set' },
        { status: 503 },
      );
    }
  } else {
    const supplied = req.headers.get('x-admin-key') ?? req.nextUrl.searchParams.get('key');
    if (!keysMatch(supplied, adminKey)) {
      return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
    }
  }

  const responses = await listFeedbackEntries();
  const avg = responses.length > 0
    ? (responses.reduce((s, r) => s + r.rating, 0) / responses.length).toFixed(1)
    : null;

  return NextResponse.json({
    total: responses.length,
    averageRating: avg,
    responses: [...responses].reverse(), // newest first
  });
}
