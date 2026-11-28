'use client';

import { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';
import { PageShell, GroupedList } from '@/components/page-shell';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import {
  CheckCircle2,
  Code2,
  Flag,
  Lock,
  MessageSquare,
  PlusCircle,
  Search,
  ShieldAlert,
} from 'lucide-react';

interface Category {
  id: string;
  name: string;
  slug: string;
  description: string | null;
}

interface ForumPost {
  id: string;
  category_id: string;
  author_id: string;
  title: string;
  body: string;
  is_pinned: boolean;
  solved_comment_id: string | null;
  is_closed: boolean;
  created_at: string;
  forum_categories: { name: string } | { name: string }[] | null;
  profiles:
    | { full_name: string; student_id: string; role: string }
    | { full_name: string; student_id: string; role: string }[]
    | null;
  forum_comments: { id: string }[] | null;
}

const CODE_LANGUAGES = ['cpp', 'c', 'java', 'python', 'javascript', 'sql'] as const;

export default function ForumPage() {
  const supabase = createClient();
  const [categories, setCategories] = useState<Category[]>([]);
  const [posts, setPosts] = useState<ForumPost[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [currentRole, setCurrentRole] = useState<string>('student');

  // New post form state
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newCategoryId, setNewCategoryId] = useState('');
  const [newBody, setNewBody] = useState('');
  const [codeLang, setCodeLang] = useState<string>('cpp');
  const [submitting, setSubmitting] = useState(false);

  // Report post state
  const [reportingPostId, setReportingPostId] = useState<string | null>(null);
  const [reportReason, setReportReason] = useState('');

  const [message, setMessage] = useState<{ type: 'error' | 'success'; text: string } | null>(null);
  const [loading, setLoading] = useState(true);

  const loadForumData = useCallback(async () => {
    setLoading(true);
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (user) {
      setCurrentUserId(user.id);
      const { data: profile } = await supabase
        .from('profiles')
        .select('role')
        .eq('id', user.id)
        .single();
      if (profile?.role) setCurrentRole(profile.role);
    }

    const [catRes, postRes] = await Promise.all([
      supabase.from('forum_categories').select('*').order('sort_order', { ascending: true }),
      supabase
        .from('forum_posts')
        .select(`
          id,
          category_id,
          author_id,
          title,
          body,
          is_pinned,
          solved_comment_id,
          is_closed,
          created_at,
          forum_categories(name),
          profiles:author_id(full_name, student_id, role),
          forum_comments!post_id(id)
        `)
        .eq('is_deleted', false)
        .order('is_pinned', { ascending: false })
        .order('created_at', { ascending: false }),
    ]);

    if (catRes.data) {
      setCategories(catRes.data);
      if (!newCategoryId && catRes.data.length > 0) {
        setNewCategoryId(catRes.data[0].id);
      }
    }
    if (postRes.error) {
      setMessage({ type: 'error', text: postRes.error.message });
    } else if (postRes.data) {
      setPosts(postRes.data as ForumPost[]);
    }
    setLoading(false);
  }, [supabase, newCategoryId]);

  useEffect(() => {
    loadForumData();
  }, [loadForumData]);

  const handleInsertCodeTemplate = () => {
    const snippet = `\n\`\`\`${codeLang}\n// paste your code here\n\`\`\`\n`;
    setNewBody((prev) => (prev ? `${prev}${snippet}` : snippet.trimStart()));
  };

  const handleCreatePost = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage(null);
    if (!currentUserId) return;

    setSubmitting(true);
    const { error } = await supabase.from('forum_posts').insert({
      title: newTitle.trim(),
      category_id: newCategoryId,
      body: newBody.trim(),
      author_id: currentUserId,
    });
    setSubmitting(false);

    if (error) {
      setMessage({ type: 'error', text: error.message });
      return;
    }

    setNewTitle('');
    setNewBody('');
    setShowCreateForm(false);
    setMessage({ type: 'success', text: 'Discussion post published.' });
    loadForumData();
  };

  const handleReportPost = async (e: React.FormEvent, postId: string) => {
    e.preventDefault();
    setMessage(null);
    if (!currentUserId || !reportReason.trim()) return;

    const { error } = await supabase.from('forum_reports').insert({
      reporter_id: currentUserId,
      target_type: 'post',
      post_id: postId,
      reason: reportReason.trim(),
    });

    if (error) {
      setMessage({ type: 'error', text: error.message });
      return;
    }

    setReportingPostId(null);
    setReportReason('');
    setMessage({ type: 'success', text: 'Report submitted for moderator review.' });
  };

  const filteredPosts = posts.filter((post) => {
    const matchesCategory = selectedCategory === 'all' || post.category_id === selectedCategory;
    const q = searchQuery.trim().toLowerCase();
    const matchesSearch =
      !q || post.title.toLowerCase().includes(q) || post.body.toLowerCase().includes(q);
    return matchesCategory && matchesSearch;
  });

  return (
    <PageShell
      title="Community forum"
      subtitle="Academics, coding, careers & campus life at PUC CSE"
      backHref="/dashboard"
      actions={
        <>
          <Button size="sm" onClick={() => setShowCreateForm((prev) => !prev)}>
            <PlusCircle className="w-3.5 h-3.5" strokeWidth={1.5} />
            <span>{showCreateForm ? 'Close editor' : 'New post'}</span>
          </Button>
          {(currentRole === 'moderator' || currentRole === 'admin') && (
            <Link
              href="/forum/moderation"
              className="inline-flex h-8 items-center justify-center gap-1.5 rounded-[6px] border border-border bg-surface px-3 text-xs font-medium text-foreground transition-colors hover:bg-[var(--marker)]"
            >
              <ShieldAlert className="w-3.5 h-3.5 text-[var(--accent)]" strokeWidth={1.5} />
              <span className="hidden sm:inline">Moderation</span>
            </Link>
          )}
        </>
      }
    >
      {message && (
        <Alert variant={message.type === 'error' ? 'destructive' : 'default'}>
          <AlertDescription>{message.text}</AlertDescription>
        </Alert>
      )}

      {/* Create New Post Form */}
      {showCreateForm && (
        <Card>
          <CardHeader>
            <CardTitle>Create a forum post</CardTitle>
            <CardDescription>Share a question, resource note, or discussion topic.</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleCreatePost} className="space-y-4">
              <div className="grid sm:grid-cols-3 gap-4">
                <div className="sm:col-span-2 space-y-1.5">
                  <Label htmlFor="post-title">Title</Label>
                  <Input
                    id="post-title"
                    placeholder="e.g. Tips for Data Structures lab exam or campus routine updates"
                    value={newTitle}
                    onChange={(e) => setNewTitle(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>Category</Label>
                  <Select
                    value={newCategoryId}
                    onValueChange={(val) => {
                      if (val) setNewCategoryId(val);
                    }}
                  >
                    <SelectTrigger className="w-full bg-surface border-border">
                      <SelectValue placeholder="Choose category">
                        {categories.find((c) => c.id === newCategoryId)?.name || 'Choose category'}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      {categories.map((c) => (
                        <SelectItem key={c.id} value={c.id}>
                          {c.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Label htmlFor="post-body">Details</Label>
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
                      Insert code block
                    </Button>
                  </div>
                </div>
                <textarea
                  id="post-body"
                  rows={5}
                  className="w-full rounded-[6px] border border-border bg-surface px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground"
                  placeholder="Write your discussion post clearly..."
                  value={newBody}
                  onChange={(e) => setNewBody(e.target.value)}
                  required
                />
              </div>

              <div className="flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => setShowCreateForm(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={submitting}>
                  {submitting ? 'Publishing...' : 'Publish post'}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {/* Search & Category Filter */}
      <section className="space-y-3">
        <div className="relative">
          <Search
            className="w-4 h-4 text-muted-foreground absolute left-3 top-2.5"
            strokeWidth={1.5}
          />
          <Input
            className="pl-9"
            placeholder="Search forum posts by title or keyword..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>

        <div className="flex flex-wrap gap-2">
          <Button
            size="sm"
            variant={selectedCategory === 'all' ? 'default' : 'outline'}
            onClick={() => setSelectedCategory('all')}
          >
            All topics
          </Button>
          {categories.map((cat) => (
            <Button
              key={cat.id}
              size="sm"
              variant={selectedCategory === cat.id ? 'default' : 'outline'}
              onClick={() => setSelectedCategory(cat.id)}
            >
              {cat.name}
            </Button>
          ))}
        </div>
      </section>

      {/* Bordered Posts List */}
      {loading ? (
        <p className="font-mono text-xs text-muted-foreground">Loading discussions...</p>
      ) : filteredPosts.length === 0 ? (
        <GroupedList>
          <div className="px-4 py-8 text-center text-sm text-muted-foreground">
            No forum posts match your current filter. Start the first discussion.
          </div>
        </GroupedList>
      ) : (
        <GroupedList>
          {filteredPosts.map((post) => {
            const cat = Array.isArray(post.forum_categories)
              ? post.forum_categories[0]
              : post.forum_categories;
            const author = Array.isArray(post.profiles) ? post.profiles[0] : post.profiles;
            const commentCount = Array.isArray(post.forum_comments)
              ? post.forum_comments.length
              : 0;
            const isVerifiedAuthor = author?.role === 'cr' || author?.role === 'admin';

            return (
              <article
                key={post.id}
                className="px-4 py-4 space-y-2.5 transition-colors hover:bg-[var(--marker)]"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {cat && <Badge variant="secondary">{cat.name}</Badge>}
                    {post.is_pinned && <Badge>Pinned</Badge>}
                    {post.solved_comment_id && (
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
                    {new Date(post.created_at).toLocaleDateString()}
                  </span>
                </div>

                <div>
                  <Link
                    href={`/forum/${post.id}`}
                    className="font-serif text-lg font-medium text-foreground hover:underline underline-offset-4"
                  >
                    {post.title}
                  </Link>
                  <p className="mt-1 max-w-[68ch] text-sm text-muted-foreground line-clamp-2 leading-relaxed">
                    {post.body}
                  </p>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <div className="flex flex-wrap items-center gap-2 font-mono text-xs text-muted-foreground">
                    <Link
                      href={`/directory/${post.author_id}`}
                      className="text-foreground hover:underline underline-offset-4"
                    >
                      {author?.full_name || 'Member'}
                    </Link>
                    {isVerifiedAuthor && (
                      <Badge variant="verified">{author?.role?.toUpperCase()}</Badge>
                    )}
                    {author?.student_id && <span>({author.student_id})</span>}
                    <span>·</span>
                    <Link
                      href={`/forum/${post.id}`}
                      className="inline-flex items-center gap-1 text-foreground hover:underline underline-offset-4"
                    >
                      <MessageSquare className="w-3.5 h-3.5" strokeWidth={1.5} />
                      {commentCount} {commentCount === 1 ? 'reply' : 'replies'}
                    </Link>
                  </div>

                  <Button
                    size="sm"
                    variant="ghost"
                    className="h-7 px-2 text-xs text-muted-foreground hover:text-[var(--error)]"
                    onClick={() => {
                      setReportingPostId(reportingPostId === post.id ? null : post.id);
                      setReportReason('');
                    }}
                  >
                    <Flag className="w-3 h-3" strokeWidth={1.5} />
                    <span>Report</span>
                  </Button>
                </div>

                {reportingPostId === post.id && (
                  <form
                    onSubmit={(e) => handleReportPost(e, post.id)}
                    className="flex gap-2 pt-2"
                  >
                    <Input
                      placeholder="Reason for reporting (spam, inappropriate, duplicate...)"
                      value={reportReason}
                      onChange={(e) => setReportReason(e.target.value)}
                      required
                    />
                    <Button type="submit" size="sm" variant="destructive">
                      Submit report
                    </Button>
                  </form>
                )}
              </article>
            );
          })}
        </GroupedList>
      )}
    </PageShell>
  );
}