'use client';

import React, { useState, useEffect } from 'react';
import { User, Shield, Monitor, Bell, Settings, BookOpen } from 'lucide-react';
import Link from 'next/link';
import { ProfileSettings } from '../../../components/ProfileSettings';
import { SecuritySettings } from '../../../components/SecuritySettings';
import { SessionManagement } from '../../../components/SessionManagement';
import { PrivacySettings } from '../../../components/PrivacySettings';
import { EmailNotificationsPanel } from '../../../components/EmailNotificationsPanel';
import { useTranslation } from '../../../components/TranslationProvider';
import { fetchWithAuth } from '../../../lib/api/fetcher';

export default function SettingsPage() {
  const dict = useTranslation();
  const [activeTab, setActiveTab] = useState<'profile' | 'security' | 'sessions' | 'privacy' | 'notifications' | 'journals'>('profile');
  const [role, setRole] = useState<string>('USER');

  useEffect(() => {
    fetchWithAuth('/api/v1/user/profile')
      .then(res => res.json())
      .then(data => {
        if (data.user) {
          setRole(data.user.role);
        }
      })
      .catch(err => console.error('Failed to fetch user role', err));
  }, []);

  return (
    <div className="settings-page">
      <h1 className="text-3xl font-bold text-foreground mb-8">{dict.profile.accountSettings}</h1>
      
      <div className="flex flex-col md:flex-row gap-8">
        {/* Settings Nav */}
        <nav className="settings-nav">
          <button
            aria-pressed={activeTab === 'profile'}
            onClick={() => setActiveTab('profile')}
            className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${activeTab === 'profile' ? 'bg-card text-foreground shadow-sm border border-border/50' : 'text-muted hover:bg-card hover:text-foreground'}`}
          >
            <User className="h-4 w-4" /> {dict.profile.basicProfile}
          </button>

          <button
            aria-pressed={activeTab === 'journals'}
            onClick={() => setActiveTab('journals')}
            className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${activeTab === 'journals' ? 'bg-card text-foreground shadow-sm border border-border/50' : 'text-muted hover:bg-card hover:text-foreground'}`}
          >
            <BookOpen className="h-4 w-4" /> {dict.community.journalCenter}
          </button>
          <button 
            aria-pressed={activeTab === 'security'}
            onClick={() => setActiveTab('security')}
            className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${activeTab === 'security' ? 'bg-card text-foreground shadow-sm border border-border/50' : 'text-muted hover:bg-card hover:text-foreground'}`}
          >
            <Shield className="h-4 w-4" /> {dict.profile.securityPasskeys}
          </button>
          <button
            aria-pressed={activeTab === 'sessions'}
            onClick={() => setActiveTab('sessions')}
            className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${activeTab === 'sessions' ? 'bg-card text-foreground shadow-sm border border-border/50' : 'text-muted hover:bg-card hover:text-foreground'}`}
          >
            <Monitor className="h-4 w-4" /> {dict.profile.activeSessions}
          </button>
          <button
            aria-pressed={activeTab === 'privacy'}
            onClick={() => setActiveTab('privacy')}
            className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${activeTab === 'privacy' ? 'bg-card text-foreground shadow-sm border border-border/50' : 'text-muted hover:bg-card hover:text-foreground'}`}
          >
            <Shield className="h-4 w-4" /> {dict.profile?.privacyOptions || "Privacy & Legal"}
          </button>

          <button
            aria-pressed={activeTab === 'notifications'}
            onClick={() => setActiveTab('notifications')}
            className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${activeTab === 'notifications' ? 'bg-card text-foreground shadow-sm border border-border/50' : 'text-muted hover:bg-card hover:text-foreground'}`}
          >
            <Bell className="h-4 w-4" /> {dict.profile.notificationSettings}
          </button>

          {(role === 'SUPER_ADMIN' || role === 'ADMIN' || role === 'MODERATOR') && (
            <Link 
              href="/admin"
              className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-muted hover:bg-card hover:text-foreground mt-4 border-t border-border pt-4"
            >
              <Settings className="h-4 w-4" /> {dict.profile.adminDashboard}
            </Link>
          )}
        </nav>

        {/* Settings Content Area */}
        <div className="settings-body min-w-0 flex-1">
          {activeTab === 'profile' && <ProfileSettings />}
          {activeTab === 'security' && <SecuritySettings />}
          {activeTab === 'sessions' && <SessionManagement />}
          {activeTab === 'privacy' && <PrivacySettings />}
          {activeTab === 'notifications' && <EmailNotificationsPanel />}
          {activeTab === 'journals' && (
            <div className="rounded-xl border border-border bg-card p-6 space-y-4">
              <h2 className="text-xl font-semibold">{dict.community.journalCenter}</h2>
              <p className="text-sm text-muted">{dict.community.journalBlurb}</p>
              <div className="flex flex-wrap gap-3">
                <Link href="/journals" className="rounded-lg bg-primary px-4 py-2 text-sm text-primary-foreground">{dict.community.journalBrowse}</Link>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
