'use client';

import { useEffect, useState, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';
import { ThemeToggle } from '@/components/theme-toggle';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { ArrowLeft, Flag, MessageSquare, Reply, Trash2 } from 'lucide-react';

interface CommentItem {
  id: string;
  post_id: string;
  parent_id: string | null;
  author_id: string;
  body: string;
  created_at: string;
  profiles:
    | { full_name: string; student_id: string }
    | { full_name: string; student_id: string }[]
    | null;
}

interface PostDetail {
  id: string;
  author_id: string;
  title: string;
  body: string;
  created_at: string;
  forum_categories: { name: string } | { name: string }[] | null;
  profiles:
    | { full_name: string; student_id: string }
    | { full_name: string; student_id: string }[]
    | null;
}

export default function PostThreadPage() {
  const params = useParams<{ id: string }>();
  const postId = params.id;
  const router = useRouter();
  const supabase = createClient();

  const [post, setPost] = useState<PostDetail | null>(null);
  const [comments, setComments] = useState<CommentItem[]>([]);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [currentRole, setCurrentRole] = useState<string>('student');

  const [newComment, setNewComment] = useState('');
  const [replyingToId, setReplyingToId] = useState<string | null>(null);
  const [replyBody, setReplyBody] = useState('');

  const [reportingCommentId, setReportingCommentId] = useState<string | null>(null);
  const [reportReason, setReportReason] = useState('');

  const [message, setMessage] = useState<{ type: 'error' | 'success'; text: string } | null>(null);
  const [loading, setLoading] = useState(true);

  const loadThread = useCallback(async () => {
    setLoading(true);
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (user) {
      setCurrentUserId(user.id);
      const { data: prof } = await supabase
        .from('profiles')
        .select('role')
        .eq('id', user.id)
        .single();
      if (prof?.role) setCurrentRole(prof.role);
    }

    const [postRes, commentsRes] = await Promise.all([
      supabase
        .from('forum_posts')
        .select(
          'id, author_id, title, body, created_at, forum_categories(name), profiles:author_id(full_name, student_id)'
        )
        .eq('id', postId)
        .eq('is_deleted', false)
        .single(),
      supabase
        .from('forum_comments')
        .select(
          'id, post_id, parent_id, author_id, body, created_at, profiles:author_id(full_name, student_id)'
        )
        .eq('post_id', postId)
        .eq('is_deleted', false)
        .order('created_at', { ascending: true }),
    ]);

    if (postRes.data) setPost(postRes.data as PostDetail);
    if (commentsRes.data) setComments(commentsRes.data as CommentItem[]);
    setLoading(false);
  }, [supabase, postId]);

  useEffect(() => {
    loadThread();
  }, [loadThread]);

  const handleAddComment = async (e: React.FormEvent, parentId: string | null = null) => {
    e.preventDefault();
    setMessage(null);
    if (!currentUserId) return;

    const text = (parentId ? replyBody : newComment).trim();
    if (!text) return;

    const { error } = await supabase.from('forum_comments').insert({
      post_id: postId,
      parent_id: parentId,
      author_id: currentUserId,
      body: text,
    });

    if (error) {
      setMessage({ type: 'error', text: error.message });
      return;
    }

    if (parentId) {
      setReplyBody('');
      setReplyingToId(null);
    } else {
      setNewComment('');
    }
    loadThread();
  };

  const handleReportComment = async (e: React.FormEvent, commentId: string) => {
    e.preventDefault();
    setMessage(null);
    if (!currentUserId || !reportReason.trim()) return;

    const { error } = await supabase.from('forum_reports').insert({
      reporter_id: currentUserId,
      target_type: 'comment',
      post_id: postId,
      comment_id: commentId,
      reason: reportReason.trim(),
    });

    if (error) {
      setMessage({ type: 'error', text: error.message });
      return;
    }

    setReportingCommentId(null);
    setReportReason('');
    setMessage({ type: 'success', text: 'Comment reported to moderators.' });
  };

  const handleSoftDeletePost = async () => {
    if (!post) return;
    const { error } = await supabase
      .from('forum_posts')
      .update({ is_deleted: true })
      .eq('id', post.id);

    if (error) {
      setMessage({ type: 'error', text: error.message });
      return;
    }
    router.push('/forum');
  };

  const handleSoftDeleteComment = async (commentId: string) => {
    const { error } = await supabase
      .from('forum_comments')
      .update({ is_deleted: true })
      .eq('id', commentId);

    if (error) {
      setMessage({ type: 'error', text: error.message });
      return;
    }
    loadThread();
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-background text-foreground p-6 text-sm text-muted-foreground">
        Loading thread...
      </div>
    );
  }

  if (!post) {
    return (
      <div className="min-h-screen bg-background text-foreground p-6">
        <Card className="max-w-2xl mx-auto border-border bg-card">
          <CardHeader>
            <CardTitle>Post Not Found</CardTitle>
            <CardDescription>
              This discussion may have been removed or does not exist.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Link href="/forum" className="underline text-sm font-medium text-primary">
              Back to Forum
            </Link>
          </CardContent>
        </Card>
      </div>
    );
  }

  const cat = Array.isArray(post.forum_categories)
    ? post.forum_categories[0]
    : post.forum_categories;
  const author = Array.isArray(post.profiles) ? post.profiles[0] : post.profiles;
  const topLevelComments = comments.filter((c) => !c.parent_id);
  const getReplies = (parentId: string) => comments.filter((c) => c.parent_id === parentId);
  const canDeletePost =
    currentUserId === post.author_id || currentRole === 'moderator' || currentRole === 'admin';

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="sticky top-0 z-20 border-b border-border bg-card/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-3 px-4 sm:px-6 py-3.5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-2xs">
              <MessageSquare className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-bold tracking-tight leading-none">Discussion Thread</p>
              <p className="text-xs text-muted-foreground mt-1">PUC CSE Community Forum</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {canDeletePost && (
              <Button size="sm" variant="destructive" onClick={handleSoftDeletePost}>
                <Trash2 className="w-4 h-4 mr-1" />
                Remove Post
              </Button>
            )}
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

      <main className="mx-auto max-w-4xl px-4 sm:px-6 py-7 space-y-6">
        {message && (
          <Alert variant={message.type === 'error' ? 'destructive' : 'default'}>
            <AlertDescription>{message.text}</AlertDescription>
          </Alert>
        )}

        {/* Original Post */}
        <Card className="border-border bg-card shadow-2xs">
          <CardHeader>
            <div className="flex items-center justify-between gap-2">
              {cat && <Badge variant="secondary">{cat.name}</Badge>}
              <span className="text-xs text-muted-foreground">
                {new Date(post.created_at).toLocaleString()}
              </span>
            </div>
            <CardTitle className="text-xl pt-1 text-foreground">{post.title}</CardTitle>
            <CardDescription>
              By{' '}
              <Link
                href={`/directory/${post.author_id}`}
                className="font-medium text-foreground hover:text-primary hover:underline"
              >
                {author?.full_name || 'Member'}
              </Link>{' '}
              {author?.student_id ? (
                <span className="font-mono text-xs">({author.student_id})</span>
              ) : (
                ''
              )}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-foreground/90 whitespace-pre-line leading-relaxed">
              {post.body}
            </p>
          </CardContent>
        </Card>

        {/* Add Top-Level Comment */}
        <Card className="border-border bg-card shadow-2xs">
          <CardHeader>
            <CardTitle className="text-base">Add a Comment</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={(e) => handleAddComment(e, null)} className="space-y-3">
              <textarea
                rows={3}
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground shadow-2xs placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                placeholder="Write a helpful comment..."
                value={newComment}
                onChange={(e) => setNewComment(e.target.value)}
                required
              />
              <Button type="submit">Post Comment</Button>
            </form>
          </CardContent>
        </Card>

        {/* Comments & Nested Replies */}
        <div className="space-y-3">
          <h2 className="text-base font-semibold text-foreground">
            Discussion ({comments.length})
          </h2>
          {topLevelComments.map((comment) => {
            const cAuthor = Array.isArray(comment.profiles)
              ? comment.profiles[0]
              : comment.profiles;
            const replies = getReplies(comment.id);
            const canDeleteComment =
              currentUserId === comment.author_id ||
              currentRole === 'moderator' ||
              currentRole === 'admin';

            return (
              <Card key={comment.id} className="border-border bg-card shadow-2xs">
                <CardContent className="pt-5 space-y-3">
                  <div className="flex items-center justify-between text-xs text-muted-foreground">
                    <span>
                      <Link
                        href={`/directory/${comment.author_id}`}
                        className="font-semibold text-foreground hover:text-primary hover:underline"
                      >
                        {cAuthor?.full_name || 'Member'}
                      </Link>{' '}
                      {cAuthor?.student_id ? (
                        <span className="font-mono">({cAuthor.student_id})</span>
                      ) : (
                        ''
                      )}
                    </span>
                    <span>{new Date(comment.created_at).toLocaleString()}</span>
                  </div>

                  <p className="text-sm text-foreground/90 whitespace-pre-line leading-relaxed">
                    {comment.body}
                  </p>

                  <div className="flex flex-wrap items-center gap-3 pt-1">
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-7 px-2 text-xs"
                      onClick={() => {
                        setReplyingToId(replyingToId === comment.id ? null : comment.id);
                        setReplyBody('');
                      }}
                    >
                      <Reply className="w-3.5 h-3.5 mr-1" />
                      Reply
                    </Button>

                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-7 px-2 text-xs text-muted-foreground hover:text-destructive"
                      onClick={() => {
                        setReportingCommentId(
                          reportingCommentId === comment.id ? null : comment.id
                        );
                        setReportReason('');
                      }}
                    >
                      <Flag className="w-3.5 h-3.5 mr-1" />
                      Report
                    </Button>

                    {canDeleteComment && (
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-7 px-2 text-xs text-destructive"
                        onClick={() => handleSoftDeleteComment(comment.id)}
                      >
                        <Trash2 className="w-3.5 h-3.5 mr-1" />
                        Delete
                      </Button>
                    )}
                  </div>

                  {replyingToId === comment.id && (
                    <form
                      onSubmit={(e) => handleAddComment(e, comment.id)}
                      className="flex gap-2 pl-4 border-l-2 border-primary/50"
                    >
                      <Input
                        placeholder={`Reply to ${cAuthor?.full_name || 'comment'}...`}
                        value={replyBody}
                        onChange={(e) => setReplyBody(e.target.value)}
                        required
                      />
                      <Button type="submit" size="sm">
                        Reply
                      </Button>
                    </form>
                  )}

                  {reportingCommentId === comment.id && (
                    <form
                      onSubmit={(e) => handleReportComment(e, comment.id)}
                      className="flex gap-2 pt-1"
                    >
                      <Input
                        placeholder="Reason for reporting this comment..."
                        value={reportReason}
                        onChange={(e) => setReportReason(e.target.value)}
                        required
                      />
                      <Button type="submit" size="sm" variant="destructive">
                        Report
                      </Button>
                    </form>
                  )}

                  {/* Nested Replies */}
                  {replies.length > 0 && (
                    <div className="ml-4 sm:ml-6 pl-4 border-l-2 border-border space-y-2.5 pt-2">
                      {replies.map((reply) => {
                        const rAuthor = Array.isArray(reply.profiles)
                          ? reply.profiles[0]
                          : reply.profiles;
                        const canDeleteReply =
                          currentUserId === reply.author_id ||
                          currentRole === 'moderator' ||
                          currentRole === 'admin';

                        return (
                          <div
                            key={reply.id}
                            className="bg-muted/60 rounded-lg p-3 space-y-1.5 border border-border/50"
                          >
                            <div className="flex items-center justify-between text-xs text-muted-foreground">
                              <span>
                                <Link
                                  href={`/directory/${reply.author_id}`}
                                  className="font-semibold text-foreground hover:text-primary hover:underline"
                                >
                                  {rAuthor?.full_name || 'Member'}
                                </Link>{' '}
                                {rAuthor?.student_id ? (
                                  <span className="font-mono">({rAuthor.student_id})</span>
                                ) : (
                                  ''
                                )}
                              </span>
                              <span>{new Date(reply.created_at).toLocaleString()}</span>
                            </div>
                            <p className="text-sm text-foreground/90 whitespace-pre-line">
                              {reply.body}
                            </p>
                            {canDeleteReply && (
                              <Button
                                size="sm"
                                variant="ghost"
                                className="h-6 px-1.5 text-xs text-destructive"
                                onClick={() => handleSoftDeleteComment(reply.id)}
                              >
                                Delete Reply
                              </Button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      </main>
    </div>
  );
}