'use client';

import { useEffect, useState, useCallback } from 'react';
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
  Download,
  ExternalLink,
  Search,
  Trash2,
  Upload,
  XCircle,
} from 'lucide-react';

const MAX_FILE_BYTES = 20 * 1024 * 1024; // 20 MB

const RESOURCE_TYPES: Record<string, string> = {
  slides: 'Lecture Slides',
  notes: 'Class Notes',
  lab: 'Lab Manual / Code',
  past_questions: 'Past Questions',
  book: 'Book / Reference',
  other: 'Other',
};

interface ResourceItem {
  id: string;
  section_id: string;
  semester: number;
  course_code: string;
  title: string;
  description: string | null;
  resource_type: string;
  storage_mode: 'file' | 'link';
  file_path: string | null;
  file_name: string | null;
  file_size_bytes: number | null;
  external_url: string | null;
  uploaded_by: string;
  status: 'pending' | 'approved' | 'rejected';
  created_at: string;
  profiles:
    | { full_name: string; student_id: string }
    | { full_name: string; student_id: string }[]
    | null;
}

export default function SectionResourcesPage() {
  const supabase = createClient();

  const [userId, setUserId] = useState<string | null>(null);
  const [sectionId, setSectionId] = useState<string | null>(null);
  const [sectionLabel, setSectionLabel] = useState('');
  const [currentSemester, setCurrentSemester] = useState<number>(1);
  const [canModerate, setCanModerate] = useState(false);

  const [resources, setResources] = useState<ResourceItem[]>([]);
  const [semesterFilter, setSemesterFilter] = useState<string>('all');
  const [typeFilter, setTypeFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Upload form state
  const [showUploadForm, setShowUploadForm] = useState(false);
  const [storageMode, setStorageMode] = useState<'file' | 'link'>('file');
  const [semester, setSemester] = useState('1');
  const [courseCode, setCourseCode] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [resourceType, setResourceType] = useState('slides');
  const [externalUrl, setExternalUrl] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState<{ type: 'error' | 'success'; text: string } | null>(null);
  const [loading, setLoading] = useState(true);

  const loadResources = useCallback(async () => {
    setLoading(true);
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;
    setUserId(user.id);

    const { data: prof } = await supabase
      .from('profiles')
      .select(
        'role, can_moderate_resources, section_id, sections(batch_number, section_name, current_semester)'
      )
      .eq('id', user.id)
      .single();

    if (prof) {
      setSectionId(prof.section_id);
      const isMod =
        prof.role === 'admin' ||
        prof.role === 'cr' ||
        (prof.role === 'moderator' && prof.can_moderate_resources);
      setCanModerate(isMod);

      const sec = Array.isArray(prof.sections) ? prof.sections[0] : prof.sections;
      if (sec) {
        setSectionLabel(`Batch ${sec.batch_number} · Sec ${sec.section_name}`);
        setCurrentSemester(sec.current_semester);
        setSemester(String(sec.current_semester));
      }
    }

    const { data: resData, error } = await supabase
      .from('section_resources')
      .select(`
        id,
        section_id,
        semester,
        course_code,
        title,
        description,
        resource_type,
        storage_mode,
        file_path,
        file_name,
        file_size_bytes,
        external_url,
        uploaded_by,
        status,
        created_at,
        profiles:uploaded_by(full_name, student_id)
      `)
      .order('created_at', { ascending: false });

    if (error) {
      setMessage({ type: 'error', text: error.message });
    } else if (resData) {
      setResources(resData as ResourceItem[]);
    }
    setLoading(false);
  }, [supabase]);

  useEffect(() => {
    loadResources();
  }, [loadResources]);

  const handleSubmitResource = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage(null);
    if (!userId || !sectionId) {
      setMessage({
        type: 'error',
        text: 'You must be assigned to a section before sharing resources.',
      });
      return;
    }

    if (storageMode === 'file') {
      if (!selectedFile) {
        setMessage({ type: 'error', text: 'Please select a file to upload.' });
        return;
      }
      if (selectedFile.size > MAX_FILE_BYTES) {
        setMessage({
          type: 'error',
          text: 'File exceeds the 20 MB limit. Upload to Google Drive/OneDrive and share as a link instead.',
        });
        return;
      }
    } else {
      try {
        new URL(externalUrl.trim());
      } catch {
        setMessage({
          type: 'error',
          text: 'Please enter a valid URL starting with https:// or http://',
        });
        return;
      }
    }

    setSubmitting(true);

    let uploadedPath: string | null = null;
    if (storageMode === 'file' && selectedFile) {
      const safeName = selectedFile.name.replace(/[^a-zA-Z0-9._-]/g, '_');
      uploadedPath = `${sectionId}/${userId}/${Date.now()}_${safeName}`;

      const { error: uploadError } = await supabase.storage
        .from('section-resources')
        .upload(uploadedPath, selectedFile);

      if (uploadError) {
        setSubmitting(false);
        setMessage({ type: 'error', text: `Upload failed: ${uploadError.message}` });
        return;
      }
    }

    const initialStatus = canModerate ? 'approved' : 'pending';

    const { error: insertError } = await supabase.from('section_resources').insert({
      section_id: sectionId,
      semester: Number(semester),
      course_code: courseCode.trim().toUpperCase(),
      title: title.trim(),
      description: description.trim() || null,
      resource_type: resourceType,
      storage_mode: storageMode,
      file_path: uploadedPath,
      file_name: storageMode === 'file' && selectedFile ? selectedFile.name : null,
      file_size_bytes: storageMode === 'file' && selectedFile ? selectedFile.size : null,
      external_url: storageMode === 'link' ? externalUrl.trim() : null,
      uploaded_by: userId,
      status: initialStatus,
    });

    setSubmitting(false);

    if (insertError) {
      setMessage({ type: 'error', text: insertError.message });
      return;
    }

    setCourseCode('');
    setTitle('');
    setDescription('');
    setExternalUrl('');
    setSelectedFile(null);
    setShowUploadForm(false);
    setMessage({
      type: 'success',
      text:
        initialStatus === 'approved'
          ? 'Resource published to your section.'
          : 'Resource submitted for CR review.',
    });
    loadResources();
  };

  const handleDownloadFile = async (filePath: string) => {
    setMessage(null);
    const { data, error } = await supabase.storage
      .from('section-resources')
      .createSignedUrl(filePath, 60);

    if (error || !data?.signedUrl) {
      setMessage({ type: 'error', text: error?.message || 'Could not generate download link.' });
      return;
    }
    window.open(data.signedUrl, '_blank', 'noopener,noreferrer');
  };

  const handleReviewStatus = async (resourceId: string, newStatus: 'approved' | 'rejected') => {
    setMessage(null);
    const { error } = await supabase
      .from('section_resources')
      .update({
        status: newStatus,
        reviewed_by: userId,
        reviewed_at: new Date().toISOString(),
      })
      .eq('id', resourceId);

    if (error) {
      setMessage({ type: 'error', text: error.message });
      return;
    }
    setMessage({ type: 'success', text: `Resource marked as ${newStatus}.` });
    loadResources();
  };

  const handleDeleteResource = async (item: ResourceItem) => {
    setMessage(null);
    if (item.storage_mode === 'file' && item.file_path) {
      await supabase.storage.from('section-resources').remove([item.file_path]);
    }
    const { error } = await supabase.from('section_resources').delete().eq('id', item.id);
    if (error) {
      setMessage({ type: 'error', text: error.message });
      return;
    }
    setMessage({ type: 'success', text: 'Resource deleted.' });
    loadResources();
  };

  const pendingResources = resources.filter((r) => r.status === 'pending');
  const visibleResources = resources.filter((r) => {
    const matchesSem = semesterFilter === 'all' || String(r.semester) === semesterFilter;
    const matchesType = typeFilter === 'all' || r.resource_type === typeFilter;
    const q = searchQuery.trim().toLowerCase();
    const matchesQuery =
      !q ||
      r.course_code.toLowerCase().includes(q) ||
      r.title.toLowerCase().includes(q) ||
      (r.description && r.description.toLowerCase().includes(q));
    return matchesSem && matchesType && matchesQuery;
  });

  const formatSize = (bytes: number | null) => {
    if (!bytes) return '';
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  };

  return (
    <PageShell
      title="Section resources"
      subtitle={
        sectionLabel
          ? `${sectionLabel} · Current Semester ${currentSemester}`
          : 'Section study repository'
      }
      backHref="/dashboard"
      actions={
        <Button size="sm" onClick={() => setShowUploadForm((prev) => !prev)}>
          <Upload className="w-3.5 h-3.5" strokeWidth={1.5} />
          <span>{showUploadForm ? 'Close form' : 'Share resource'}</span>
        </Button>
      }
    >
      {message && (
        <Alert variant={message.type === 'error' ? 'destructive' : 'default'}>
          <AlertDescription>{message.text}</AlertDescription>
        </Alert>
      )}

      {/* Submit New Resource Form */}
      {showUploadForm && (
        <Card>
          <CardHeader>
            <CardTitle>Share a study resource</CardTitle>
            <CardDescription>
              Upload files up to 20 MB directly, or paste an external link (Google Drive, OneDrive,
              GitHub) for larger files.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmitResource} className="space-y-4">
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant={storageMode === 'file' ? 'default' : 'outline'}
                  onClick={() => setStorageMode('file')}
                >
                  Direct file upload (max 20 MB)
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant={storageMode === 'link' ? 'default' : 'outline'}
                  onClick={() => setStorageMode('link')}
                >
                  External link (Drive / GitHub)
                </Button>
              </div>

              <div className="grid sm:grid-cols-3 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="courseCode">Course code</Label>
                  <Input
                    id="courseCode"
                    className="font-mono"
                    placeholder="e.g. CSE-2101"
                    value={courseCode}
                    onChange={(e) => setCourseCode(e.target.value)}
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <Label>Semester</Label>
                  <Select
                    value={semester}
                    onValueChange={(val) => {
                      if (val) setSemester(val);
                    }}
                  >
                    <SelectTrigger className="w-full bg-surface border-border">
                      <SelectValue placeholder="Select semester">
                        Semester {semester}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
                        <SelectItem key={s} value={String(s)}>
                          Semester {s}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label>Resource type</Label>
                  <Select
                    value={resourceType}
                    onValueChange={(val) => {
                      if (val) setResourceType(val);
                    }}
                  >
                    <SelectTrigger className="w-full bg-surface border-border">
                      <SelectValue placeholder="Select type">
                        {RESOURCE_TYPES[resourceType] || 'Select type'}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      {Object.entries(RESOURCE_TYPES).map(([key, label]) => (
                        <SelectItem key={key} value={key}>
                          {label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="resTitle">Title</Label>
                <Input
                  id="resTitle"
                  placeholder="e.g. Mid-term lecture slides (weeks 1–6)"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="resDesc">Description (optional)</Label>
                <Input
                  id="resDesc"
                  placeholder="Topics covered or course teacher"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
              </div>

              {storageMode === 'file' ? (
                <div className="space-y-1.5" key="file-mode">
                  <Label htmlFor="fileUpload">File (max 20 MB)</Label>
                  <Input
                    key="file-input"
                    id="fileUpload"
                    type="file"
                    onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
                    required
                  />
                  {selectedFile && (
                    <p className="font-mono text-xs text-muted-foreground">
                      {selectedFile.name} · {formatSize(selectedFile.size)}
                    </p>
                  )}
                </div>
              ) : (
                <div className="space-y-1.5" key="link-mode">
                  <Label htmlFor="extUrl">External URL</Label>
                  <Input
                    key="url-input"
                    id="extUrl"
                    type="url"
                    className="font-mono"
                    placeholder="https://drive.google.com/..."
                    value={externalUrl ?? ''}
                    onChange={(e) => setExternalUrl(e.target.value)}
                    required
                  />
                </div>
              )}

              <div className="flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => setShowUploadForm(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={submitting}>
                  {submitting ? 'Submitting...' : 'Submit resource'}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {/* CR / Moderator Pending Queue */}
      {canModerate && pendingResources.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-serif text-lg font-medium text-foreground">
              Pending submissions
            </h2>
            <Badge variant="verified">{pendingResources.length} pending</Badge>
          </div>

          <GroupedList>
            {pendingResources.map((item) => {
              const uploader = Array.isArray(item.profiles) ? item.profiles[0] : item.profiles;
              return (
                <div
                  key={item.id}
                  className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5"
                >
                  <div className="space-y-1 min-w-0">
                    <p className="text-sm font-medium text-foreground">{item.title}</p>
                    <p className="font-mono text-xs text-muted-foreground">
                      {item.course_code} · Sem {item.semester} ·{' '}
                      {uploader?.full_name || 'Student'} ({uploader?.student_id})
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {item.storage_mode === 'file' && item.file_path ? (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleDownloadFile(item.file_path!)}
                      >
                        Preview
                      </Button>
                    ) : item.external_url ? (
                      <a
                        href={item.external_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex h-8 items-center justify-center rounded-[6px] border border-border bg-surface px-3 text-xs font-medium text-foreground hover:bg-[var(--marker)]"
                      >
                        Open link
                      </a>
                    ) : null}

                    <Button size="sm" onClick={() => handleReviewStatus(item.id, 'approved')}>
                      <CheckCircle2 className="w-3.5 h-3.5" strokeWidth={1.5} />
                      Approve
                    </Button>
                    <Button
                      size="sm"
                      variant="destructive"
                      onClick={() => handleReviewStatus(item.id, 'rejected')}
                    >
                      <XCircle className="w-3.5 h-3.5" strokeWidth={1.5} />
                      Reject
                    </Button>
                  </div>
                </div>
              );
            })}
          </GroupedList>
        </section>
      )}

      {/* Search & Filters */}
      <section className="space-y-3">
        <div className="grid sm:grid-cols-3 gap-3">
          <div className="sm:col-span-2 relative">
            <Search
              className="w-4 h-4 text-muted-foreground absolute left-3 top-2.5"
              strokeWidth={1.5}
            />
            <Input
              className="pl-9"
              placeholder="Search by course code (e.g. CSE-2101) or title..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>

          <Select
            value={semesterFilter}
            onValueChange={(val) => {
              if (val) setSemesterFilter(val);
            }}
          >
            <SelectTrigger className="w-full bg-surface border-border">
              <SelectValue placeholder="Filter semester">
                {semesterFilter === 'all' ? 'All semesters' : `Semester ${semesterFilter}`}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All semesters</SelectItem>
              {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
                <SelectItem key={s} value={String(s)}>
                  Semester {s}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button
            size="sm"
            variant={typeFilter === 'all' ? 'default' : 'outline'}
            onClick={() => setTypeFilter('all')}
          >
            All types
          </Button>
          {Object.entries(RESOURCE_TYPES).map(([key, label]) => (
            <Button
              key={key}
              size="sm"
              variant={typeFilter === key ? 'default' : 'outline'}
              onClick={() => setTypeFilter(key)}
            >
              {label}
            </Button>
          ))}
        </div>
      </section>

      {/* Bordered Resource List */}
      {loading ? (
        <p className="font-mono text-xs text-muted-foreground">Loading section resources...</p>
      ) : visibleResources.length === 0 ? (
        <GroupedList>
          <div className="px-4 py-8 text-center text-sm text-muted-foreground">
            No resources found for your section matching these filters.
          </div>
        </GroupedList>
      ) : (
        <GroupedList>
          {visibleResources.map((item) => {
            const uploader = Array.isArray(item.profiles) ? item.profiles[0] : item.profiles;
            const canDelete = item.uploaded_by === userId || canModerate;

            return (
              <div
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-4 px-4 py-4 transition-colors hover:bg-[var(--marker)]"
              >
                <div className="space-y-1 min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-medium text-foreground">{item.title}</p>
                    {item.status !== 'approved' && (
                      <Badge variant={item.status === 'rejected' ? 'destructive' : 'outline'}>
                        {item.status.toUpperCase()}
                      </Badge>
                    )}
                  </div>

                  {item.description && (
                    <p className="max-w-[68ch] text-xs text-muted-foreground">{item.description}</p>
                  )}

                  <p className="font-mono text-xs text-muted-foreground">
                    {item.course_code} · Sem {item.semester} ·{' '}
                    {RESOURCE_TYPES[item.resource_type] || item.resource_type} ·{' '}
                    {uploader?.full_name || 'Classmate'} ·{' '}
                    {new Date(item.created_at).toLocaleDateString()}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {item.storage_mode === 'file' && item.file_path ? (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handleDownloadFile(item.file_path!)}
                    >
                      <Download className="w-3.5 h-3.5" strokeWidth={1.5} />
                      <span>Download ({formatSize(item.file_size_bytes)})</span>
                    </Button>
                  ) : item.external_url ? (
                    <a
                      href={item.external_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex h-8 items-center justify-center gap-1.5 rounded-[6px] border border-border bg-background px-3 text-xs font-medium text-foreground transition-colors hover:bg-[var(--marker)]"
                    >
                      <ExternalLink className="w-3.5 h-3.5" strokeWidth={1.5} />
                      <span>Open link</span>
                    </a>
                  ) : null}

                  {canDelete && (
                    <Button
                      size="sm"
                      variant="ghost"
                      className="text-muted-foreground hover:text-[var(--error)]"
                      onClick={() => handleDeleteResource(item)}
                      aria-label="Delete resource"
                    >
                      <Trash2 className="w-3.5 h-3.5" strokeWidth={1.5} />
                    </Button>
                  )}
                </div>
              </div>
            );
          })}
        </GroupedList>
      )}
    </PageShell>
  );
}