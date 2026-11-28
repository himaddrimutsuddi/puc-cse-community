'use client';

import { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';
import { ThemeToggle } from '@/components/theme-toggle';
import { NotificationsBell } from '@/components/notifications-bell';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { ArrowLeft, CheckCircle2, Clock, FolderKanban, XCircle } from 'lucide-react';

interface StudentProfile {
  id: string;
  full_name: string;
  email: string;
  student_id: string;
  role: string;
  status: string;
  created_at: string;
}

export default function CRPanelPage() {
  const supabase = createClient();
  const [students, setStudents] = useState<StudentProfile[]>([]);
  const [sectionTitle, setSectionTitle] = useState('');
  const [message, setMessage] = useState<{ type: 'error' | 'success'; text: string } | null>(null);
  const [loading, setLoading] = useState(true);

  const loadSectionStudents = useCallback(async () => {
    setLoading(true);
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;

    const { data: me } = await supabase
      .from('profiles')
      .select('section_id, sections(batch_number, section_name, current_semester)')
      .eq('id', user.id)
      .single();

    if (me?.sections) {
      const sec = Array.isArray(me.sections) ? me.sections[0] : me.sections;
      if (sec) {
        setSectionTitle(
          `Batch ${sec.batch_number} — Section ${sec.section_name} (Semester ${sec.current_semester})`
        );
      }
    }

    if (me?.section_id) {
      const { data, error } = await supabase
        .from('profiles')
        .select('id, full_name, email, student_id, role, status, created_at')
        .eq('section_id', me.section_id)
        .order('created_at', { ascending: false });

      if (error) {
        setMessage({ type: 'error', text: error.message });
      } else if (data) {
        setStudents(data);
      }
    }
    setLoading(false);
  }, [supabase]);

  useEffect(() => {
    loadSectionStudents();
  }, [loadSectionStudents]);

  const updateStudentStatus = async (targetId: string, newStatus: 'approved' | 'rejected') => {
    setMessage(null);
    const {
      data: { user },
    } = await supabase.auth.getUser();

    const { error } = await supabase
      .from('profiles')
      .update({
        status: newStatus,
        verified_by: user?.id ?? null,
        verified_at: new Date().toISOString(),
      })
      .eq('id', targetId);

    if (error) {
      setMessage({ type: 'error', text: error.message });
      return;
    }

    setMessage({ type: 'success', text: `Student marked as ${newStatus}.` });
    loadSectionStudents();
  };

  const pendingStudents = students.filter(
    (s) => s.role === 'student' && s.status === 'pending'
  );

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="sticky top-0 z-20 border-b border-border bg-card/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 sm:px-6 py-3.5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-2xs">
              <FolderKanban className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base sm:text-lg font-bold tracking-tight leading-none">
                  Class Representative (CR) Panel
                </h1>
                {pendingStudents.length > 0 && (
                  <Badge variant="destructive" className="font-mono tabular-nums text-xs">
                    {pendingStudents.length} pending
                  </Badge>
                )}
              </div>
              <p className="text-xs text-muted-foreground mt-1">
                {sectionTitle || 'Your Assigned Section'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <NotificationsBell />
            <ThemeToggle />
            <Link
              href="/dashboard"
              className="inline-flex h-9 items-center justify-center gap-1.5 rounded-md border border-border bg-card px-3.5 text-sm font-medium text-foreground shadow-2xs transition hover:bg-accent"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Dashboard</span>
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 sm:px-6 py-7 space-y-6">
        {message && (
          <Alert variant={message.type === 'error' ? 'destructive' : 'default'}>
            <AlertDescription>{message.text}</AlertDescription>
          </Alert>
        )}

        {/* 1-Click Pending Approvals Queue */}
        {!loading && pendingStudents.length > 0 && (
          <Card className="border-primary/40 bg-primary/5 shadow-2xs">
            <CardHeader className="pb-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Clock className="h-4 w-4 text-primary" />
                  <CardTitle className="text-base">
                    Pending Approvals Queue ({pendingStudents.length})
                  </CardTitle>
                </div>
                <Badge variant="destructive" className="font-mono tabular-nums text-xs">
                  Action Needed
                </Badge>
              </div>
              <CardDescription>
                Verify each classmate&apos;s Student ID and approve their account in one click.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {pendingStudents.map((s) => (
                <div
                  key={s.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-card p-3.5"
                >
                  <div className="space-y-0.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-sm text-foreground">{s.full_name}</span>
                      <Badge variant="outline" className="font-mono text-xs">
                        ID: {s.student_id}
                      </Badge>
                    </div>
                    <p className="text-xs font-mono text-muted-foreground truncate">
                      {s.email} • Registered {new Date(s.created_at).toLocaleDateString()}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <Button
                      size="sm"
                      onClick={() => updateStudentStatus(s.id, 'approved')}
                      className="gap-1.5"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Approve
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => updateStudentStatus(s.id, 'rejected')}
                      className="gap-1.5 text-destructive hover:text-destructive"
                    >
                      <XCircle className="h-3.5 w-3.5" />
                      Reject
                    </Button>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        )}

        {/* Full Section Roster */}
        <Card className="border-border bg-card shadow-2xs">
          <CardHeader>
            <CardTitle>Section Student Roster &amp; Verification</CardTitle>
            <CardDescription>
              Approve verified classmates from your section or reject invalid registrations.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {loading ? (
              <p className="text-sm text-muted-foreground">Loading students...</p>
            ) : students.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No students found in your section yet.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Student ID</TableHead>
                      <TableHead>Full Name</TableHead>
                      <TableHead>Email</TableHead>
                      <TableHead>Role</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {students.map((s) => (
                      <TableRow key={s.id}>
                        <TableCell className="font-mono font-medium">{s.student_id}</TableCell>
                        <TableCell className="font-medium text-foreground">{s.full_name}</TableCell>
                        <TableCell className="text-xs font-mono text-muted-foreground">
                          {s.email}
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline">{s.role.toUpperCase()}</Badge>
                        </TableCell>
                        <TableCell>
                          <Badge
                            variant={
                              s.status === 'approved'
                                ? 'default'
                                : s.status === 'rejected'
                                ? 'destructive'
                                : 'secondary'
                            }
                          >
                            {s.status.toUpperCase()}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right space-x-2 whitespace-nowrap">
                          {s.role === 'student' && (
                            <>
                              {s.status !== 'approved' && (
                                <Button
                                  size="sm"
                                  onClick={() => updateStudentStatus(s.id, 'approved')}
                                >
                                  Approve
                                </Button>
                              )}
                              {s.status !== 'rejected' && (
                                <Button
                                  size="sm"
                                  variant="destructive"
                                  onClick={() => updateStudentStatus(s.id, 'rejected')}
                                >
                                  Reject
                                </Button>
                              )}
                            </>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>
      </main>
    </div>
  );
}