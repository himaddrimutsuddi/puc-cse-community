'use client';

import { useEffect, useState, useCallback, useMemo } from 'react';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';
import { ThemeToggle } from '@/components/theme-toggle';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { ArrowLeft, Layers, Plus, Shield, Users } from 'lucide-react';

const VALID_SECTIONS = ['A', 'B', 'C', 'D', 'E', 'F'] as const;

interface Section {
  id: string;
  batch_number: number;
  section_name: string;
  current_semester: number;
  is_graduated: boolean;
}

interface UserProfile {
  id: string;
  full_name: string;
  email: string;
  student_id: string;
  role: 'student' | 'cr' | 'moderator' | 'admin';
  status: 'pending' | 'approved' | 'rejected' | 'suspended';
  can_moderate_resources: boolean;
  section_id: string | null;
  sections:
    | { batch_number: number; section_name: string }
    | { batch_number: number; section_name: string }[]
    | null;
}

export default function AdminPanelPage() {
  const supabase = createClient();
  const [sections, setSections] = useState<Section[]>([]);
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [latestBatch, setLatestBatch] = useState<number>(50);

  const [newBatch, setNewBatch] = useState('');
  const [newSection, setNewSection] = useState('');
  const [newSemester, setNewSemester] = useState('1');

  const [message, setMessage] = useState<{ type: 'error' | 'success'; text: string } | null>(null);
  const [advancing, setAdvancing] = useState(false);
  const [openingIntake, setOpeningIntake] = useState(false);

  const loadData = useCallback(async () => {
    const [secRes, userRes, settingsRes] = await Promise.all([
      supabase
        .from('sections')
        .select('*')
        .order('batch_number', { ascending: false })
        .order('section_name', { ascending: true }),
      supabase
        .from('profiles')
        .select(
          'id, full_name, email, student_id, role, status, can_moderate_resources, section_id, sections(batch_number, section_name)'
        )
        .order('created_at', { ascending: false }),
      supabase.from('app_settings').select('latest_batch').eq('id', 1).single(),
    ]);

    if (secRes.data) setSections(secRes.data);
    if (userRes.data) setUsers(userRes.data as UserProfile[]);
    if (settingsRes.data?.latest_batch) setLatestBatch(settingsRes.data.latest_batch);
  }, [supabase]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // All valid active batches (e.g., 50 down to 43) plus any older batch currently assigned
  const availableBatches = useMemo(() => {
    const set = new Set<number>();
    for (let b = latestBatch; b >= latestBatch - 7; b--) {
      set.add(b);
    }
    for (const s of sections) {
      set.add(s.batch_number);
    }
    return Array.from(set).sort((a, b) => b - a);
  }, [latestBatch, sections]);

  const handleCreateSection = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage(null);

    const { error } = await supabase.from('sections').insert({
      batch_number: Number(newBatch),
      section_name: newSection.trim().toUpperCase(),
      current_semester: Number(newSemester),
    });

    if (error) {
      setMessage({ type: 'error', text: error.message });
      return;
    }

    setNewBatch('');
    setNewSection('');
    setNewSemester('1');
    setMessage({ type: 'success', text: 'Section created.' });
    loadData();
  };

  const handleAdvanceAllSemesters = async () => {
    const confirmed = window.confirm(
      'Advance ALL non-graduated sections to the next semester? Sections past Semester 8 will be marked graduated.'
    );
    if (!confirmed) return;

    setAdvancing(true);
    setMessage(null);
    const { data, error } = await supabase.rpc('advance_all_semesters');
    setAdvancing(false);

    if (error) {
      setMessage({ type: 'error', text: error.message });
      return;
    }

    setMessage({ type: 'success', text: `Advanced ${data} active section(s) to the next semester.` });
    loadData();
  };

  const handleOpenNextIntake = async () => {
    const nextBatch = latestBatch + 1;
    const confirmed = window.confirm(
      `Open Batch ${nextBatch} intake (Semester 1) and advance all existing batches by +1 semester?`
    );
    if (!confirmed) return;

    setOpeningIntake(true);
    setMessage(null);
    const { data, error } = await supabase.rpc('advance_batch_intake');
    setOpeningIntake(false);

    if (error) {
      setMessage({ type: 'error', text: error.message });
      return;
    }

    const updatedLatest = typeof data === 'number' ? data : nextBatch;
    setLatestBatch(updatedLatest);
    setMessage({
      type: 'success',
      text: `Opened Batch ${updatedLatest} intake (Semester 1) and updated all active section semesters!`,
    });
    loadData();
  };

  const handleUserBatchOrSectionChange = async (
    userId: string,
    targetBatch: number,
    targetSectionName: string
  ) => {
    setMessage(null);
    const cleanSection = targetSectionName.trim().toUpperCase();

    // Find existing section first, or auto-create via RPC if within active range
    let targetSectionId =
      sections.find(
        (s) =>
          s.batch_number === targetBatch &&
          s.section_name.trim().toUpperCase() === cleanSection
      )?.id ?? null;

    if (!targetSectionId) {
      const { data: rpcRows, error: rpcError } = await supabase.rpc('get_or_create_section', {
        p_batch: targetBatch,
        p_section: cleanSection,
      });

      if (rpcError) {
        setMessage({ type: 'error', text: rpcError.message });
        return;
      }

      const created = Array.isArray(rpcRows) ? rpcRows[0] : rpcRows;
      targetSectionId = created?.id ?? null;
    }

    if (!targetSectionId) {
      setMessage({ type: 'error', text: 'Could not resolve target batch and section.' });
      return;
    }

    const { error } = await supabase
      .from('profiles')
      .update({ section_id: targetSectionId })
      .eq('id', userId);

    if (error) {
      setMessage({ type: 'error', text: error.message });
      return;
    }

    setMessage({
      type: 'success',
      text: `Updated user to Batch ${targetBatch} — Section ${cleanSection}.`,
    });
    loadData();
  };

  const handleUserUpdate = async (
    userId: string,
    updates: Partial<Pick<UserProfile, 'role' | 'status' | 'can_moderate_resources' | 'section_id'>>
  ) => {
    setMessage(null);
    const { error } = await supabase.from('profiles').update(updates).eq('id', userId);

    if (error) {
      setMessage({ type: 'error', text: error.message });
      return;
    }

    setMessage({ type: 'success', text: 'User updated.' });
    loadData();
  };

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="sticky top-0 z-20 border-b border-border bg-card/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 sm:px-6 py-3.5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-2xs">
              <Shield className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-base sm:text-lg font-bold tracking-tight leading-none">
                System Admin Dashboard
              </h1>
              <p className="text-xs text-muted-foreground mt-1">
                Manage batches, sections, roles, and user approvals
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              onClick={handleAdvanceAllSemesters}
              disabled={advancing}
            >
              {advancing ? 'Advancing...' : 'Advance Semesters (+1)'}
            </Button>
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

      <main className="mx-auto max-w-6xl px-4 sm:px-6 py-7 space-y-6">
        {message && (
          <Alert variant={message.type === 'error' ? 'destructive' : 'default'}>
            <AlertDescription>{message.text}</AlertDescription>
          </Alert>
        )}

        {/* Section Management */}
        <Card className="border-border bg-card shadow-2xs">
          <CardHeader>
            <div className="flex items-center gap-2">
              <Layers className="h-4 w-4 text-primary" />
              <CardTitle>Sections &amp; Semesters</CardTitle>
            </div>
            <CardDescription>
              Create new batch sections, open the next batch intake, or view current semester progression.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* 1-Click Next Intake Box */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-muted/40 p-4">
              <div>
                <p className="text-sm font-medium text-foreground">
                  Current Active Intake: Batch {latestBatch} (Registration Batches{' '}
                  {latestBatch - 7}–{latestBatch})
                </p>
                <p className="text-xs text-muted-foreground">
                  When a new batch arrives, open Batch {latestBatch + 1} (Semester 1) and bump all
                  existing active batches by +1 semester.
                </p>
              </div>
              <Button onClick={handleOpenNextIntake} disabled={openingIntake}>
                {openingIntake
                  ? 'Updating...'
                  : `Open Batch ${latestBatch + 1} Intake (+1 Sem)`}
              </Button>
            </div>

            <form onSubmit={handleCreateSection} className="grid sm:grid-cols-4 gap-3 items-end">
              <div className="space-y-1.5">
                <Label htmlFor="batch">Batch Number (Max {latestBatch})</Label>
                <Input
                  id="batch"
                  type="number"
                  min="1"
                  max={latestBatch}
                  placeholder={String(latestBatch - 1)}
                  value={newBatch}
                  onChange={(e) => {
                    const val = e.target.value;
                    setNewBatch(val);
                    const b = Number(val);
                    if (b >= 1 && b <= latestBatch) {
                      setNewSemester(String(Math.min(8, Math.max(1, latestBatch + 1 - b))));
                    }
                  }}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="sec">Section</Label>
                <Input
                  id="sec"
                  placeholder="A"
                  value={newSection}
                  onChange={(e) => setNewSection(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="sem">Starting Semester</Label>
                <Input
                  id="sem"
                  type="number"
                  min="1"
                  max="8"
                  value={newSemester}
                  onChange={(e) => setNewSemester(e.target.value)}
                  required
                />
              </div>
              <Button type="submit" className="gap-1.5">
                <Plus className="h-4 w-4" />
                Add Section
              </Button>
            </form>

            <div className="flex flex-wrap gap-2 pt-2 border-t border-border/60">
              {sections.map((s) => (
                <Badge
                  key={s.id}
                  variant={s.is_graduated ? 'outline' : 'secondary'}
                  className="py-1.5 px-3 text-xs font-medium"
                >
                  Batch {s.batch_number} — Sec {s.section_name} •{' '}
                  {s.is_graduated ? 'Graduated' : `Semester ${s.current_semester}`}
                </Badge>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* User & Role Management */}
        <Card className="border-border bg-card shadow-2xs">
          <CardHeader>
            <div className="flex items-center gap-2">
              <Users className="h-4 w-4 text-primary" />
              <CardTitle>All Registered Accounts ({users.length})</CardTitle>
            </div>
            <CardDescription>
              Approve registrations, assign CRs/Moderators, or reassign student batches and sections.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Student ID</TableHead>
                    <TableHead>Name &amp; Email</TableHead>
                    <TableHead>Batch</TableHead>
                    <TableHead>Section</TableHead>
                    <TableHead>Role</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Mod Resource Access</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {users.map((u) => {
                    const joinedSec = Array.isArray(u.sections) ? u.sections[0] : u.sections;
                    const matchedSec =
                      joinedSec || sections.find((s) => s.id === u.section_id) || null;
                    const currentBatchStr = matchedSec ? String(matchedSec.batch_number) : '';
                    const currentSectionStr = matchedSec
                      ? matchedSec.section_name.trim().toUpperCase()
                      : '';

                    return (
                      <TableRow key={u.id}>
                        <TableCell className="font-mono font-medium">{u.student_id}</TableCell>
                        <TableCell>
                          <div className="font-medium text-foreground">{u.full_name}</div>
                          <div className="text-xs font-mono text-muted-foreground">{u.email}</div>
                        </TableCell>
                        <TableCell>
                          <Select
                            value={currentBatchStr}
                            onValueChange={(val) => {
                              if (!val) return;
                              handleUserBatchOrSectionChange(
                                u.id,
                                Number(val),
                                currentSectionStr || 'A'
                              );
                            }}
                          >
                            <SelectTrigger className="w-28">
                              <SelectValue placeholder="Batch">
                                {currentBatchStr ? `Batch ${currentBatchStr}` : 'Batch'}
                              </SelectValue>
                            </SelectTrigger>
                            <SelectContent>
                              {availableBatches.map((b) => (
                                <SelectItem key={b} value={String(b)}>
                                  Batch {b}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </TableCell>
                        <TableCell>
                          <Select
                            value={currentSectionStr}
                            onValueChange={(val) => {
                              if (!val) return;
                              handleUserBatchOrSectionChange(
                                u.id,
                                matchedSec ? matchedSec.batch_number : latestBatch,
                                val
                              );
                            }}
                          >
                            <SelectTrigger className="w-28">
                              <SelectValue placeholder="Section">
                                {currentSectionStr ? `Sec ${currentSectionStr}` : 'Section'}
                              </SelectValue>
                            </SelectTrigger>
                            <SelectContent>
                              {VALID_SECTIONS.map((secName) => (
                                <SelectItem key={secName} value={secName}>
                                  Section {secName}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </TableCell>
                        <TableCell>
                          <Select
                            value={u.role}
                            onValueChange={(val) =>
                              handleUserUpdate(u.id, { role: val as UserProfile['role'] })
                            }
                          >
                            <SelectTrigger className="w-32">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="student">Student</SelectItem>
                              <SelectItem value="cr">CR</SelectItem>
                              <SelectItem value="moderator">Moderator</SelectItem>
                              <SelectItem value="admin">Admin</SelectItem>
                            </SelectContent>
                          </Select>
                        </TableCell>
                        <TableCell>
                          <Select
                            value={u.status}
                            onValueChange={(val) =>
                              handleUserUpdate(u.id, { status: val as UserProfile['status'] })
                            }
                          >
                            <SelectTrigger className="w-32">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="pending">Pending</SelectItem>
                              <SelectItem value="approved">Approved</SelectItem>
                              <SelectItem value="rejected">Rejected</SelectItem>
                              <SelectItem value="suspended">Suspended</SelectItem>
                            </SelectContent>
                          </Select>
                        </TableCell>
                        <TableCell>
                          {u.role === 'moderator' ? (
                            <Button
                              size="sm"
                              variant={u.can_moderate_resources ? 'default' : 'outline'}
                              onClick={() =>
                                handleUserUpdate(u.id, {
                                  can_moderate_resources: !u.can_moderate_resources,
                                })
                              }
                            >
                              {u.can_moderate_resources ? 'Authorized' : 'Restricted'}
                            </Button>
                          ) : (
                            <span className="text-xs text-muted-foreground">—</span>
                          )}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}