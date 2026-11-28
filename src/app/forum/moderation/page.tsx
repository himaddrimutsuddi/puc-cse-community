'use client';

import { useEffect, useState, useCallback } from 'react';
import { createClient } from '@/lib/supabase/client';
import { PageShell, GroupedList } from '@/components/page-shell';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';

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

    setMessage({ type: 'success', text: 'Flagged content removed and report resolved.' });
    loadReports();
  };

  const openCount = reports.filter((r) => r.status === 'open').length;

  return (
    <PageShell
      title="Forum moderation"
      subtitle="Review reported posts and comments"
      backHref="/forum"
      backLabel="Forum"
      actions={
        openCount > 0 ? (
          <Badge variant="verified" className="tabular-nums">
            {openCount} open
          </Badge>
        ) : undefined
      }
    >
      {message && (
        <Alert variant={message.type === 'error' ? 'destructive' : 'default'}>
          <AlertDescription>{message.text}</AlertDescription>
        </Alert>
      )}

      {loading ? (
        <p className="font-mono text-xs text-muted-foreground">Loading reports...</p>
      ) : reports.length === 0 ? (
        <GroupedList>
          <div className="px-4 py-8 text-center text-sm text-muted-foreground">
            No content reports yet.
          </div>
        </GroupedList>
      ) : (
        <GroupedList>
          {reports.map((rep) => {
            const repPost = Array.isArray(rep.forum_posts) ? rep.forum_posts[0] : rep.forum_posts;
            const repComment = Array.isArray(rep.forum_comments)
              ? rep.forum_comments[0]
              : rep.forum_comments;

            return (
              <div key={rep.id} className="px-4 py-4 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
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
                  <span className="font-mono text-xs text-muted-foreground">
                    {new Date(rep.created_at).toLocaleString()}
                  </span>
                </div>

                <p className="text-sm font-medium text-foreground">{rep.reason}</p>

                <p className="max-w-[68ch] text-xs text-muted-foreground">
                  {rep.target_type === 'post' && repPost
                    ? `Post: "${repPost.title}"${repPost.is_deleted ? ' · removed' : ''}`
                    : repComment
                    ? `Comment: "${repComment.body}"${repComment.is_deleted ? ' · removed' : ''}`
                    : 'Target content unavailable'}
                </p>

                {rep.status === 'open' && (
                  <div className="flex flex-wrap gap-2 pt-1">
                    <Button
                      size="sm"
                      variant="destructive"
                      onClick={() => handleRemoveContentAndResolve(rep)}
                    >
                      Remove content &amp; resolve
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => handleDismiss(rep.id)}>
                      Dismiss
                    </Button>
                  </div>
                )}
              </div>
            );
          })}
        </GroupedList>
      )}
    </PageShell>
  );
}