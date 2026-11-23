'use client';

import { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';
import { ThemeToggle } from '@/components/theme-toggle';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { ArrowLeft, UserCog, Users } from 'lucide-react';

export default function ProfilePage() {
  const supabase = createClient();

  const [userId, setUserId] = useState<string | null>(null);
  const [email, setEmail] = useState('');
  const [studentId, setStudentId] = useState('');
  const [role, setRole] = useState('');
  const [sectionLabel, setSectionLabel] = useState('');

  const [fullName, setFullName] = useState('');
  const [bio, setBio] = useState('');
  const [skills, setSkills] = useState('');
  const [githubUrl, setGithubUrl] = useState('');
  const [linkedinUrl, setLinkedinUrl] = useState('');

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [newEmail, setNewEmail] = useState('');
  const [savingEmail, setSavingEmail] = useState(false);

  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [message, setMessage] = useState<{ type: 'error' | 'success'; text: string } | null>(null);
  const [loading, setLoading] = useState(true);

  const loadProfile = useCallback(async () => {
    setLoading(true);
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;
    setUserId(user.id);

    const { data: prof } = await supabase
      .from('profiles')
      .select(
        'email, student_id, full_name, role, bio, skills, github_url, linkedin_url, sections(batch_number, section_name, current_semester)'
      )
      .eq('id', user.id)
      .single();

    if (prof) {
      setEmail(prof.email);
      setStudentId(prof.student_id);
      setRole(prof.role);
      setFullName(prof.full_name || '');
      setBio(prof.bio || '');
      setSkills(prof.skills || '');
      setGithubUrl(prof.github_url || '');
      setLinkedinUrl(prof.linkedin_url || '');

      const sec = Array.isArray(prof.sections) ? prof.sections[0] : prof.sections;
      if (sec) {
        setSectionLabel(
          `Batch ${sec.batch_number} — Section ${sec.section_name} (Semester ${sec.current_semester})`
        );
      }
    }
    setLoading(false);
  }, [supabase]);

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage(null);
    if (!userId) return;

    setSavingProfile(true);
    const { error } = await supabase
      .from('profiles')
      .update({
        full_name: fullName.trim(),
        bio: bio.trim() || null,
        skills: skills.trim() || null,
        github_url: githubUrl.trim() || null,
        linkedin_url: linkedinUrl.trim() || null,
      })
      .eq('id', userId);
    setSavingProfile(false);

    if (error) {
      setMessage({ type: 'error', text: error.message });
      return;
    }

    setMessage({ type: 'success', text: 'Profile updated successfully!' });
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage(null);

    if (newPassword.length < 8) {
      setMessage({ type: 'error', text: 'New password must be at least 8 characters.' });
      return;
    }
    if (newPassword !== confirmPassword) {
      setMessage({ type: 'error', text: 'Passwords do not match.' });
      return;
    }

    setSavingPassword(true);
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    setSavingPassword(false);

    if (error) {
      setMessage({ type: 'error', text: error.message });
      return;
    }

    setNewPassword('');
    setConfirmPassword('');
    setMessage({ type: 'success', text: 'Password updated successfully!' });
  };

  const handleUpdateEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage(null);
    const cleanNewEmail = newEmail.trim().toLowerCase();

    if (!cleanNewEmail.endsWith('@bscse.puc.ac.bd')) {
      setMessage({
        type: 'error',
        text: 'Please enter a valid @bscse.puc.ac.bd institutional email address.',
      });
      return;
    }

    setSavingEmail(true);
    const { error } = await supabase.auth.updateUser({ email: cleanNewEmail });
    if (!error && userId) {
      await supabase.from('profiles').update({ email: cleanNewEmail }).eq('id', userId);
    }
    setSavingEmail(false);

    if (error) {
      setMessage({ type: 'error', text: error.message });
      return;
    }

    setNewEmail('');
    setMessage({
      type: 'success',
      text: 'Confirmation link sent to your new @bscse.puc.ac.bd inbox! Click it to complete the email update.',
    });
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-background text-foreground p-6 text-sm text-muted-foreground">
        Loading profile...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="sticky top-0 z-20 border-b border-border bg-card/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-3 px-4 sm:px-6 py-3.5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-2xs">
              <UserCog className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-base sm:text-lg font-bold tracking-tight leading-none">
                My Profile &amp; Account
              </h1>
              <p className="text-xs text-muted-foreground mt-1">
                {sectionLabel || 'PUC CSE Student'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Link
              href="/directory"
              className="inline-flex h-9 items-center justify-center gap-1.5 rounded-md bg-secondary px-3.5 text-sm font-medium text-secondary-foreground shadow-2xs transition hover:bg-secondary/80"
            >
              <Users className="h-4 w-4" />
              <span className="hidden sm:inline">Directory</span>
            </Link>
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

      <main className="mx-auto max-w-3xl px-4 sm:px-6 py-7 space-y-6">
        {message && (
          <Alert variant={message.type === 'error' ? 'destructive' : 'default'}>
            <AlertDescription>{message.text}</AlertDescription>
          </Alert>
        )}

        {/* Academic Identity (Read-only) */}
        <Card className="border-border bg-card shadow-2xs">
          <CardHeader>
            <div className="flex items-center justify-between gap-2">
              <CardTitle className="text-base">University Record</CardTitle>
              <Badge className="uppercase">{role}</Badge>
            </div>
            <CardDescription>
              Your Student ID, email, and section are verified by your CR or System Admin.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid sm:grid-cols-2 gap-4 text-sm">
            <div className="rounded-lg bg-muted/60 p-3">
              <p className="text-xs text-muted-foreground">Student ID</p>
              <p className="mt-1 font-mono font-medium text-foreground">{studentId}</p>
            </div>
            <div className="rounded-lg bg-muted/60 p-3">
              <p className="text-xs text-muted-foreground">University Email</p>
              <p className="mt-1 font-mono font-medium text-foreground break-all">{email}</p>
            </div>
          </CardContent>
          {email.endsWith('@gmail.com') && (
            <CardContent className="pt-0 border-t border-border/70 mt-4">
              <form onSubmit={handleUpdateEmail} className="space-y-2 pt-4">
                <Label htmlFor="upgradeEmail" className="text-xs font-medium">
                  Received your official university email? Upgrade to @bscse.puc.ac.bd:
                </Label>
                <div className="flex flex-wrap gap-2">
                  <Input
                    id="upgradeEmail"
                    type="email"
                    placeholder="yourname@bscse.puc.ac.bd"
                    value={newEmail}
                    onChange={(e) => setNewEmail(e.target.value)}
                    className="max-w-sm"
                    required
                  />
                  <Button type="submit" size="sm" disabled={savingEmail}>
                    {savingEmail ? 'Sending...' : 'Link University Email'}
                  </Button>
                </div>
              </form>
            </CardContent>
          )}
        </Card>

        {/* Editable Profile Info */}
        <Card className="border-border bg-card shadow-2xs">
          <CardHeader>
            <CardTitle className="text-base">Community Profile</CardTitle>
            <CardDescription>
              Visible to approved classmates in your section directory and forum threads.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSaveProfile} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="fullName">Full Name</Label>
                <Input
                  id="fullName"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="bio">Short Bio (Optional)</Label>
                <Input
                  id="bio"
                  placeholder="e.g. 2nd Year CSE student interested in backend & algorithms"
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="skills">Skills &amp; Interests (Comma-separated)</Label>
                <Input
                  id="skills"
                  placeholder="e.g. C++, Python, React, Competitive Programming"
                  value={skills}
                  onChange={(e) => setSkills(e.target.value)}
                />
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="github">GitHub Profile URL (Optional)</Label>
                  <Input
                    id="github"
                    type="url"
                    placeholder="https://github.com/username"
                    value={githubUrl}
                    onChange={(e) => setGithubUrl(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="linkedin">LinkedIn Profile URL (Optional)</Label>
                  <Input
                    id="linkedin"
                    type="url"
                    placeholder="https://linkedin.com/in/username"
                    value={linkedinUrl}
                    onChange={(e) => setLinkedinUrl(e.target.value)}
                  />
                </div>
              </div>

              <Button type="submit" disabled={savingProfile}>
                {savingProfile ? 'Saving...' : 'Save Profile'}
              </Button>
            </form>
          </CardContent>
        </Card>

        {/* Change Password */}
        <Card className="border-border bg-card shadow-2xs">
          <CardHeader>
            <CardTitle className="text-base">Change Password</CardTitle>
            <CardDescription>Update your account password (minimum 8 characters).</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleChangePassword} className="space-y-4">
              <div className="grid sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="newPass">New Password</Label>
                  <Input
                    id="newPass"
                    type="password"
                    minLength={8}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="confirmPass">Confirm New Password</Label>
                  <Input
                    id="confirmPass"
                    type="password"
                    minLength={8}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    required
                  />
                </div>
              </div>
              <Button type="submit" variant="secondary" disabled={savingPassword}>
                {savingPassword ? 'Updating...' : 'Update Password'}
              </Button>
            </form>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}