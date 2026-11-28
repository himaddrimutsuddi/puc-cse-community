'use client';

import { useState } from 'react';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { GraduationCap } from 'lucide-react';

export default function ForgotPasswordPage() {
  const supabase = createClient();
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState<{ type: 'error' | 'success'; text: string } | null>(null);
  const [loading, setLoading] = useState(false);

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage(null);
    setLoading(true);

    const { error } = await supabase.auth.resetPasswordForEmail(email.trim().toLowerCase(), {
      redirectTo: `${window.location.origin}/auth/callback?next=/profile`,
    });

    setLoading(false);

    if (error) {
      setMessage({ type: 'error', text: error.message });
      return;
    }

    setMessage({
      type: 'success',
      text: 'Password reset link sent. Open your university email inbox to set a new password.',
    });
  };

  return (
    <div className="min-h-screen flex flex-col justify-between bg-background text-foreground p-4 sm:p-6">
      <div className="mx-auto flex w-full max-w-[960px] items-center justify-between">
        <Link href="/" className="flex items-center gap-2 font-serif text-sm font-medium">
          <span className="flex h-7 w-7 items-center justify-center rounded-[6px] border border-border bg-surface text-foreground">
            <GraduationCap className="h-4 w-4" strokeWidth={1.5} />
          </span>
          <span>PUC CSE Community</span>
        </Link>
      </div>

      <div className="flex flex-1 items-center justify-center py-6">
        <Card className="w-full max-w-md">
          <CardHeader>
            <CardTitle>Reset your password</CardTitle>
            <CardDescription>
              Enter your <code className="font-mono text-foreground">@bscse.puc.ac.bd</code> email
              to receive a password recovery link.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleReset} className="space-y-4">
              {message && (
                <Alert variant={message.type === 'error' ? 'destructive' : 'default'}>
                  <AlertDescription>{message.text}</AlertDescription>
                </Alert>
              )}

              <div className="space-y-1.5">
                <Label htmlFor="email">University email</Label>
                <Input
                  id="email"
                  type="email"
                  className="font-mono"
                  placeholder="you@bscse.puc.ac.bd"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>

              <Button type="submit" className="w-full" disabled={loading}>
                {loading ? 'Sending reset link...' : 'Send reset link'}
              </Button>

              <p className="text-center text-xs text-muted-foreground">
                Remembered your password?{' '}
                <Link
                  href="/login"
                  className="font-medium text-foreground underline underline-offset-4"
                >
                  Back to sign in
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