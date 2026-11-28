'use client';

import { useEffect, useState, useCallback, useMemo } from 'react';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';
import { PageShell, GroupedList } from '@/components/page-shell';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { ExternalLink, Search, UserCog } from 'lucide-react';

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
  const supabase = useMemo(() => createClient(), []);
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
          `Batch ${sec.batch_number} · Sec ${sec.section_name} · Sem ${sec.current_semester}`
        );
      }
    }

    if (!me?.section_id) {
      setMembers([]);
      setLoading(false);
      return;
    }

    const { data } = await supabase
      .from('profiles')
      .select(
        'id, full_name, student_id, email, avatar_url, role, bio, skills, github_url, linkedin_url, sections(batch_number, section_name)'
      )
      .eq('status', 'approved')
      .eq('section_id', me.section_id)
      .order('student_id', { ascending: true });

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
    <PageShell
      title="Section directory"
      subtitle={sectionTitle || 'Verified section members'}
      backHref="/dashboard"
      actions={
        <Link
          href="/profile"
          className="inline-flex h-8 items-center justify-center gap-1.5 rounded-[6px] bg-[var(--primary)] px-3 text-xs font-medium text-[var(--on-primary)] transition-colors hover:bg-[var(--primary-hover)]"
        >
          <UserCog className="h-3.5 w-3.5" strokeWidth={1.5} />
          <span className="hidden sm:inline">Edit profile</span>
        </Link>
      }
    >
      <div className="relative">
        <Search
          className="w-4 h-4 text-muted-foreground absolute left-3 top-2.5"
          strokeWidth={1.5}
        />
        <Input
          className="pl-9"
          placeholder="Search classmates by name, Student ID, or skill..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
        />
      </div>

      {loading ? (
        <p className="font-mono text-xs text-muted-foreground">Loading directory...</p>
      ) : filtered.length === 0 ? (
        <GroupedList>
          <div className="px-4 py-8 text-center text-sm text-muted-foreground">
            No classmates match your search.
          </div>
        </GroupedList>
      ) : (
        <GroupedList>
          {filtered.map((m) => {
            const sec = Array.isArray(m.sections) ? m.sections[0] : m.sections;
            const isVerifiedStaff = m.role === 'cr' || m.role === 'admin';
            const initials = (m.full_name || m.email || 'U')
              .trim()
              .split(/\s+/)
              .slice(0, 2)
              .map((part) => part[0]?.toUpperCase() || '')
              .join('');

            return (
              <div
                key={m.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 px-4 py-4 transition-colors hover:bg-[var(--marker)]"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <Link href={`/directory/${m.id}`} className="shrink-0">
                    {m.avatar_url ? (
                      <img
                        src={m.avatar_url}
                        alt={m.full_name}
                        className="h-10 w-10 rounded-[6px] object-cover border border-border"
                      />
                    ) : (
                      <div className="flex h-10 w-10 items-center justify-center rounded-[6px] border border-border bg-background font-mono text-xs font-medium text-foreground">
                        {initials}
                      </div>
                    )}
                  </Link>

                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        href={`/directory/${m.id}`}
                        className="text-sm font-medium text-foreground hover:underline underline-offset-4"
                      >
                        {m.full_name}
                      </Link>
                      {isVerifiedStaff && (
                        <Badge variant="verified">{m.role.toUpperCase()}</Badge>
                      )}
                      {m.role !== 'student' && !isVerifiedStaff && (
                        <Badge variant="outline">{m.role.toUpperCase()}</Badge>
                      )}
                    </div>

                    <p className="font-mono text-xs text-muted-foreground">
                      {m.student_id}
                      {sec ? ` · Batch ${sec.batch_number} · Sec ${sec.section_name}` : ''}
                      {m.skills ? ` · ${m.skills}` : ''}
                    </p>

                    {m.bio && (
                      <p className="max-w-[68ch] text-xs text-muted-foreground line-clamp-1">
                        {m.bio}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-3 shrink-0 font-mono text-xs">
                  {m.github_url && (
                    <a
                      href={m.github_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-muted-foreground hover:text-foreground hover:underline underline-offset-4"
                    >
                      <span>GitHub</span>
                      <ExternalLink className="w-3 h-3" strokeWidth={1.5} />
                    </a>
                  )}
                  {m.linkedin_url && (
                    <a
                      href={m.linkedin_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-muted-foreground hover:text-foreground hover:underline underline-offset-4"
                    >
                      <span>LinkedIn</span>
                      <ExternalLink className="w-3 h-3" strokeWidth={1.5} />
                    </a>
                  )}
                  <Link
                    href={`/directory/${m.id}`}
                    className="font-sans text-xs font-medium text-foreground hover:underline underline-offset-4"
                  >
                    Profile
                  </Link>
                </div>
              </div>
            );
          })}
        </GroupedList>
      )}
    </PageShell>
  );
}