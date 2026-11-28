'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

const PUC_EMAIL_REGEX = /^[a-z0-9._%+-]+@bscse\.puc\.ac\.bd$/i;
const GMAIL_REGEX = /^[a-z0-9._%+-]+@gmail\.com$/i;
const VALID_SECTIONS = ['A', 'B', 'C', 'D', 'E', 'F'] as const;

function getSemesterPreview(
  batch: number,
  latestBatch: number
): { semester: number; graduated: boolean } {
  const rawSem = latestBatch + 1 - batch;
  if (rawSem > 8) return { semester: 8, graduated: true };
  if (rawSem < 1) return { semester: 1, graduated: false };
  return { semester: rawSem, graduated: false };
}

export default function RegisterPage() {
  const supabase = useMemo(() => createClient(), []);

  const [latestBatch, setLatestBatch] = useState<number>(50);
  const [loadingSettings, setLoadingSettings] = useState(true);

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [studentId, setStudentId] = useState('');
  const [batchNumber, setBatchNumber] = useState('');
  const [sectionName, setSectionName] = useState('');
  const [password, setPassword] = useState('');

  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [registeredWithUniEmail, setRegisteredWithUniEmail] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let active = true;

    const fallbackTimer = setTimeout(() => {
      if (active) setLoadingSettings(false);
    }, 4000);

    async function loadLatestBatch() {
      try {
        const { data } = await supabase
          .from('app_settings')
          .select('latest_batch')
          .eq('id', 1)
          .single();

        if (active && data?.latest_batch) {
          setLatestBatch(data.latest_batch);
        }
      } catch {
        // Keep default latestBatch fallback on slow/offline connections
      } finally {
        clearTimeout(fallbackTimer);
        if (active) setLoadingSettings(false);
      }
    }

    loadLatestBatch();

    return () => {
      active = false;
      clearTimeout(fallbackTimer);
    };
  }, [supabase]);

  const minBatch = latestBatch - 7;

  const batchOptions = useMemo(() => {
    const list: { batch: number; semester: number; graduated: boolean }[] = [];
    for (let b = latestBatch; b >= minBatch; b--) {
      const info = getSemesterPreview(b, latestBatch);
      list.push({ batch: b, ...info });
    }
    return list;
  }, [latestBatch, minBatch]);

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const normalizedEmail = email.trim().toLowerCase();
    const normalizedStudentId = studentId.trim();
    const batchNum = Number(batchNumber);
    const normalizedSection = sectionName.trim().toUpperCase();

    const isUniversityEmail = PUC_EMAIL_REGEX.test(normalizedEmail);
    const isGmail = GMAIL_REGEX.test(normalizedEmail);

    if (!isUniversityEmail && !isGmail) {
      setError(
        'Please use your Premier University CSE email (@bscse.puc.ac.bd) or a @gmail.com address.'
      );
      return;
    }
    if (!normalizedStudentId) {
      setError('Please enter your Student ID.');
      return;
    }
    if (!batchNumber || Number.isNaN(batchNum) || batchNum < minBatch || batchNum > latestBatch) {
      setError(`Please select a valid Batch (${minBatch}–${latestBatch}).`);
      return;
    }
    if (!VALID_SECTIONS.includes(normalizedSection as (typeof VALID_SECTIONS)[number])) {
      setError('Please select a valid Section (A–F).');
      return;
    }

    setLoading(true);
    try {
      const { data: secRows, error: secError } = await supabase.rpc('get_or_create_section', {
        p_batch: batchNum,
        p_section: normalizedSection,
      });

      if (secError) {
        setError(secError.message);
        return;
      }

      const sectionRecord = Array.isArray(secRows) ? secRows[0] : secRows;

      const { error: signUpError } = await supabase.auth.signUp({
        email: normalizedEmail,
        password,
        options: {
          emailRedirectTo: `${window.location.origin}/auth/callback`,
          data: {
            full_name: fullName.trim(),
            student_id: normalizedStudentId,
            batch_number: String(batchNum),
            section_name: normalizedSection,
            section_id: sectionRecord?.id ?? null,
          },
        },
      });

      if (signUpError) {
        setError(signUpError.message);
        return;
      }

      setRegisteredWithUniEmail(isUniversityEmail);
      setSuccess(true);
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : 'Could not complete sign-up on this connection. Try again or open the HTTPS site on Vercel.'
      );
    } finally {
      setLoading(false);
    }
  };

  if (success) {
    return (
      <div className="min-h-screen flex flex-col justify-between bg-background text-foreground">
        <header className="border-b border-border bg-background">
          <div className="mx-auto flex w-full max-w-[960px] items-center justify-between px-4 sm:px-6 py-4">
            <Link
              href="/"
              className="font-serif text-lg sm:text-xl font-medium tracking-tight text-foreground"
            >
              PUC CSE Community
            </Link>
          </div>
        </header>

        <main className="mx-auto flex w-full max-w-[960px] flex-1 items-center justify-center px-4 sm:px-6 py-10">
          <Card className="w-full max-w-md">
            <CardHeader>
              <CardTitle className="text-2xl">Check your inbox</CardTitle>
              <CardDescription>
                We sent a confirmation link to{' '}
                <span className="font-mono text-foreground">{email}</span>.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4 text-sm text-muted-foreground leading-relaxed">
              <p>1. Open your email inbox and click the confirmation link.</p>
              {registeredWithUniEmail ? (
                <p>
                  2. Because you registered with{' '}
                  <code className="rounded-[6px] bg-[var(--marker)] px-1.5 py-0.5 font-mono text-xs text-foreground">
                    @bscse.puc.ac.bd
                  </code>
                  , your student account activates immediately once confirmed.
                </p>
              ) : (
                <p>
                  2. Because you registered with{' '}
                  <code className="rounded-[6px] bg-[var(--marker)] px-1.5 py-0.5 font-mono text-xs text-foreground">
                    @gmail.com
                  </code>
                  , your account stays pending until your section’s CR or an admin verifies your
                  Student ID.
                </p>
              )}
              <Link
                href="/login"
                className="inline-flex h-9 w-full items-center justify-center rounded-[6px] bg-[var(--primary)] px-4 text-sm font-medium text-[var(--on-primary)] transition-colors hover:bg-[var(--primary-hover)]"
              >
                Go to sign in
              </Link>
            </CardContent>
          </Card>
        </main>

        <footer className="border-t border-border bg-background">
          <div className="mx-auto w-full max-w-[960px] px-4 sm:px-6 py-4 text-xs text-muted-foreground">
            PUC CSE Community · Independent Student Platform
          </div>
        </footer>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col justify-between bg-background text-foreground">
      <header className="border-b border-border bg-background">
        <div className="mx-auto flex w-full max-w-[960px] items-center justify-between px-4 sm:px-6 py-4">
          <Link
            href="/"
            className="font-serif text-lg sm:text-xl font-medium tracking-tight text-foreground"
          >
            PUC CSE Community
          </Link>
          <Link
            href="/login"
            className="text-sm font-medium text-muted-foreground hover:text-foreground hover:underline underline-offset-4 transition-colors"
          >
            Sign in
          </Link>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-[960px] flex-1 items-center justify-center px-4 sm:px-6 py-10">
        <Card className="w-full max-w-md">
          <CardHeader>
            <CardTitle className="text-2xl">Create your account</CardTitle>
            <CardDescription className="leading-relaxed">
              Use{' '}
              <code className="rounded-[6px] bg-[var(--marker)] px-1.5 py-0.5 font-mono text-xs text-foreground">
                @bscse.puc.ac.bd
              </code>{' '}
              for instant access, or{' '}
              <code className="rounded-[6px] bg-[var(--marker)] px-1.5 py-0.5 font-mono text-xs text-foreground">
                @gmail.com
              </code>{' '}
              for CR/Admin verification.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleRegister} className="space-y-4">
              {error && (
                <Alert variant="destructive">
                  <AlertDescription>{error}</AlertDescription>
                </Alert>
              )}

              <div className="space-y-1.5">
                <Label htmlFor="email">Email address</Label>
                <Input
                  id="email"
                  type="email"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  placeholder="you@bscse.puc.ac.bd or you@gmail.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="studentId">Student ID</Label>
                <Input
                  id="studentId"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  className="font-mono"
                  placeholder="Enter Student ID"
                  value={studentId}
                  onChange={(e) => setStudentId(e.target.value)}
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label>Batch</Label>
                  <Select
                    value={batchNumber}
                    onValueChange={(val) => setBatchNumber(val ?? '')}
                    disabled={loadingSettings}
                  >
                    <SelectTrigger className="w-full bg-surface border-border">
                      <SelectValue placeholder={loadingSettings ? 'Loading...' : 'Select batch'} />
                    </SelectTrigger>
                    <SelectContent>
                      {batchOptions.map((item) => (
                        <SelectItem key={item.batch} value={String(item.batch)}>
                          Batch {item.batch}{' '}
                          {item.graduated ? '(Graduated)' : `(Sem ${item.semester})`}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label>Section</Label>
                  <Select
                    value={sectionName}
                    onValueChange={(val) => setSectionName(val ?? '')}
                  >
                    <SelectTrigger className="w-full bg-surface border-border">
                      <SelectValue placeholder="Select section" />
                    </SelectTrigger>
                    <SelectContent>
                      {VALID_SECTIONS.map((sec) => (
                        <SelectItem key={sec} value={sec}>
                          Section {sec}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="fullName">Full name</Label>
                <Input
                  id="fullName"
                  placeholder="Your full name"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="password">Password</Label>
                <Input
                  id="password"
                  type="password"
                  minLength={8}
                  placeholder="At least 8 characters"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
              </div>

              <Button
                type="submit"
                className="w-full"
                disabled={loading || loadingSettings || !batchNumber || !sectionName}
              >
                {loading ? 'Creating account...' : 'Register'}
              </Button>

              <p className="text-center text-sm text-muted-foreground">
                Already have an account?{' '}
                <Link
                  href="/login"
                  className="font-medium text-foreground underline underline-offset-4"
                >
                  Sign in
                </Link>
              </p>
            </form>
          </CardContent>
        </Card>
      </main>

      <footer className="border-t border-border bg-background">
        <div className="mx-auto w-full max-w-[960px] px-4 sm:px-6 py-4 text-xs text-muted-foreground">
          PUC CSE Community · Independent Student Platform
        </div>
      </footer>
    </div>
  );
}