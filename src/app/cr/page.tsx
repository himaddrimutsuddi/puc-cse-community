'use client';

import { useEffect, useState, useCallback } from 'react';
import { createClient } from '@/lib/supabase/client';
import { PageShell, GroupedList } from '@/components/page-shell';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { CheckCircle2, XCircle } from 'lucide-react';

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
          `Batch ${sec.batch_number} · Sec ${sec.section_name} · Sem ${sec.current_semester}`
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
    <PageShell
      title="CR verification panel"
      subtitle={sectionTitle || 'Your assigned section'}
      backHref="/dashboard"
      actions={
        pendingStudents.length > 0 ? (
          <Badge variant="verified" className="tabular-nums">
            {pendingStudents.length} pending
          </Badge>
        ) : undefined
      }
    >
      {message && (
        <Alert variant={message.type === 'error' ? 'destructive' : 'default'}>
          <AlertDescription>{message.text}</AlertDescription>
        </Alert>
      )}

      {/* Pending Approvals Queue */}
      {!loading && pendingStudents.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-serif text-lg font-medium text-foreground">
              Pending approvals ({pendingStudents.length})
            </h2>
            <Badge variant="verified">ACTION NEEDED</Badge>
          </div>

          <GroupedList>
            {pendingStudents.map((s) => (
              <div
                key={s.id}
                className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-medium text-foreground">{s.full_name}</span>
                    <Badge variant="outline">{s.student_id}</Badge>
                  </div>
                  <p className="font-mono text-xs text-muted-foreground truncate">
                    {s.email} · {new Date(s.created_at).toLocaleDateString()}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <Button size="sm" onClick={() => updateStudentStatus(s.id, 'approved')}>
                    <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                    <span>Approve</span>
                  </Button>
                  <Button
                    size="sm"
                    variant="destructive"
                    onClick={() => updateStudentStatus(s.id, 'rejected')}
                  >
                    <XCircle className="h-3.5 w-3.5" strokeWidth={1.5} />
                    <span>Reject</span>
                  </Button>
                </div>
              </div>
            ))}
          </GroupedList>
        </section>
      )}

      {/* Full Section Roster */}
      <section className="space-y-3">
        <h2 className="font-serif text-lg font-medium text-foreground">
          Section student roster
        </h2>

        {loading ? (
          <p className="font-mono text-xs text-muted-foreground">Loading students...</p>
        ) : students.length === 0 ? (
          <GroupedList>
            <div className="px-4 py-8 text-center text-sm text-muted-foreground">
              No students found in your section yet.
            </div>
          </GroupedList>
        ) : (
          <GroupedList>
            {students.map((s) => {
              const isVerifiedRole = s.role === 'cr' || s.role === 'admin';
              return (
                <div
                  key={s.id}
                  className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5 transition-colors hover:bg-[var(--marker)]"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-medium text-foreground">{s.full_name}</span>
                      <Badge variant="outline">{s.student_id}</Badge>
                      <Badge variant={isVerifiedRole ? 'verified' : 'secondary'}>
                        {s.role.toUpperCase()}
                      </Badge>
                      <Badge variant={s.status === 'rejected' ? 'destructive' : 'outline'}>
                        {s.status.toUpperCase()}
                      </Badge>
                    </div>
                    <p className="font-mono text-xs text-muted-foreground truncate">{s.email}</p>
                  </div>

                  {s.role === 'student' && (
                    <div className="flex items-center gap-2">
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
                    </div>
                  )}
                </div>
              );
            })}
          </GroupedList>
        )}
      </section>
    </PageShell>
  );
}