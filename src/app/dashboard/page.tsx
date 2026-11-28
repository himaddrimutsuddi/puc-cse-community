import { redirect } from 'next/navigation';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';
import { PageShell, GroupedList } from '@/components/page-shell';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  BookOpen,
  FolderKanban,
  LogOut,
  MessageSquare,
  Shield,
  UserCheck,
  Users,
} from 'lucide-react';

export default async function DashboardPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login');
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select(
      'full_name, email, student_id, role, status, section_id, sections(batch_number, section_name, current_semester)'
    )
    .eq('id', user.id)
    .single();

  if (!profile || profile.status !== 'approved') {
    redirect('/pending-approval');
  }

  let pendingCount = 0;
  if ((profile.role === 'cr' || profile.role === 'admin') && profile.section_id) {
    const { count } = await supabase
      .from('profiles')
      .select('id', { count: 'exact', head: true })
      .eq('section_id', profile.section_id)
      .eq('status', 'pending');

    pendingCount = count ?? 0;
  }

  const sectionInfo = Array.isArray(profile.sections) ? profile.sections[0] : profile.sections;
  const isVerifiedRole = profile.role === 'cr' || profile.role === 'admin';

  async function signOut() {
    'use server';
    const serverSupabase = await createClient();
    await serverSupabase.auth.signOut();
    redirect('/login');
  }

  return (
    <PageShell
      title="PUC CSE Community"
      subtitle={`${profile.full_name} · ${profile.email}`}
      actions={
        <>
          <Badge variant={isVerifiedRole ? 'verified' : 'outline'}>
            {profile.role.toUpperCase()}
          </Badge>
          <form action={signOut}>
            <Button variant="outline" size="sm" type="submit">
              <LogOut className="h-3.5 w-3.5" strokeWidth={1.5} />
              <span className="hidden sm:inline">Sign out</span>
            </Button>
          </form>
        </>
      }
    >
      {/* Profile & Section Summary */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-serif text-lg font-medium text-foreground">
            Your profile &amp; section
          </h2>
          <Badge variant="outline">VERIFIED</Badge>
        </div>

        <GroupedList className="grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-border">
          <div className="px-4 py-3.5">
            <p className="font-mono text-xs text-muted-foreground">Student ID</p>
            <p className="mt-1 font-mono text-sm font-medium text-foreground">
              {profile.student_id}
            </p>
          </div>
          <div className="px-4 py-3.5">
            <p className="font-mono text-xs text-muted-foreground">Batch &amp; section</p>
            <p className="mt-1 text-sm font-medium text-foreground">
              {sectionInfo
                ? `Batch ${sectionInfo.batch_number} · Sec ${sectionInfo.section_name}`
                : 'Not assigned'}
            </p>
          </div>
          <div className="px-4 py-3.5">
            <p className="font-mono text-xs text-muted-foreground">Current semester</p>
            <p className="mt-1 font-mono text-sm font-medium text-foreground">
              {sectionInfo ? `Semester ${sectionInfo.current_semester}` : '—'}
            </p>
          </div>
        </GroupedList>
      </section>

      {/* Navigation */}
      <section className="space-y-3">
        <h2 className="font-serif text-lg font-medium text-foreground">Navigation</h2>

        <GroupedList>
          <Link
            href="/resources"
            className="flex items-center justify-between gap-4 px-4 py-3.5 transition-colors hover:bg-[var(--marker)]"
          >
            <div className="flex items-center gap-3">
              <BookOpen className="h-4 w-4 shrink-0 text-muted-foreground" strokeWidth={1.5} />
              <div>
                <p className="text-sm font-medium text-foreground">Section resources</p>
                <p className="text-xs text-muted-foreground">
                  Lecture slides, lab manuals, past questions &amp; links
                </p>
              </div>
            </div>
            <span className="font-mono text-xs text-muted-foreground">/resources</span>
          </Link>

          <Link
            href="/forum"
            className="flex items-center justify-between gap-4 px-4 py-3.5 transition-colors hover:bg-[var(--marker)]"
          >
            <div className="flex items-center gap-3">
              <MessageSquare className="h-4 w-4 shrink-0 text-muted-foreground" strokeWidth={1.5} />
              <div>
                <p className="text-sm font-medium text-foreground">Community forum</p>
                <p className="text-xs text-muted-foreground">
                  Ask questions, share code snippets &amp; follow batch threads
                </p>
              </div>
            </div>
            <span className="font-mono text-xs text-muted-foreground">/forum</span>
          </Link>

          <Link
            href="/directory"
            className="flex items-center justify-between gap-4 px-4 py-3.5 transition-colors hover:bg-[var(--marker)]"
          >
            <div className="flex items-center gap-3">
              <Users className="h-4 w-4 shrink-0 text-muted-foreground" strokeWidth={1.5} />
              <div>
                <p className="text-sm font-medium text-foreground">Section directory</p>
                <p className="text-xs text-muted-foreground">
                  Verified classmates and section representatives
                </p>
              </div>
            </div>
            <span className="font-mono text-xs text-muted-foreground">/directory</span>
          </Link>

          <Link
            href="/profile"
            className="flex items-center justify-between gap-4 px-4 py-3.5 transition-colors hover:bg-[var(--marker)]"
          >
            <div className="flex items-center gap-3">
              <UserCheck className="h-4 w-4 shrink-0 text-muted-foreground" strokeWidth={1.5} />
              <div>
                <p className="text-sm font-medium text-foreground">My profile</p>
                <p className="text-xs text-muted-foreground">Account details &amp; email status</p>
              </div>
            </div>
            <span className="font-mono text-xs text-muted-foreground">/profile</span>
          </Link>
        </GroupedList>
      </section>

      {/* CR & Admin Controls */}
      {(profile.role === 'cr' || profile.role === 'admin') && (
        <section className="space-y-3">
          <h2 className="font-serif text-lg font-medium text-foreground">Management</h2>
          <GroupedList>
            <Link
              href="/cr"
              className="flex items-center justify-between gap-4 px-4 py-3.5 transition-colors hover:bg-[var(--marker)]"
            >
              <div className="flex items-center gap-3">
                <FolderKanban className="h-4 w-4 shrink-0 text-[var(--accent)]" strokeWidth={1.5} />
                <div>
                  <p className="text-sm font-medium text-foreground">CR verification panel</p>
                  <p className="text-xs text-muted-foreground">
                    Approve classmates and review section submissions
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                {pendingCount > 0 && (
                  <Badge variant="verified" className="tabular-nums">
                    {pendingCount} pending
                  </Badge>
                )}
                <span className="font-mono text-xs text-muted-foreground">/cr</span>
              </div>
            </Link>

            {profile.role === 'admin' && (
              <Link
                href="/admin"
                className="flex items-center justify-between gap-4 px-4 py-3.5 transition-colors hover:bg-[var(--marker)]"
              >
                <div className="flex items-center gap-3">
                  <Shield className="h-4 w-4 shrink-0 text-[var(--accent)]" strokeWidth={1.5} />
                  <div>
                    <p className="text-sm font-medium text-foreground">System admin panel</p>
                    <p className="text-xs text-muted-foreground">
                      Manage users, CR assignments &amp; batch intake
                    </p>
                  </div>
                </div>
                <span className="font-mono text-xs text-muted-foreground">/admin</span>
              </Link>
            )}
          </GroupedList>
        </section>
      )}
    </PageShell>
  );
}