'use client';

import { useEffect, useState, useCallback } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';
import { ThemeToggle } from '@/components/theme-toggle';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import {
  ArrowLeft,
  ExternalLink,
  GraduationCap,
  Mail,
  MessageSquare,
  User,
  UserCog,
} from 'lucide-react';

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
      <div className="min-h-screen bg-background text-foreground p-6 text-sm text-muted-foreground">
        Loading student profile...
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="min-h-screen bg-background text-foreground p-6">
        <Card className="max-w-xl mx-auto border-border bg-card">
          <CardHeader>
            <CardTitle>Profile Not Found</CardTitle>
            <CardDescription>
              This student profile is unavailable or has not been verified yet.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Link href="/directory" className="text-sm font-medium text-primary underline">
              Back to Section Directory
            </Link>
          </CardContent>
        </Card>
      </div>
    );
  }

  const sec = Array.isArray(profile.sections) ? profile.sections[0] : profile.sections;
  const skillList = profile.skills
    ? profile.skills
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
    : [];

  const initials = (profile.full_name || profile.email || 'U')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('');

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="sticky top-0 z-20 border-b border-border bg-card/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-3 px-4 sm:px-6 py-3.5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-2xs">
              <User className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-base sm:text-lg font-bold tracking-tight leading-none">
                Student Profile
              </h1>
              <p className="text-xs text-muted-foreground mt-1">PUC CSE Community Member</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {isOwnProfile && (
              <Link
                href="/profile"
                className="inline-flex h-9 items-center justify-center gap-1.5 rounded-md bg-primary px-3.5 text-sm font-medium text-primary-foreground shadow-2xs transition hover:bg-primary/90"
              >
                <UserCog className="h-4 w-4" />
                <span>Edit My Profile</span>
              </Link>
            )}
            <ThemeToggle />
            <Link
              href="/directory"
              className="inline-flex h-9 items-center justify-center gap-1.5 rounded-md border border-border bg-card px-3.5 text-sm font-medium text-foreground shadow-2xs transition hover:bg-accent"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Directory</span>
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 sm:px-6 py-7 space-y-6">
        {/* Main Profile Header Card */}
        <Card className="border-border bg-card shadow-2xs">
          <CardContent className="pt-6">
            <div className="flex flex-col sm:flex-row sm:items-center gap-5">
              {profile.avatar_url ? (
                <img
                  src={profile.avatar_url}
                  alt={profile.full_name}
                  className="h-24 w-24 rounded-full object-cover border border-border shrink-0"
                />
              ) : (
                <div className="flex h-24 w-24 items-center justify-center rounded-full bg-primary/15 text-primary font-bold text-2xl border border-border shrink-0">
                  {initials}
                </div>
              )}

              <div className="space-y-2 flex-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-xl sm:text-2xl font-bold text-foreground">
                    {profile.full_name}
                  </h2>
                  {profile.role !== 'student' && (
                    <Badge variant="secondary" className="uppercase">
                      {profile.role}
                    </Badge>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs sm:text-sm text-muted-foreground">
                  <span className="font-mono text-foreground/90">ID: {profile.student_id}</span>
                  {sec && (
                    <span className="inline-flex items-center gap-1">
                      <GraduationCap className="h-4 w-4 text-primary" />
                      Batch {sec.batch_number} — Section {sec.section_name} (Semester{' '}
                      {sec.current_semester})
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-1.5 text-xs font-mono text-muted-foreground break-all">
                  <Mail className="h-3.5 w-3.5 shrink-0" />
                  <span>{profile.email}</span>
                </div>
              </div>
            </div>

            {profile.bio && (
              <div className="mt-6 pt-5 border-t border-border/70">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1.5">
                  About
                </h3>
                <p className="text-sm text-foreground/90 leading-relaxed whitespace-pre-line">
                  {profile.bio}
                </p>
              </div>
            )}

            {skillList.length > 0 && (
              <div className="mt-5 pt-5 border-t border-border/70">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">
                  Skills &amp; Interests
                </h3>
                <div className="flex flex-wrap gap-1.5">
                  {skillList.map((skill, idx) => (
                    <Badge key={idx} variant="secondary" className="font-normal">
                      {skill}
                    </Badge>
                  ))}
                </div>
              </div>
            )}

            {(profile.github_url || profile.linkedin_url) && (
              <div className="mt-5 pt-5 border-t border-border/70 flex flex-wrap items-center gap-4 text-sm">
                {profile.github_url && (
                  <a
                    href={profile.github_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 font-medium text-primary hover:underline"
                  >
                    GitHub Profile <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
                {profile.linkedin_url && (
                  <a
                    href={profile.linkedin_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 font-medium text-primary hover:underline"
                  >
                    LinkedIn Profile <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Recent Forum Discussions by this Student */}
        <Card className="border-border bg-card shadow-2xs">
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <MessageSquare className="h-4 w-4 text-primary" />
              <span>Recent Forum Discussions</span>
            </CardTitle>
            <CardDescription>
              Latest community threads started by {profile.full_name}.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {recentPosts.length === 0 ? (
              <p className="text-sm text-muted-foreground">No forum posts yet.</p>
            ) : (
              <div className="divide-y divide-border/70">
                {recentPosts.map((post) => {
                  const cat = Array.isArray(post.forum_categories)
                    ? post.forum_categories[0]
                    : post.forum_categories;
                  return (
                    <div
                      key={post.id}
                      className="py-3 first:pt-0 last:pb-0 flex flex-wrap items-center justify-between gap-2"
                    >
                      <div className="space-y-1">
                        <Link
                          href={`/forum/${post.id}`}
                          className="text-sm font-medium text-foreground hover:text-primary hover:underline"
                        >
                          {post.title}
                        </Link>
                        {cat && (
                          <div>
                            <Badge variant="outline" className="text-[11px]">
                              {cat.name}
                            </Badge>
                          </div>
                        )}
                      </div>
                      <span className="text-xs text-muted-foreground">
                        {new Date(post.created_at).toLocaleDateString()}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </main>
    </div>
  );
}