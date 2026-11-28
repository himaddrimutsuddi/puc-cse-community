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
  avatar_url: string | null;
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
        'id, full_name, student_id, email, avatar_url, role, bio, skills, github_url, linkedin_url, sections(batch_number, section_name)'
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
              const initials = (m.full_name || m.email || 'U')
                .trim()
                .split(/\s+/)
                .slice(0, 2)
                .map((part) => part[0]?.toUpperCase() || '')
                .join('');

              return (
                <Card
                  key={m.id}
                  className="border-border bg-card shadow-2xs flex flex-col justify-between transition hover:border-primary/40"
                >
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

                      <div className="flex items-center gap-3 pt-2">
                        <Link href={`/directory/${m.id}`} className="shrink-0">
                          {m.avatar_url ? (
                            <img
                              src={m.avatar_url}
                              alt={m.full_name}
                              className="h-11 w-11 rounded-full object-cover border border-border"
                            />
                          ) : (
                            <div className="flex h-11 w-11 items-center justify-center rounded-full bg-primary/15 text-primary font-semibold text-sm border border-border">
                              {initials}
                            </div>
                          )}
                        </Link>
                        <div className="min-w-0">
                          <CardTitle className="text-base text-foreground truncate">
                            <Link
                              href={`/directory/${m.id}`}
                              className="hover:text-primary hover:underline"
                            >
                              {m.full_name}
                            </Link>
                          </CardTitle>
                          <CardDescription className="text-xs font-mono truncate">
                            {m.email}
                          </CardDescription>
                        </div>
                      </div>
                    </CardHeader>

                    <CardContent className="space-y-3">
                      {m.bio && (
                        <p className="text-xs text-muted-foreground leading-relaxed line-clamp-2">
                          {m.bio}
                        </p>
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

                  <div className="px-6 py-3 border-t border-border/70 flex items-center justify-between gap-2 text-xs">
                    <Link
                      href={`/directory/${m.id}`}
                      className="font-medium text-primary hover:underline"
                    >
                      View Profile
                    </Link>

                    <div className="flex items-center gap-3">
                      {m.github_url && (
                        <a
                          href={m.github_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-muted-foreground hover:text-foreground hover:underline"
                        >
                          GitHub <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                      {m.linkedin_url && (
                        <a
                          href={m.linkedin_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-muted-foreground hover:text-foreground hover:underline"
                        >
                          LinkedIn <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}