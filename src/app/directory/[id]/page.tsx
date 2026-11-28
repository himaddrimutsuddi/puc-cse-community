'use client';

import { useEffect, useState, useCallback } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';
import { PageShell, GroupedList } from '@/components/page-shell';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { ExternalLink, UserCog } from 'lucide-react';

interface MemberProfile {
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
  created_at: string;
  sections:
    | { batch_number: number; section_name: string; current_semester: number }
    | { batch_number: number; section_name: string; current_semester: number }[]
    | null;
}

interface RecentPost {
  id: string;
  title: string;
  created_at: string;
  forum_categories: { name: string } | { name: string }[] | null;
}

export default function MemberProfilePage() {
  const params = useParams<{ id: string }>();
  const targetId = params.id;
  const supabase = createClient();

  const [profile, setProfile] = useState<MemberProfile | null>(null);
  const [recentPosts, setRecentPosts] = useState<RecentPost[]>([]);
  const [isOwnProfile, setIsOwnProfile] = useState(false);
  const [loading, setLoading] = useState(true);

  const loadMember = useCallback(async () => {
    setLoading(true);
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (user && user.id === targetId) {
      setIsOwnProfile(true);
    }

    const [profRes, postsRes] = await Promise.all([
      supabase
        .from('profiles')
        .select(
          'id, full_name, student_id, email, avatar_url, role, bio, skills, github_url, linkedin_url, created_at, sections(batch_number, section_name, current_semester)'
        )
        .eq('id', targetId)
        .eq('status', 'approved')
        .single(),
      supabase
        .from('forum_posts')
        .select('id, title, created_at, forum_categories(name)')
        .eq('author_id', targetId)
        .eq('is_deleted', false)
        .order('created_at', { ascending: false })
        .limit(5),
    ]);

    if (profRes.data) setProfile(profRes.data as MemberProfile);
    if (postsRes.data) setRecentPosts(postsRes.data as RecentPost[]);
    setLoading(false);
  }, [supabase, targetId]);

  useEffect(() => {
    loadMember();
  }, [loadMember]);

  if (loading) {
    return (
      <PageShell title="Student profile" backHref="/directory" backLabel="Directory">
        <p className="font-mono text-xs text-muted-foreground">Loading student profile...</p>
      </PageShell>
    );
  }

  if (!profile) {
    return (
      <PageShell title="Profile not found" backHref="/directory" backLabel="Directory">
        <Card>
          <CardHeader>
            <CardTitle>Profile not found</CardTitle>
            <CardDescription>
              This student profile is unavailable or has not been verified yet.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Link
              href="/directory"
              className="text-sm font-medium text-foreground underline underline-offset-4"
            >
              Back to section directory
            </Link>
          </CardContent>
        </Card>
      </PageShell>
    );
  }

  const sec = Array.isArray(profile.sections) ? profile.sections[0] : profile.sections;
  const skillList = profile.skills
    ? profile.skills
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
    : [];
  const isVerifiedRole = profile.role === 'cr' || profile.role === 'admin';

  const initials = (profile.full_name || profile.email || 'U')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('');

  return (
    <PageShell
      title={profile.full_name}
      subtitle="PUC CSE community member"
      backHref="/directory"
      backLabel="Directory"
      actions={
        isOwnProfile ? (
          <Link
            href="/profile"
            className="inline-flex h-8 items-center justify-center gap-1.5 rounded-[6px] bg-[var(--primary)] px-3 text-xs font-medium text-[var(--on-primary)] transition-colors hover:bg-[var(--primary-hover)]"
          >
            <UserCog className="h-3.5 w-3.5" strokeWidth={1.5} />
            <span>Edit my profile</span>
          </Link>
        ) : undefined
      }
    >
      <Card>
        <CardContent className="pt-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center gap-4">
            {profile.avatar_url ? (
              <img
                src={profile.avatar_url}
                alt={profile.full_name}
                className="h-16 w-16 rounded-[6px] object-cover border border-border shrink-0"
              />
            ) : (
              <div className="flex h-16 w-16 items-center justify-center rounded-[6px] border border-border bg-background font-mono text-lg font-medium text-foreground shrink-0">
                {initials}
              </div>
            )}

            <div className="space-y-1.5 flex-1 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-serif text-2xl font-medium text-foreground">
                  {profile.full_name}
                </h2>
                {isVerifiedRole && (
                  <Badge variant="verified">{profile.role.toUpperCase()}</Badge>
                )}
                {profile.role !== 'student' && !isVerifiedRole && (
                  <Badge variant="outline">{profile.role.toUpperCase()}</Badge>
                )}
              </div>

              <p className="font-mono text-xs text-muted-foreground">
                {profile.student_id}
                {sec
                  ? ` · Batch ${sec.batch_number} · Sec ${sec.section_name} · Sem ${sec.current_semester}`
                  : ''}
                {` · ${profile.email}`}
              </p>
            </div>
          </div>

          {profile.bio && (
            <div className="pt-4 border-t border-border">
              <p className="font-mono text-xs text-muted-foreground mb-1">Bio</p>
              <p className="max-w-[68ch] text-sm text-foreground leading-relaxed whitespace-pre-line">
                {profile.bio}
              </p>
            </div>
          )}

          {skillList.length > 0 && (
            <div className="pt-4 border-t border-border">
              <p className="font-mono text-xs text-muted-foreground mb-2">Skills</p>
              <div className="flex flex-wrap gap-1.5">
                {skillList.map((skill, idx) => (
                  <Badge key={idx} variant="secondary">
                    {skill}
                  </Badge>
                ))}
              </div>
            </div>
          )}

          {(profile.github_url || profile.linkedin_url) && (
            <div className="pt-4 border-t border-border flex flex-wrap items-center gap-4 font-mono text-xs">
              {profile.github_url && (
                <a
                  href={profile.github_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-foreground hover:underline underline-offset-4"
                >
                  <span>GitHub</span>
                  <ExternalLink className="w-3.5 h-3.5" strokeWidth={1.5} />
                </a>
              )}
              {profile.linkedin_url && (
                <a
                  href={profile.linkedin_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-foreground hover:underline underline-offset-4"
                >
                  <span>LinkedIn</span>
                  <ExternalLink className="w-3.5 h-3.5" strokeWidth={1.5} />
                </a>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      <section className="space-y-3">
        <h2 className="font-serif text-lg font-medium text-foreground">
          Recent forum discussions
        </h2>

        {recentPosts.length === 0 ? (
          <GroupedList>
            <div className="px-4 py-6 text-sm text-muted-foreground">No forum posts yet.</div>
          </GroupedList>
        ) : (
          <GroupedList>
            {recentPosts.map((post) => {
              const cat = Array.isArray(post.forum_categories)
                ? post.forum_categories[0]
                : post.forum_categories;
              return (
                <div
                  key={post.id}
                  className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5 transition-colors hover:bg-[var(--marker)]"
                >
                  <div className="flex flex-wrap items-center gap-2 min-w-0">
                    <Link
                      href={`/forum/${post.id}`}
                      className="text-sm font-medium text-foreground hover:underline underline-offset-4"
                    >
                      {post.title}
                    </Link>
                    {cat && <Badge variant="secondary">{cat.name}</Badge>}
                  </div>
                  <span className="font-mono text-xs text-muted-foreground">
                    {new Date(post.created_at).toLocaleDateString()}
                  </span>
                </div>
              );
            })}
          </GroupedList>
        )}
      </section>
    </PageShell>
  );
}