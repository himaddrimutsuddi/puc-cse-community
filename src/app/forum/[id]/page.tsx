'use client';

import { useEffect, useState, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';
import { PageShell, GroupedList } from '@/components/page-shell';
import { RichPostBody } from '@/components/rich-post-body';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import {
  CheckCircle2,
  Code2,
  Flag,
  Lock,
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
    | { full_name: string; student_id: string; role?: string }
    | { full_name: string; student_id: string; role?: string }[]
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
    | { full_name: string; student_id: string; role?: string }
    | { full_name: string; student_id: string; role?: string }[]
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
          'id, author_id, title, body, solved_comment_id, is_closed, created_at, forum_categories(name), profiles:author_id(full_name, student_id, role)'
        )
        .eq('id', postId)
        .eq('is_deleted', false)
        .single(),
      supabase
        .from('forum_comments')
        .select(
          'id, post_id, parent_id, author_id, body, created_at, profiles:author_id(full_name, student_id, role)'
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
      <PageShell title="Discussion thread" backHref="/forum" backLabel="Forum">
        <p className="font-mono text-xs text-muted-foreground">Loading thread...</p>
      </PageShell>
    );
  }

  if (!post) {
    return (
      <PageShell title="Post not found" backHref="/forum" backLabel="Forum">
        <Card>
          <CardHeader>
            <CardTitle>Post not found</CardTitle>
            <CardDescription>
              This discussion may have been removed or does not exist.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Link href="/forum" className="text-sm font-medium text-foreground underline underline-offset-4">
              Back to forum
            </Link>
          </CardContent>
        </Card>
      </PageShell>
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
    <PageShell
      title={cat?.name ? `${cat.name} thread` : 'Discussion thread'}
      subtitle="PUC CSE Community Forum"
      backHref="/forum"
      backLabel="Forum"
      actions={
        canManagePost ? (
          <>
            <Button size="sm" variant="outline" onClick={handleToggleClosePost}>
              {post.is_closed ? (
                <>
                  <Unlock className="w-3.5 h-3.5" strokeWidth={1.5} />
                  <span>Reopen</span>
                </>
              ) : (
                <>
                  <Lock className="w-3.5 h-3.5" strokeWidth={1.5} />
                  <span>Close</span>
                </>
              )}
            </Button>
            <Button size="sm" variant="destructive" onClick={handleSoftDeletePost}>
              <Trash2 className="w-3.5 h-3.5" strokeWidth={1.5} />
              <span>Remove</span>
            </Button>
          </>
        ) : undefined
      }
    >
      {message && (
        <Alert variant={message.type === 'error' ? 'destructive' : 'default'}>
          <AlertDescription>{message.text}</AlertDescription>
        </Alert>
      )}

      {/* Original Post */}
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {cat && <Badge variant="secondary">{cat.name}</Badge>}
              {acceptedAnswer && (
                <Badge variant="outline">
                  <CheckCircle2 className="w-3 h-3 mr-1" strokeWidth={1.5} />
                  Answered
                </Badge>
              )}
              {post.is_closed && (
                <Badge variant="outline">
                  <Lock className="w-3 h-3 mr-1" strokeWidth={1.5} />
                  Closed
                </Badge>
              )}
            </div>
            <span className="font-mono text-xs text-muted-foreground">
              {new Date(post.created_at).toLocaleString()}
            </span>
          </div>
          <CardTitle className="text-2xl pt-1">{post.title}</CardTitle>
          <div className="flex flex-wrap items-center gap-1.5 font-mono text-xs text-muted-foreground">
            <span>By</span>
            <Link
              href={`/directory/${post.author_id}`}
              className="font-sans text-sm font-medium text-foreground hover:underline underline-offset-4"
            >
              {author?.full_name || 'Member'}
            </Link>
            {(author?.role === 'cr' || author?.role === 'admin') && (
              <Badge variant="verified">{author.role.toUpperCase()}</Badge>
            )}
            {author?.student_id && <span>({author.student_id})</span>}
          </div>
        </CardHeader>
        <CardContent className="prose-measure">
          <RichPostBody content={post.body} />
        </CardContent>
      </Card>

      {/* Accepted Answer */}
      {acceptedAnswer && (
        <section className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-serif text-lg font-medium text-foreground flex items-center gap-1.5">
              <CheckCircle2 className="h-4 w-4 text-[var(--accent)]" strokeWidth={1.5} />
              <span>Accepted answer</span>
            </h2>
            <span className="font-mono text-xs text-muted-foreground">
              {acceptedAuthor?.full_name || 'Member'}
            </span>
          </div>
          <GroupedList>
            <div className="p-4 prose-measure">
              <RichPostBody content={acceptedAnswer.body} />
            </div>
          </GroupedList>
        </section>
      )}

      {/* New Comment Form or Closed Notice */}
      {post.is_closed ? (
        <Alert>
          <AlertDescription className="flex items-center gap-2 text-xs sm:text-sm">
            <Lock className="h-4 w-4 shrink-0 text-muted-foreground" strokeWidth={1.5} />
            <span>
              This discussion has been closed by the author or a moderator. New replies are
              disabled.
            </span>
          </AlertDescription>
        </Alert>
      ) : (
        <Card>
          <CardHeader className="pb-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <CardTitle className="text-lg">Write a response</CardTitle>
              <div className="flex items-center gap-1.5">
                <select
                  aria-label="Code language"
                  value={codeLang}
                  onChange={(e) => setCodeLang(e.target.value)}
                  className="h-7 rounded-[6px] border border-border bg-surface px-2 font-mono text-xs text-foreground"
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
                  className="h-7 text-xs"
                  onClick={handleInsertCodeTemplate}
                >
                  <Code2 className="w-3.5 h-3.5" strokeWidth={1.5} />
                  <span>Insert code block</span>
                </Button>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <form onSubmit={(e) => handleAddComment(e, null)} className="space-y-3">
              <textarea
                rows={4}
                className="w-full rounded-[6px] border border-border bg-surface px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground"
                placeholder="Write your answer or explanation..."
                value={newComment}
                onChange={(e) => setNewComment(e.target.value)}
                required
              />
              <Button type="submit">Post response</Button>
            </form>
          </CardContent>
        </Card>
      )}

      {/* Discussion & Nested Replies */}
      <section className="space-y-3">
        <h2 className="font-serif text-lg font-medium text-foreground">
          Discussion ({comments.length})
        </h2>

        {topLevelComments.length === 0 ? (
          <GroupedList>
            <div className="px-4 py-6 text-sm text-muted-foreground">
              No replies yet. Start the conversation above.
            </div>
          </GroupedList>
        ) : (
          <GroupedList>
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
                <div key={comment.id} className="px-4 py-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-xs text-muted-foreground">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        href={`/directory/${comment.author_id}`}
                        className="font-sans text-sm font-medium text-foreground hover:underline underline-offset-4"
                      >
                        {cAuthor?.full_name || 'Member'}
                      </Link>
                      {(cAuthor?.role === 'cr' || cAuthor?.role === 'admin') && (
                        <Badge variant="verified">{cAuthor.role.toUpperCase()}</Badge>
                      )}
                      {cAuthor?.student_id && <span>({cAuthor.student_id})</span>}
                      {isAccepted && (
                        <Badge variant="outline">
                          <CheckCircle2 className="w-3 h-3 mr-1" strokeWidth={1.5} />
                          Answer
                        </Badge>
                      )}
                    </div>
                    <span>{new Date(comment.created_at).toLocaleString()}</span>
                  </div>

                  <div className="prose-measure">
                    <RichPostBody content={comment.body} />
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {canManagePost && (
                      <Button
                        size="sm"
                        variant={isAccepted ? 'secondary' : 'ghost'}
                        className="h-7 px-2 text-xs"
                        onClick={() => handleToggleAnswer(comment.id)}
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" strokeWidth={1.5} />
                        <span>{isAccepted ? 'Unmark answer' : 'Mark as answer'}</span>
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
                        <Reply className="w-3.5 h-3.5" strokeWidth={1.5} />
                        <span>Reply</span>
                      </Button>
                    )}

                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-7 px-2 text-xs text-muted-foreground hover:text-[var(--error)]"
                      onClick={() => {
                        setReportingCommentId(
                          reportingCommentId === comment.id ? null : comment.id
                        );
                        setReportReason('');
                      }}
                    >
                      <Flag className="w-3 h-3" strokeWidth={1.5} />
                      <span>Report</span>
                    </Button>

                    {canDeleteComment && (
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-7 px-2 text-xs text-[var(--error)]"
                        onClick={() => handleSoftDeleteComment(comment.id)}
                      >
                        <Trash2 className="w-3.5 h-3.5" strokeWidth={1.5} />
                        <span>Delete</span>
                      </Button>
                    )}
                  </div>

                  {replyingToId === comment.id && !post.is_closed && (
                    <form
                      onSubmit={(e) => handleAddComment(e, comment.id)}
                      className="flex gap-2 pl-4 border-l border-border"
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
                    <div className="ml-4 sm:ml-6 pl-4 border-l border-border divide-y divide-border">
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
                          <div key={reply.id} className="py-3 space-y-1.5">
                            <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-xs text-muted-foreground">
                              <div className="flex flex-wrap items-center gap-2">
                                <Link
                                  href={`/directory/${reply.author_id}`}
                                  className="font-sans text-xs font-medium text-foreground hover:underline underline-offset-4"
                                >
                                  {rAuthor?.full_name || 'Member'}
                                </Link>
                                {rAuthor?.student_id && <span>({rAuthor.student_id})</span>}
                                {isReplyAccepted && <Badge variant="outline">Answer</Badge>}
                              </div>
                              <span>{new Date(reply.created_at).toLocaleString()}</span>
                            </div>

                            <div className="prose-measure">
                              <RichPostBody content={reply.body} />
                            </div>

                            <div className="flex items-center gap-2">
                              {canManagePost && (
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  className="h-6 px-1.5 text-xs"
                                  onClick={() => handleToggleAnswer(reply.id)}
                                >
                                  <CheckCircle2 className="w-3 h-3" strokeWidth={1.5} />
                                  <span>
                                    {isReplyAccepted ? 'Unmark answer' : 'Mark as answer'}
                                  </span>
                                </Button>
                              )}
                              {canDeleteReply && (
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  className="h-6 px-1.5 text-xs text-[var(--error)]"
                                  onClick={() => handleSoftDeleteComment(reply.id)}
                                >
                                  Delete reply
                                </Button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </GroupedList>
        )}
      </section>
    </PageShell>
  );
}