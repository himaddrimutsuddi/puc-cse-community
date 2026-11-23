'use client';

import { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';
import { ThemeToggle } from '@/components/theme-toggle';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { ArrowLeft, ShieldAlert } from 'lucide-react';

interface ReportItem {
  id: string;
  target_type: 'post' | 'comment';
  post_id: string | null;
  comment_id: string | null;
  reason: string;
  status: 'open' | 'dismissed' | 'action_taken';
  created_at: string;
  forum_posts:
    | { title: string; body: string; is_deleted: boolean }
    | { title: string; body: string; is_deleted: boolean }[]
    | null;
  forum_comments:
    | { body: string; is_deleted: boolean }
    | { body: string; is_deleted: boolean }[]
    | null;
}

export default function ModerationQueuePage() {
  const supabase = createClient();
  const [reports, setReports] = useState<ReportItem[]>([]);
  const [message, setMessage] = useState<{ type: 'error' | 'success'; text: string } | null>(null);
  const [loading, setLoading] = useState(true);

  const loadReports = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from('forum_reports')
      .select(`
        id,
        target_type,
        post_id,
        comment_id,
        reason,
        status,
        created_at,
        forum_posts(title, body, is_deleted),
        forum_comments(body, is_deleted)
      `)
      .order('created_at', { ascending: false });

    if (error) {
      setMessage({ type: 'error', text: error.message });
    } else if (data) {
      setReports(data as ReportItem[]);
    }
    setLoading(false);
  }, [supabase]);

  useEffect(() => {
    loadReports();
  }, [loadReports]);

  const handleDismiss = async (reportId: string) => {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    const { error } = await supabase
      .from('forum_reports')
      .update({
        status: 'dismissed',
        reviewed_by: user?.id ?? null,
        reviewed_at: new Date().toISOString(),
      })
      .eq('id', reportId);

    if (error) {
      setMessage({ type: 'error', text: error.message });
      return;
    }
    setMessage({ type: 'success', text: 'Report dismissed.' });
    loadReports();
  };

  const handleRemoveContentAndResolve = async (report: ReportItem) => {
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (report.target_type === 'post' && report.post_id) {
      const { error: postErr } = await supabase
        .from('forum_posts')
        .update({ is_deleted: true })
        .eq('id', report.post_id);
      if (postErr) {
        setMessage({ type: 'error', text: postErr.message });
        return;
      }
    }

    if (report.target_type === 'comment' && report.comment_id) {
      const { error: comErr } = await supabase
        .from('forum_comments')
        .update({ is_deleted: true })
        .eq('id', report.comment_id);
      if (comErr) {
        setMessage({ type: 'error', text: comErr.message });
        return;
      }
    }

    const { error: repErr } = await supabase
      .from('forum_reports')
      .update({
        status: 'action_taken',
        reviewed_by: user?.id ?? null,
        reviewed_at: new Date().toISOString(),
      })
      .eq('id', report.id);

    if (repErr) {
      setMessage({ type: 'error', text: repErr.message });
      return;
    }

    setMessage({ type: 'success', text: 'Flagged content removed and report marked resolved.' });
    loadReports();
  };

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="sticky top-0 z-20 border-b border-border bg-card/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 sm:px-6 py-3.5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-2xs">
              <ShieldAlert className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-base sm:text-lg font-bold tracking-tight leading-none">
                Forum Moderation Queue
              </h1>
              <p className="text-xs text-muted-foreground mt-1">
                Review reported posts and comments across the community forum
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <ThemeToggle />
            <Link
              href="/forum"
              className="inline-flex h-9 items-center justify-center gap-1.5 rounded-md border border-border bg-card px-3.5 text-sm font-medium text-foreground shadow-2xs transition hover:bg-accent"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Forum</span>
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

        {loading ? (
          <p className="text-sm text-muted-foreground">Loading reports...</p>
        ) : reports.length === 0 ? (
          <Card className="border-border bg-card">
            <CardContent className="py-10 text-center text-sm text-muted-foreground">
              No content reports yet.
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-4">
            {reports.map((rep) => {
              const repPost = Array.isArray(rep.forum_posts) ? rep.forum_posts[0] : rep.forum_posts;
              const repComment = Array.isArray(rep.forum_comments)
                ? rep.forum_comments[0]
                : rep.forum_comments;

              return (
                <Card key={rep.id} className="border-border bg-card shadow-2xs">
                  <CardHeader className="pb-2">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Badge variant="outline">{rep.target_type.toUpperCase()}</Badge>
                        <Badge
                          variant={
                            rep.status === 'open'
                              ? 'destructive'
                              : rep.status === 'action_taken'
                              ? 'default'
                              : 'secondary'
                          }
                        >
                          {rep.status.replace('_', ' ').toUpperCase()}
                        </Badge>
                      </div>
                      <span className="text-xs text-muted-foreground">
                        {new Date(rep.created_at).toLocaleString()}
                      </span>
                    </div>
                    <CardTitle className="text-base pt-1 text-foreground">
                      Reason: {rep.reason}
                    </CardTitle>
                    <CardDescription>
                      {rep.target_type === 'post' && repPost
                        ? `Post: "${repPost.title}" ${repPost.is_deleted ? '(Already removed)' : ''}`
                        : repComment
                        ? `Comment: "${repComment.body}" ${repComment.is_deleted ? '(Already removed)' : ''}`
                        : 'Target content unavailable'}
                    </CardDescription>
                  </CardHeader>
                  {rep.status === 'open' && (
                    <CardContent className="flex flex-wrap gap-2 pt-2">
                      <Button
                        size="sm"
                        variant="destructive"
                        onClick={() => handleRemoveContentAndResolve(rep)}
                      >
                        Remove Content &amp; Resolve
                      </Button>
                      <Button size="sm" variant="outline" onClick={() => handleDismiss(rep.id)}>
                        Dismiss Report
                      </Button>
                    </CardContent>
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