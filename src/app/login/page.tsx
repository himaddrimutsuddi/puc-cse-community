'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';

export default function LoginPage() {
  const router = useRouter();
  const supabase = createClient();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email: email.trim().toLowerCase(),
        password,
      });

      if (signInError) {
        setError(signInError.message);
        return;
      }

      router.push('/dashboard');
      router.refresh();
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : 'Could not sign in over this connection. Try again or open the HTTPS site on Vercel.'
      );
    } finally {
      setLoading(false);
    }
  };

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
            href="/register"
            className="text-sm font-medium text-muted-foreground hover:text-foreground hover:underline underline-offset-4 transition-colors"
          >
            Register
          </Link>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-[960px] flex-1 items-center justify-center px-4 sm:px-6 py-10">
        <Card className="w-full max-w-md">
          <CardHeader>
            <CardTitle className="text-2xl">Sign in</CardTitle>
            <CardDescription className="leading-relaxed">
              Use your{' '}
              <code className="rounded-[6px] bg-[var(--marker)] px-1.5 py-0.5 font-mono text-xs text-foreground">
                @bscse.puc.ac.bd
              </code>{' '}
              or registered{' '}
              <code className="rounded-[6px] bg-[var(--marker)] px-1.5 py-0.5 font-mono text-xs text-foreground">
                @gmail.com
              </code>{' '}
              account.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleLogin} className="space-y-4">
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
                  placeholder="you@bscse.puc.ac.bd"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label htmlFor="password">Password</Label>
                  <Link
                    href="/forgot-password"
                    className="text-xs text-muted-foreground hover:text-foreground hover:underline underline-offset-4 transition-colors"
                  >
                    Forgot password?
                  </Link>
                </div>
                <Input
                  id="password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
              </div>

              <Button type="submit" className="w-full" disabled={loading}>
                {loading ? 'Signing in...' : 'Sign in'}
              </Button>

              <p className="text-center text-sm text-muted-foreground">
                New student?{' '}
                <Link
                  href="/register"
                  className="font-medium text-foreground underline underline-offset-4"
                >
                  Create an account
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