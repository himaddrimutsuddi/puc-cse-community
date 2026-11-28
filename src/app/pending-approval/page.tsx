'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';

export default function PendingApprovalPage() {
  const router = useRouter();
  const supabase = createClient();
  const [status, setStatus] = useState<string>('pending');
  const [studentId, setStudentId] = useState<string>('');

  useEffect(() => {
    supabase.auth.getUser().then(async ({ data: { user } }) => {
      if (!user) {
        router.push('/login');
        return;
      }
      const { data } = await supabase
        .from('profiles')
        .select('status, student_id')
        .eq('id', user.id)
        .single();

      if (data) {
        setStatus(data.status);
        setStudentId(data.student_id);
        if (data.status === 'approved') {
          router.push('/dashboard');
        }
      }
    });
  }, [router, supabase]);

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    router.push('/login');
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
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-[960px] flex-1 items-center justify-center px-4 sm:px-6 py-10">
        <Card className="w-full max-w-md">
          <CardHeader>
            <div className="flex items-center justify-between gap-2">
              <CardTitle className="text-xl">Account verification</CardTitle>
              <Badge
                variant={
                  status === 'rejected' || status === 'suspended' ? 'destructive' : 'verified'
                }
              >
                {status.toUpperCase()}
              </Badge>
            </div>
            <CardDescription className="font-mono text-xs">
              {studentId ? `Student ID: ${studentId}` : 'Checking your profile...'}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 text-sm text-muted-foreground leading-relaxed">
            {status === 'pending' && (
              <p>
                Your email is confirmed. Your account is waiting for approval from your{' '}
                <strong className="font-medium text-foreground">Section CR</strong> or the{' '}
                <strong className="font-medium text-foreground">System Admin</strong>. Once
                approved, refresh or sign in again to enter the dashboard.
              </p>
            )}
            {status === 'rejected' && (
              <p>
                Your registration request was not approved. Please contact your Section CR or
                System Admin.
              </p>
            )}
            {status === 'suspended' && (
              <p>
                Your account is currently suspended. Contact the System Admin for assistance.
              </p>
            )}

            <div className="flex gap-2 pt-1">
              <Button variant="outline" className="w-full" onClick={() => window.location.reload()}>
                Refresh status
              </Button>
              <Button variant="ghost" className="w-full" onClick={handleSignOut}>
                Sign out
              </Button>
            </div>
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