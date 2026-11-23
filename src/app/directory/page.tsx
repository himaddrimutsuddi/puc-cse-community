'use client';

import { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';
import { ThemeToggle } from '@/components/theme-toggle';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { ArrowLeft, ExternalLink, Search, UserCog, Users } from 'lucide-react';

interface Classmate {
  id: string;
  full_name: string;
  student_id: string;
  email: string;
  role: string;
  bio: string | null;
  skills: string | null;
  github_url: string | null;
  linkedin_url: string | null;
  sections:
    | { batch_number: number; section_name: string }
    | { batch_number: number; section_name: string }[]
    | null;
}

export default function SectionDirectoryPage() {
  const supabase = createClient();
  const [members, setMembers] = useState<Classmate[]>([]);
  const [sectionTitle, setSectionTitle] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);

  const loadDirectory = useCallback(async () => {
    setLoading(true);
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;

    const { data: me } = await supabase
      .from('profiles')
      .select('role, section_id, sections(batch_number, section_name, current_semester)')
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

    let query = supabase
      .from('profiles')
      .select(
        'id, full_name, student_id, email, role, bio, skills, github_url, linkedin_url, sections(batch_number, section_name)'
      )
      .eq('status', 'approved')
      .order('student_id', { ascending: true });

    if (me?.role !== 'admin' && me?.section_id) {
      query = query.eq('section_id', me.section_id);
    }

    const { data } = await query;
    if (data) setMembers(data as Classmate[]);
    setLoading(false);
  }, [supabase]);

  useEffect(() => {
    loadDirectory();
  }, [loadDirectory]);

  const filtered = members.filter((m) => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      m.full_name.toLowerCase().includes(q) ||
      m.student_id.toLowerCase().includes(q) ||
      (m.skills && m.skills.toLowerCase().includes(q))
    );
  });

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="sticky top-0 z-20 border-b border-border bg-card/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 sm:px-6 py-3.5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-2xs">
              <Users className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-base sm:text-lg font-bold tracking-tight leading-none">
                Section Classmate Directory
              </h1>
              <p className="text-xs text-muted-foreground mt-1">
                {sectionTitle || 'Verified Section Members'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Link
              href="/profile"
              className="inline-flex h-9 items-center justify-center gap-1.5 rounded-md bg-primary px-3.5 text-sm font-medium text-primary-foreground shadow-2xs transition hover:bg-primary/90"
            >
              <UserCog className="h-4 w-4" />
              <span className="hidden sm:inline">Edit Profile</span>
            </Link>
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
        <div className="relative">
          <Search className="w-4 h-4 text-muted-foreground absolute left-3 top-3" />
          <Input
            className="pl-9 bg-card border-border"
            placeholder="Search classmates by name, Student ID, or skill..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>

        {loading ? (
          <p className="text-sm text-muted-foreground">Loading directory...</p>
        ) : filtered.length === 0 ? (
          <Card className="border-border bg-card">
            <CardContent className="py-10 text-center text-sm text-muted-foreground">
              No classmates match your search.
            </CardContent>
          </Card>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {filtered.map((m) => {
              const sec = Array.isArray(m.sections) ? m.sections[0] : m.sections;
              const skillList = m.skills
                ? m.skills
                    .split(',')
                    .map((s) => s.trim())
                    .filter(Boolean)
                : [];

              return (
                <Card key={m.id} className="border-border bg-card shadow-2xs flex flex-col justify-between">
                  <div>
                    <CardHeader className="pb-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-mono text-muted-foreground">
                          {m.student_id}
                        </span>
                        <div className="flex items-center gap-1">
                          {sec && (
                            <Badge variant="outline" className="text-[11px]">
                              B{sec.batch_number}-{sec.section_name}
                            </Badge>
                          )}
                          {m.role !== 'student' && (
                            <Badge variant="secondary" className="text-[11px]">
                              {m.role.toUpperCase()}
                            </Badge>
                          )}
                        </div>
                      </div>
                      <CardTitle className="text-base pt-1 text-foreground">{m.full_name}</CardTitle>
                      <CardDescription className="text-xs font-mono truncate">
                        {m.email}
                      </CardDescription>
                    </CardHeader>

                    <CardContent className="space-y-3">
                      {m.bio && (
                        <p className="text-xs text-muted-foreground leading-relaxed">{m.bio}</p>
                      )}

                      {skillList.length > 0 && (
                        <div className="flex flex-wrap gap-1">
                          {skillList.map((skill, idx) => (
                            <Badge
                              key={idx}
                              variant="secondary"
                              className="text-[11px] font-normal"
                            >
                              {skill}
                            </Badge>
                          ))}
                        </div>
                      )}
                    </CardContent>
                  </div>

                  {(m.github_url || m.linkedin_url) && (
                    <div className="px-6 py-3 border-t border-border/70 flex items-center gap-4 text-xs">
                      {m.github_url && (
                        <a
                          href={m.github_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 font-medium text-primary hover:underline"
                        >
                          GitHub <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                      {m.linkedin_url && (
                        <a
                          href={m.linkedin_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 font-medium text-primary hover:underline"
                        >
                          LinkedIn <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                    </div>
                  )}
                </Card>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}