'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';
import { ThemeToggle } from '@/components/theme-toggle';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { GraduationCap } from 'lucide-react';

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
  const supabase = createClient();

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
    async function loadLatestBatch() {
      setLoadingSettings(true);
      const { data } = await supabase
        .from('app_settings')
        .select('latest_batch')
        .eq('id', 1)
        .single();

      if (data?.latest_batch) {
        setLatestBatch(data.latest_batch);
      }
      setLoadingSettings(false);
    }

    loadLatestBatch();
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
      <div className="min-h-screen flex flex-col justify-between bg-background text-foreground p-4 sm:p-6">
        <div className="flex justify-end">
          <ThemeToggle />
        </div>
        <div className="flex flex-1 items-center justify-center">
          <Card className="w-full max-w-md border-border bg-card shadow-2xs">
            <CardHeader>
              <CardTitle>Check Your Email Inbox</CardTitle>
              <CardDescription>
                We sent a confirmation link to{' '}
                <strong className="text-foreground">{email}</strong>.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4 text-sm text-muted-foreground">
              <p>1. Open your email inbox and click the confirmation link.</p>
              {registeredWithUniEmail ? (
                <p>
                  2. Because you registered with your official{' '}
                  <strong className="text-foreground">@bscse.puc.ac.bd</strong> email, your student
                  account will activate immediately once confirmed!
                </p>
              ) : (
                <p>
                  2. Because you registered with{' '}
                  <strong className="text-foreground">@gmail.com</strong>, your account will remain
                  pending until your Section CR or System Admin verifies your Student ID.
                </p>
              )}
              <Link
                href="/login"
                className="inline-flex h-10 w-full items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground shadow-2xs transition hover:bg-primary/90"
              >
                Go to Login
              </Link>
            </CardContent>
          </Card>
        </div>
        <div />
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col justify-between bg-background text-foreground p-4 sm:p-6">
      <div className="mx-auto flex w-full max-w-md items-center justify-between">
        <Link href="/" className="flex items-center gap-2 text-sm font-semibold">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <GraduationCap className="h-4 w-4" />
          </span>
          <span>PUC CSE Community</span>
        </Link>
        <ThemeToggle />
      </div>

      <div className="flex flex-1 items-center justify-center py-6">
        <Card className="w-full max-w-md border-border bg-card shadow-2xs">
          <CardHeader>
            <CardTitle>Create Your Student Account</CardTitle>
            <CardDescription>
              Sign up with <code className="font-mono text-foreground">@bscse.puc.ac.bd</code>{' '}
              (instant access) or <code className="font-mono text-foreground">@gmail.com</code>{' '}
              (verified by your Section CR/Admin).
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
                <Label htmlFor="email">Email Address</Label>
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
                <p className="text-xs text-muted-foreground">
                  Use <strong className="text-foreground">@bscse.puc.ac.bd</strong> for automatic
                  approval, or <strong className="text-foreground">@gmail.com</strong> if you
                  don&apos;t have your university email yet.
                </p>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="studentId">Student ID</Label>
                <Input
                  id="studentId"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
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
                    <SelectTrigger className="w-full">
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
                    <SelectTrigger className="w-full">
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
                <Label htmlFor="fullName">Full Name</Label>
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
                {loading ? 'Creating Account...' : 'Register'}
              </Button>

              <p className="text-center text-sm text-muted-foreground">
                Already have an account?{' '}
                <Link href="/login" className="underline font-medium text-foreground">
                  Sign in
                </Link>
              </p>
            </form>
          </CardContent>
        </Card>
      </div>
      <div />
    </div>
  );
}