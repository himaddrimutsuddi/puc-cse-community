'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { ThemeToggle } from '@/components/theme-toggle';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { GraduationCap } from 'lucide-react';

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
    <div className="min-h-screen flex flex-col justify-between bg-background text-foreground p-4 sm:p-6">
      <div className="mx-auto flex w-full max-w-md items-center justify-between">
        <div className="flex items-center gap-2 text-sm font-semibold">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <GraduationCap className="h-4 w-4" />
          </span>
          <span>PUC CSE Community</span>
        </div>
        <ThemeToggle />
      </div>

      <div className="flex flex-1 items-center justify-center py-6">
        <Card className="w-full max-w-md border-border bg-card shadow-2xs">
          <CardHeader>
            <div className="flex items-center justify-between gap-2">
              <CardTitle>Account Verification Status</CardTitle>
              <Badge
                variant={
                  status === 'rejected' || status === 'suspended' ? 'destructive' : 'secondary'
                }
              >
                {status.toUpperCase()}
              </Badge>
            </div>
            <CardDescription className="font-mono text-xs">
              {studentId ? `Student ID: ${studentId}` : 'Checking your profile...'}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 text-sm text-muted-foreground">
            {status === 'pending' && (
              <p>
                Your email is confirmed! Your account is waiting for approval from your{' '}
                <strong className="text-foreground">Section CR</strong> or the{' '}
                <strong className="text-foreground">System Admin</strong>. Once approved, refresh or
                sign in again to enter the dashboard.
              </p>
            )}
            {status === 'rejected' && (
              <p>
                Your registration request was not approved. Please contact your Section CR or System
                Admin.
              </p>
            )}
            {status === 'suspended' && (
              <p>
                Your account is currently suspended. Contact the System Admin for assistance.
              </p>
            )}

            <div className="flex gap-2 pt-1">
              <Button variant="outline" className="w-full" onClick={() => window.location.reload()}>
                Refresh Status
              </Button>
              <Button variant="ghost" className="w-full" onClick={handleSignOut}>
                Sign Out
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
      <div />
    </div>
  );
}