import Link from 'next/link';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { ThemeToggle } from '@/components/theme-toggle';
import { ArrowRight, BookOpen, GraduationCap, MessageSquare, ShieldCheck } from 'lucide-react';

export default async function HomePage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (user) {
    redirect('/dashboard');
  }

  return (
    <main className="relative flex-1 flex flex-col justify-between bg-background text-foreground overflow-hidden">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-80 bg-gradient-to-b from-primary/10 via-primary/5 to-transparent"
      />

      <header className="relative z-10 mx-auto flex w-full max-w-5xl items-center justify-between px-6 py-5">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-xs">
            <GraduationCap className="h-5 w-5" />
          </div>
          <div className="text-left">
            <p className="text-sm font-semibold tracking-tight">PUC CSE Community</p>
            <p className="text-xs text-muted-foreground">Premier University, Chattogram</p>
          </div>
        </div>
        <ThemeToggle />
      </header>

      <section className="relative z-10 mx-auto flex max-w-3xl flex-col items-center px-6 py-12 text-center space-y-6">
        <span className="inline-flex items-center rounded-full border border-border bg-card px-3.5 py-1 text-xs font-medium text-muted-foreground shadow-2xs">
          Student-Led Department Hub • B.Sc. in CSE
        </span>

        <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-foreground">
          Your Section Notes, Discussions &amp; CSE Hub in One Place
        </h1>

        <p className="max-w-xl text-sm sm:text-base leading-relaxed text-muted-foreground">
          Built by and for CSE students at Premier University, Chattogram to share section resources,
          join academic discussions, and stay connected with classmates.
        </p>

        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <Link
            href="/login"
            className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-primary px-6 text-sm font-medium text-primary-foreground shadow-xs transition hover:bg-primary/90"
          >
            Sign In
            <ArrowRight className="h-4 w-4" />
          </Link>
          <Link
            href="/register"
            className="inline-flex h-10 items-center justify-center rounded-lg border border-border bg-card px-6 text-sm font-medium text-foreground shadow-2xs transition hover:bg-accent hover:text-accent-foreground"
          >
            Register Account
          </Link>
        </div>

        <div className="grid w-full grid-cols-1 sm:grid-cols-3 gap-4 pt-8 text-left">
          <div className="rounded-xl border border-border bg-card p-4 shadow-2xs space-y-1.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent text-accent-foreground">
              <BookOpen className="h-4 w-4" />
            </div>
            <h2 className="text-sm font-semibold">Section Resources</h2>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Access lecture notes, lab files, and links organized by batch, section, and semester.
            </p>
          </div>

          <div className="rounded-xl border border-border bg-card p-4 shadow-2xs space-y-1.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent text-accent-foreground">
              <MessageSquare className="h-4 w-4" />
            </div>
            <h2 className="text-sm font-semibold">Community Forum</h2>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Ask questions, share study tips, and follow threaded discussions with peers.
            </p>
          </div>

          <div className="rounded-xl border border-border bg-card p-4 shadow-2xs space-y-1.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent text-accent-foreground">
              <ShieldCheck className="h-4 w-4" />
            </div>
            <h2 className="text-sm font-semibold">Verified Students</h2>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Instant access for @bscse.puc.ac.bd emails and CR/Admin verification for @gmail.com.
            </p>
          </div>
        </div>
      </section>

      <footer className="relative z-10 mx-auto w-full max-w-5xl px-6 py-5 text-center text-xs text-muted-foreground border-t border-border/60">
        PUC CSE Community • Independent Student Platform
      </footer>
    </main>
  );
}