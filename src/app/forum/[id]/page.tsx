'use client';

import { useEffect, useState, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';
import { ThemeToggle } from '@/components/theme-toggle';
import { NotificationsBell } from '@/components/notifications-bell';
import { RichPostBody } from '@/components/rich-post-body';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import {
  ArrowLeft,
  CheckCircle2,
  Code2,
  Flag,
  Lock,
  MessageSquare,
  Reply,
  Trash2,
  Unlock,
} from 'lucide-react';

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
  solved_comment_id: string | null;
  is_closed: boolean;
  created_at: string;
  forum_categories: { name: string } | { name: string }[] | null;
  profiles:
    | { full_name: string; student_id: string }
    | { full_name: string; student_id: string }[]
    | null;
}

const CODE_LANGUAGES = ['cpp', 'c', 'java', 'python', 'javascript', 'sql'] as const;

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
  const [codeLang, setCodeLang] = useState<string>('cpp');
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
          'id, author_id, title, body, solved_comment_id, is_closed, created_at, forum_categories(name), profiles:author_id(full_name, student_id)'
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

  const handleInsertCodeTemplate = () => {
    const snippet = `\n\`\`\`${codeLang}\n// paste your code here\n\`\`\`\n`;
    setNewComment((prev) => (prev ? `${prev}${snippet}` : snippet.trimStart()));
  };

  const handleAddComment = async (e: React.FormEvent, parentId: string | null = null) => {
    e.preventDefault();
    setMessage(null);
    if (!currentUserId || post?.is_closed) return;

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

  const handleToggleAnswer = async (commentId: string) => {
    if (!post) return;
    setMessage(null);

    const nextSolvedId = post.solved_comment_id === commentId ? null : commentId;
    const { error } = await supabase
      .from('forum_posts')
      .update({ solved_comment_id: nextSolvedId })
      .eq('id', post.id);

    if (error) {
      setMessage({ type: 'error', text: error.message });
      return;
    }

    setMessage({
      type: 'success',
      text: nextSolvedId ? 'Marked reply as the accepted answer.' : 'Removed accepted answer mark.',
    });
    loadThread();
  };

  const handleToggleClosePost = async () => {
    if (!post) return;
    setMessage(null);

    const nextClosed = !post.is_closed;
    const { error } = await supabase
      .from('forum_posts')
      .update({ is_closed: nextClosed })
      .eq('id', post.id);

    if (error) {
      setMessage({ type: 'error', text: error.message });
      return;
    }

    setMessage({
      type: 'success',
      text: nextClosed
        ? 'Thread closed. No new replies can be added.'
        : 'Thread reopened for discussion.',
    });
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

  const canManagePost =
    currentUserId === post.author_id || currentRole === 'moderator' || currentRole === 'admin';

  const acceptedAnswer = post.solved_comment_id
    ? comments.find((c) => c.id === post.solved_comment_id) || null
    : null;
  const acceptedAuthor = acceptedAnswer
    ? Array.isArray(acceptedAnswer.profiles)
      ? acceptedAnswer.profiles[0]
      : acceptedAnswer.profiles
    : null;

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="sticky top-0 z-20 border-b border-border bg-card/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-3 px-4 sm:px-6 py-3.5">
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
            {canManagePost && (
              <>
                <Button size="sm" variant="outline" onClick={handleToggleClosePost}>
                  {post.is_closed ? (
                    <>
                      <Unlock className="w-4 h-4 mr-1" />
                      Reopen Issue
                    </>
                  ) : (
                    <>
                      <Lock className="w-4 h-4 mr-1" />
                      Close Issue
                    </>
                  )}
                </Button>
                <Button size="sm" variant="destructive" onClick={handleSoftDeletePost}>
                  <Trash2 className="w-4 h-4 mr-1" />
                  Remove
                </Button>
              </>
            )}
            <NotificationsBell />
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
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                {cat && <Badge variant="secondary">{cat.name}</Badge>}
                {acceptedAnswer && (
                  <Badge className="bg-emerald-600/15 text-emerald-600 dark:text-emerald-400 border-emerald-600/30">
                    <CheckCircle2 className="w-3.5 h-3.5 mr-1" />
                    Answered
                  </Badge>
                )}
                {post.is_closed && (
                  <Badge variant="outline" className="text-muted-foreground">
                    <Lock className="w-3 h-3 mr-1" />
                    Closed
                  </Badge>
                )}
              </div>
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
            <RichPostBody content={post.body} />
          </CardContent>
        </Card>

        {/* Pinned Accepted Answer (Works for both Text & Code) */}
        {acceptedAnswer && (
          <Card className="border-emerald-600/40 bg-emerald-600/5 shadow-2xs">
            <CardHeader className="pb-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400 font-semibold text-sm">
                  <CheckCircle2 className="h-4 w-4" />
                  <span>Accepted Answer</span>
                </div>
                <span className="text-xs text-muted-foreground">
                  Answered by{' '}
                  <Link
                    href={`/directory/${acceptedAnswer.author_id}`}
                    className="font-medium text-foreground hover:underline"
                  >
                    {acceptedAuthor?.full_name || 'Member'}
                  </Link>
                </span>
              </div>
            </CardHeader>
            <CardContent>
              <RichPostBody content={acceptedAnswer.body} />
            </CardContent>
          </Card>
        )}

        {/* Add Top-Level Comment (Hidden/Locked if Issue is Closed) */}
        {post.is_closed ? (
          <Alert>
            <AlertDescription className="flex items-center gap-2 text-xs sm:text-sm">
              <Lock className="h-4 w-4 shrink-0" />
              <span>
                This discussion has been closed by the author or a moderator. New replies are
                disabled.
              </span>
            </AlertDescription>
          </Alert>
        ) : (
          <Card className="border-border bg-card shadow-2xs">
            <CardHeader className="pb-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <CardTitle className="text-base">Write a Response</CardTitle>
                <div className="flex items-center gap-1.5">
                  <select
                    aria-label="Code language"
                    value={codeLang}
                    onChange={(e) => setCodeLang(e.target.value)}
                    className="h-8 rounded-md border border-input bg-background px-2 font-mono text-xs text-foreground"
                  >
                    {CODE_LANGUAGES.map((lang) => (
                      <option key={lang} value={lang}>
                        {lang.toUpperCase()}
                      </option>
                    ))}
                  </select>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="h-8 text-xs"
                    onClick={handleInsertCodeTemplate}
                  >
                    <Code2 className="w-3.5 h-3.5 mr-1" />
                    Insert Code Block
                  </Button>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <form onSubmit={(e) => handleAddComment(e, null)} className="space-y-3">
                <textarea
                  rows={4}
                  className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground shadow-2xs placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                  placeholder="Write your answer or explanation... (Use the optional Code Block button above if sharing C/C++, Java, or Python code)"
                  value={newComment}
                  onChange={(e) => setNewComment(e.target.value)}
                  required
                />
                <Button type="submit">Post Response</Button>
              </form>
            </CardContent>
          </Card>
        )}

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
            const isAccepted = post.solved_comment_id === comment.id;
            const canDeleteComment =
              currentUserId === comment.author_id ||
              currentRole === 'moderator' ||
              currentRole === 'admin';

            return (
              <Card
                key={comment.id}
                className={`shadow-2xs ${
                  isAccepted ? 'border-emerald-600/50 bg-emerald-600/5' : 'border-border bg-card'
                }`}
              >
                <CardContent className="pt-5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
                    <div className="flex items-center gap-2">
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
                      {isAccepted && (
                        <Badge className="bg-emerald-600/15 text-emerald-600 dark:text-emerald-400 border-emerald-600/30 text-[11px]">
                          <CheckCircle2 className="w-3 h-3 mr-1" />
                          Answer
                        </Badge>
                      )}
                    </div>
                    <span>{new Date(comment.created_at).toLocaleString()}</span>
                  </div>

                  <RichPostBody content={comment.body} />

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    {canManagePost && (
                      <Button
                        size="sm"
                        variant={isAccepted ? 'secondary' : 'ghost'}
                        className="h-7 px-2 text-xs text-emerald-600 dark:text-emerald-400"
                        onClick={() => handleToggleAnswer(comment.id)}
                      >
                        <CheckCircle2 className="w-3.5 h-3.5 mr-1" />
                        {isAccepted ? 'Unmark Answer' : 'Mark as Answer'}
                      </Button>
                    )}

                    {!post.is_closed && (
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
                    )}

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

                  {replyingToId === comment.id && !post.is_closed && (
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
                        const isReplyAccepted = post.solved_comment_id === reply.id;
                        const canDeleteReply =
                          currentUserId === reply.author_id ||
                          currentRole === 'moderator' ||
                          currentRole === 'admin';

                        return (
                          <div
                            key={reply.id}
                            className={`rounded-lg p-3 space-y-1.5 border ${
                              isReplyAccepted
                                ? 'border-emerald-600/50 bg-emerald-600/10'
                                : 'border-border/50 bg-muted/60'
                            }`}
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
                              <div className="flex items-center gap-2">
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
                                {isReplyAccepted && (
                                  <Badge className="bg-emerald-600/15 text-emerald-600 dark:text-emerald-400 border-emerald-600/30 text-[10px]">
                                    Answer
                                  </Badge>
                                )}
                              </div>
                              <span>{new Date(reply.created_at).toLocaleString()}</span>
                            </div>

                            <RichPostBody content={reply.body} />

                            <div className="flex items-center gap-2">
                              {canManagePost && (
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  className="h-6 px-1.5 text-xs text-emerald-600 dark:text-emerald-400"
                                  onClick={() => handleToggleAnswer(reply.id)}
                                >
                                  <CheckCircle2 className="w-3 h-3 mr-1" />
                                  {isReplyAccepted ? 'Unmark Answer' : 'Mark as Answer'}
                                </Button>
                              )}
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