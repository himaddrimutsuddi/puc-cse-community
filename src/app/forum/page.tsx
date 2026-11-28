'use client';

import { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';
import { ThemeToggle } from '@/components/theme-toggle';
import { NotificationsBell } from '@/components/notifications-bell';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import {
  ArrowLeft,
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
    setMessage({ type: 'success', text: 'Discussion post published!' });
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
    <div className="min-h-screen bg-background text-foreground">
      <header className="sticky top-0 z-20 border-b border-border bg-card/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 sm:px-6 py-3.5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-2xs">
              <MessageSquare className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-base sm:text-lg font-bold tracking-tight leading-none">
                Community Forum
              </h1>
              <p className="text-xs text-muted-foreground mt-1">
                Academics, coding, careers &amp; campus life at PUC CSE
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              onClick={() => setShowCreateForm((prev) => !prev)}
              className="gap-1.5"
            >
              <PlusCircle className="w-4 h-4" />
              <span>{showCreateForm ? 'Close Editor' : 'New Post'}</span>
            </Button>
            {(currentRole === 'moderator' || currentRole === 'admin') && (
              <Link
                href="/forum/moderation"
                className="inline-flex h-9 items-center justify-center gap-1.5 rounded-md bg-secondary px-3.5 text-sm font-medium text-secondary-foreground shadow-2xs transition hover:bg-secondary/80"
              >
                <ShieldAlert className="w-4 h-4 text-primary" />
                <span className="hidden sm:inline">Moderation</span>
              </Link>
            )}
            <NotificationsBell />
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
        {message && (
          <Alert variant={message.type === 'error' ? 'destructive' : 'default'}>
            <AlertDescription>{message.text}</AlertDescription>
          </Alert>
        )}

        {/* Create New Post Form */}
        {showCreateForm && (
          <Card className="border-border bg-card shadow-2xs">
            <CardHeader>
              <CardTitle>Create a Forum Post</CardTitle>
              <CardDescription>
                Share a question, resource note, or discussion topic.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleCreatePost} className="space-y-4">
                <div className="grid sm:grid-cols-3 gap-4">
                  <div className="sm:col-span-2 space-y-1.5">
                    <Label htmlFor="post-title">Title</Label>
                    <Input
                      id="post-title"
                      placeholder="e.g., Tips for Data Structures lab exam or campus routine updates"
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
                      <SelectTrigger className="w-full">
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
                        className="h-7 rounded-md border border-input bg-background px-2 font-mono text-xs text-foreground"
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
                        <Code2 className="w-3.5 h-3.5 mr-1" />
                        Insert Code Block
                      </Button>
                    </div>
                  </div>
                  <textarea
                    id="post-body"
                    rows={5}
                    className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground shadow-2xs placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                    placeholder="Write your discussion post clearly..."
                    value={newBody}
                    onChange={(e) => setNewBody(e.target.value)}
                    required
                  />
                </div>

                <div className="flex justify-end gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setShowCreateForm(false)}
                  >
                    Cancel
                  </Button>
                  <Button type="submit" disabled={submitting}>
                    {submitting ? 'Publishing...' : 'Publish Post'}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        )}

        {/* Search & Category Filter */}
        <Card className="border-border bg-card shadow-2xs">
          <CardContent className="pt-6 space-y-4">
            <div className="relative">
              <Search className="w-4 h-4 text-muted-foreground absolute left-3 top-3" />
              <Input
                className="pl-9 bg-background border-border"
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
                All Topics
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
          </CardContent>
        </Card>

        {/* Posts Feed */}
        {loading ? (
          <p className="text-sm text-muted-foreground">Loading discussions...</p>
        ) : filteredPosts.length === 0 ? (
          <Card className="border-border bg-card">
            <CardContent className="py-10 text-center text-sm text-muted-foreground">
              No forum posts match your current filter. Start the first discussion!
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-4">
            {filteredPosts.map((post) => {
              const cat = Array.isArray(post.forum_categories)
                ? post.forum_categories[0]
                : post.forum_categories;
              const author = Array.isArray(post.profiles) ? post.profiles[0] : post.profiles;
              const commentCount = Array.isArray(post.forum_comments)
                ? post.forum_comments.length
                : 0;

              return (
                <Card key={post.id} className="border-border bg-card shadow-2xs">
                  <CardHeader className="pb-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        {cat && <Badge variant="secondary">{cat.name}</Badge>}
                        {post.is_pinned && <Badge>Pinned</Badge>}
                        {post.solved_comment_id && (
                          <Badge className="bg-emerald-600/15 text-emerald-600 dark:text-emerald-400 border-emerald-600/30">
                            <CheckCircle2 className="w-3 h-3 mr-1" />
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
                        {new Date(post.created_at).toLocaleDateString()}
                      </span>
                    </div>
                    <CardTitle className="text-lg pt-1 text-foreground">
                      <Link href={`/forum/${post.id}`} className="hover:underline">
                        {post.title}
                      </Link>
                    </CardTitle>
                    <CardDescription>
                      Posted by{' '}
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
                  <CardContent className="space-y-4">
                    <p className="text-sm text-foreground/90 whitespace-pre-line line-clamp-4 leading-relaxed">
                      {post.body}
                    </p>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-border/70">
                      <Link
                        href={`/forum/${post.id}`}
                        className="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline"
                      >
                        <MessageSquare className="w-4 h-4" />
                        {commentCount} {commentCount === 1 ? 'Comment' : 'Comments'} — Open Thread
                      </Link>

                      <Button
                        size="sm"
                        variant="ghost"
                        className="text-muted-foreground hover:text-destructive"
                        onClick={() => {
                          setReportingPostId(reportingPostId === post.id ? null : post.id);
                          setReportReason('');
                        }}
                      >
                        <Flag className="w-3.5 h-3.5 mr-1" />
                        Report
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
                          Submit Report
                        </Button>
                      </form>
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}