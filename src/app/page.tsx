import Link from 'next/link';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { Badge } from '@/components/ui/badge';
import { GroupedList } from '@/components/page-shell';

interface ResourceFeedItem {
  id: string;
  title: string;
  section_label: string;
  created_at: string;
}

interface DiscussionFeedItem {
  id: string;
  title: string;
  reply_count: number;
  is_cr: boolean;
  created_at: string;
}

function formatRelativeTime(isoDate: string): string {
  const diffMs = Date.now() - new Date(isoDate).getTime();
  const mins = Math.max(1, Math.floor(diffMs / 60000));
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days === 1) return '1 day ago';
  if (days < 30) return `${days} days ago`;
  const months = Math.floor(days / 30);
  return months === 1 ? '1 month ago' : `${months} months ago`;
}

export default async function HomePage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (user) {
    redirect('/dashboard');
  }

  const [resQuery, postQuery, settingsQuery] = await Promise.all([
    supabase
      .from('resources')
      .select('id, title, created_at, sections(section_name)')
      .order('created_at', { ascending: false })
      .limit(4),
    supabase
      .from('forum_posts')
      .select('id, title, created_at, profiles:author_id(role), forum_comments!post_id(id)')
      .eq('is_deleted', false)
      .order('created_at', { ascending: false })
      .limit(4),
    supabase.from('app_settings').select('latest_batch').eq('id', 1).single(),
  ]);

  const latestBatch = settingsQuery.data?.latest_batch ?? 50;
  const minBatch = latestBatch - 7;

  const resources: ResourceFeedItem[] = (resQuery.data ?? []).map((r: any) => {
    const sec = Array.isArray(r.sections) ? r.sections[0] : r.sections;
    return {
      id: r.id,
      title: r.title,
      section_label: sec?.section_name ? `Sec ${sec.section_name}` : 'PUC CSE',
      created_at: r.created_at,
    };
  });

  const discussions: DiscussionFeedItem[] = (postQuery.data ?? []).map((p: any) => {
    const author = Array.isArray(p.profiles) ? p.profiles[0] : p.profiles;
    const replies = Array.isArray(p.forum_comments) ? p.forum_comments.length : 0;
    return {
      id: p.id,
      title: p.title,
      reply_count: replies,
      is_cr: author?.role === 'cr',
      created_at: p.created_at,
    };
  });

  const hasLiveActivity = resources.length > 0 || discussions.length > 0;

  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground">
      {/* Minimal Top Navbar */}
      <header className="border-b border-border bg-background">
        <div className="mx-auto flex w-full max-w-[960px] items-center justify-between gap-4 px-4 sm:px-6 py-4">
          <Link
            href="/"
            className="font-serif text-lg sm:text-xl font-medium tracking-tight text-foreground hover:opacity-90 transition-opacity"
          >
            PUC CSE Community
          </Link>

          <nav className="flex items-center gap-4">
            <Link
              href="/login"
              className="text-sm font-medium text-muted-foreground hover:text-foreground hover:underline underline-offset-4 transition-colors"
            >
              Sign in
            </Link>
            <Link
              href="/register"
              className="inline-flex h-9 items-center justify-center rounded-[6px] bg-[var(--primary)] px-4 text-sm font-medium text-[var(--on-primary)] transition-colors hover:bg-[var(--primary-hover)]"
            >
              Register
            </Link>
          </nav>
        </div>
      </header>

      <main className="mx-auto w-full max-w-[960px] flex-1 px-4 sm:px-6 py-12 sm:py-16 space-y-12">
        {/* Left-Aligned Editorial Hero */}
        <section className="space-y-5">
          <h1 className="font-serif text-3xl sm:text-[42px] font-medium leading-[1.15] tracking-tight text-foreground max-w-2xl">
            Lecture notes, lab files and old questions for every PUC CSE section.
          </h1>

          <p className="max-w-[68ch] text-base leading-relaxed text-muted-foreground">
            A student-run hub for B.Sc. in CSE at Premier University, Chattogram. Find what your
            section has shared, and ask your batch when you’re stuck.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Link
              href="/register"
              className="inline-flex h-10 items-center justify-center rounded-[6px] bg-[var(--primary)] px-5 text-sm font-medium text-[var(--on-primary)] transition-colors hover:bg-[var(--primary-hover)]"
            >
              Register
            </Link>
            <Link
              href="/login"
              className="inline-flex h-10 items-center justify-center rounded-[6px] border border-border bg-surface px-5 text-sm font-medium text-foreground transition-colors hover:bg-[var(--marker)]"
            >
              Sign in
            </Link>
          </div>
        </section>

        {/* Live Activity Feed when populated; Structured Department Scope when empty */}
        {hasLiveActivity ? (
          <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-3">
              <h2 className="font-serif text-lg font-medium text-foreground">Recent resources</h2>
              <GroupedList>
                {resources.length === 0 ? (
                  <div className="px-4 py-4 text-xs text-muted-foreground">
                    Sign in to browse files uploaded for your batch and section.
                  </div>
                ) : (
                  resources.map((item) => (
                    <Link
                      key={item.id}
                      href="/resources"
                      className="block px-4 py-3.5 transition-colors hover:bg-[var(--marker)]"
                    >
                      <p className="text-sm font-medium text-foreground line-clamp-1">
                        {item.title}
                      </p>
                      <p className="mt-1 font-mono text-xs text-muted-foreground">
                        {`${item.section_label} · ${formatRelativeTime(item.created_at)}`}
                      </p>
                    </Link>
                  ))
                )}
              </GroupedList>
            </div>

            <div className="space-y-3">
              <h2 className="font-serif text-lg font-medium text-foreground">
                Recent discussions
              </h2>
              <GroupedList>
                {discussions.length === 0 ? (
                  <div className="px-4 py-4 text-xs text-muted-foreground">
                    Sign in to start the first thread with your batch.
                  </div>
                ) : (
                  discussions.map((post) => (
                    <Link
                      key={post.id}
                      href={`/forum/${post.id}`}
                      className="block px-4 py-3.5 transition-colors hover:bg-[var(--marker)]"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-sm font-medium text-foreground line-clamp-1">
                          {post.title}
                        </p>
                        {post.is_cr && (
                          <Badge variant="verified" className="shrink-0">
                            CR
                          </Badge>
                        )}
                      </div>
                      <p className="mt-1 font-mono text-xs text-muted-foreground">
                        {post.reply_count} {post.reply_count === 1 ? 'reply' : 'replies'} ·{' '}
                        {formatRelativeTime(post.created_at)}
                      </p>
                    </Link>
                  ))
                )}
              </GroupedList>
            </div>
          </section>
        ) : (
          <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-3">
              <h2 className="font-serif text-lg font-medium text-foreground">Section archives</h2>
              <GroupedList>
                <div className="px-4 py-3.5">
                  <p className="text-sm font-medium text-foreground">
                    Organized by Batch, Section &amp; Semester
                  </p>
                  <p className="mt-1 font-mono text-xs text-muted-foreground">
                    Batches {minBatch}–{latestBatch} · Sections A–F · Semesters 1–8
                  </p>
                </div>
                <div className="px-4 py-3.5">
                  <p className="text-sm font-medium text-foreground">
                    Lecture notes, lab manuals &amp; past questions
                  </p>
                  <p className="mt-1 font-mono text-xs text-muted-foreground">
                    Shared directly by classmates and section CRs
                  </p>
                </div>
              </GroupedList>
            </div>

            <div className="space-y-3">
              <h2 className="font-serif text-lg font-medium text-foreground">Department forum</h2>
              <GroupedList>
                <div className="px-4 py-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-medium text-foreground">
                      Course Q&amp;A and code troubleshooting
                    </p>
                    <Badge variant="verified">CR</Badge>
                  </div>
                  <p className="mt-1 font-mono text-xs text-muted-foreground">
                    Accepted answers · C/C++, Java &amp; Python snippets
                  </p>
                </div>
                <div className="px-4 py-3.5">
                  <p className="text-sm font-medium text-foreground">
                    Verified student directory
                  </p>
                  <p className="mt-1 font-mono text-xs text-muted-foreground">
                    Find classmates and section representatives
                  </p>
                </div>
              </GroupedList>
            </div>
          </section>
        )}

        {/* Verification Line */}
        <section className="border-t border-border pt-6">
          <p className="max-w-[68ch] text-sm leading-relaxed text-muted-foreground">
            Students with a{' '}
            <code className="rounded-[6px] bg-[var(--marker)] px-1.5 py-0.5 font-mono text-xs text-foreground">
              @bscse.puc.ac.bd
            </code>{' '}
            email get instant access. Other emails, such as{' '}
            <code className="rounded-[6px] bg-[var(--marker)] px-1.5 py-0.5 font-mono text-xs text-foreground">
              @gmail.com
            </code>
            , are verified by your section’s CR or an admin.
          </p>
        </section>
      </main>

      {/* Minimal One-Line Footer */}
      <footer className="border-t border-border bg-background">
        <div className="mx-auto w-full max-w-[960px] px-4 sm:px-6 py-4 text-xs text-muted-foreground">
          PUC CSE Community · Independent Student Platform
        </div>
      </footer>
    </div>
  );
}