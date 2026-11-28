import { redirect } from 'next/navigation';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';
import { ThemeToggle } from '@/components/theme-toggle';
import { NotificationsBell } from '@/components/notifications-bell';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import {
  BookOpen,
  FolderKanban,
  GraduationCap,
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

  async function signOut() {
    'use server';
    const serverSupabase = await createClient();
    await serverSupabase.auth.signOut();
    redirect('/login');
  }

  return (
    <div className="flex-1 bg-background text-foreground">
      <header className="sticky top-0 z-20 border-b border-border bg-card/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 sm:px-6 py-3.5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-2xs">
              <GraduationCap className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-base sm:text-lg font-bold tracking-tight leading-none">
                PUC CSE Community
              </h1>
              <p className="text-xs text-muted-foreground mt-1">
                Welcome back, <span className="font-medium text-foreground">{profile.full_name}</span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <Badge variant="secondary" className="uppercase tracking-wider text-[11px]">
              {profile.role}
            </Badge>
            <NotificationsBell />
            <ThemeToggle />
            <form action={signOut}>
              <Button variant="outline" size="sm" type="submit" className="gap-1.5">
                <LogOut className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Sign Out</span>
              </Button>
            </form>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 sm:px-6 py-7 space-y-7">
        <Card className="border-border bg-card shadow-2xs">
          <CardHeader className="pb-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <CardTitle className="text-lg">Your Profile &amp; Section</CardTitle>
                <CardDescription className="font-mono text-xs mt-0.5">
                  {profile.email}
                </CardDescription>
              </div>
              <Badge variant="outline" className="text-xs">
                Verified Student
              </Badge>
            </div>
          </CardHeader>
          <CardContent className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-border/70 text-sm">
            <div className="rounded-lg bg-muted/60 p-3.5">
              <p className="text-xs text-muted-foreground">Student ID</p>
              <p className="mt-1 font-mono font-semibold text-foreground">{profile.student_id}</p>
            </div>
            <div className="rounded-lg bg-muted/60 p-3.5">
              <p className="text-xs text-muted-foreground">Batch &amp; Section</p>
              <p className="mt-1 font-semibold text-foreground">
                {sectionInfo
                  ? `Batch ${sectionInfo.batch_number} — Sec ${sectionInfo.section_name}`
                  : 'Not assigned'}
              </p>
            </div>
            <div className="rounded-lg bg-muted/60 p-3.5">
              <p className="text-xs text-muted-foreground">Current Semester</p>
              <p className="mt-1 font-semibold text-foreground">
                {sectionInfo ? `Semester ${sectionInfo.current_semester}` : '—'}
              </p>
            </div>
          </CardContent>
        </Card>

        <div className="space-y-3">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
            Quick Navigation
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            <Link
              href="/resources"
              className="group flex items-center gap-3 rounded-xl border border-border bg-card p-4 shadow-2xs transition hover:border-primary/50 hover:bg-accent/40"
            >
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                <BookOpen className="h-5 w-5" />
              </div>
              <div>
                <p className="text-sm font-semibold group-hover:text-primary transition-colors">
                  Section Resources
                </p>
                <p className="text-xs text-muted-foreground">Files, notes &amp; links</p>
              </div>
            </Link>

            <Link
              href="/forum"
              className="group flex items-center gap-3 rounded-xl border border-border bg-card p-4 shadow-2xs transition hover:border-primary/50 hover:bg-accent/40"
            >
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-secondary text-secondary-foreground">
                <MessageSquare className="h-5 w-5" />
              </div>
              <div>
                <p className="text-sm font-semibold group-hover:text-primary transition-colors">
                  Community Forum
                </p>
                <p className="text-xs text-muted-foreground">Posts &amp; discussions</p>
              </div>
            </Link>

            <Link
              href="/directory"
              className="group flex items-center gap-3 rounded-xl border border-border bg-card p-4 shadow-2xs transition hover:border-primary/50 hover:bg-accent/40"
            >
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-secondary text-secondary-foreground">
                <Users className="h-5 w-5" />
              </div>
              <div>
                <p className="text-sm font-semibold group-hover:text-primary transition-colors">
                  Section Directory
                </p>
                <p className="text-xs text-muted-foreground">Classmates in your section</p>
              </div>
            </Link>

            <Link
              href="/profile"
              className="group flex items-center gap-3 rounded-xl border border-border bg-card p-4 shadow-2xs transition hover:border-primary/50 hover:bg-accent/40"
            >
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-secondary text-secondary-foreground">
                <UserCheck className="h-5 w-5" />
              </div>
              <div>
                <p className="text-sm font-semibold group-hover:text-primary transition-colors">
                  My Profile
                </p>
                <p className="text-xs text-muted-foreground">Account &amp; email status</p>
              </div>
            </Link>
          </div>
        </div>

        {(profile.role === 'cr' || profile.role === 'admin') && (
          <div className="flex flex-wrap gap-3 pt-1">
            <Link
              href="/cr"
              className="inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-border bg-card px-4 text-sm font-medium text-foreground shadow-2xs transition hover:bg-accent"
            >
              <FolderKanban className="h-4 w-4 text-primary" />
              <span>Open CR Panel</span>
              {pendingCount > 0 && (
                <Badge variant="destructive" className="font-mono tabular-nums text-xs">
                  {pendingCount} pending
                </Badge>
              )}
            </Link>
            {profile.role === 'admin' && (
              <Link
                href="/admin"
                className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-primary/15 px-4 text-sm font-medium text-primary transition hover:bg-primary/25"
              >
                <Shield className="h-4 w-4" />
                Open System Admin Panel
              </Link>
            )}
          </div>
        )}
      </main>
    </div>
  );
}