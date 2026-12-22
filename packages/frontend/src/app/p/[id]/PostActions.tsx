'use client';
import { useToast } from '../../../components/ui/Toast';
import { useTranslation } from '../../../components/TranslationProvider';

import { useState, useEffect } from 'react';
import { ArrowBigUp, Bookmark, Share, Trash2, Edit2, Flag } from 'lucide-react';
import { useCurrentUser } from '../../../lib/hooks';
import { ReportDialog } from '../../../components/ReportDialog';
import { useRouter } from 'next/navigation';
import { fetchWithAuth } from '../../../lib/api/fetcher';

export function PostActions({ 
  postId, 
  initialUpvotes, 
  initialBookmarks,
  authorUsername
}: { 
  postId: string, 
  initialUpvotes: number, 
  initialBookmarks: number,
  authorUsername: string
}) {
  const { toast } = useToast();
  const dict = useTranslation();
  const [upvotes, setUpvotes] = useState(initialUpvotes);
  const [bookmarks, setBookmarks] = useState(initialBookmarks);
  const [hasUpvoted, setHasUpvoted] = useState(false);
  const [hasBookmarked, setHasBookmarked] = useState(false);
  const [loading, setLoading] = useState(false);
  const { user: currentUser } = useCurrentUser();
  const router = useRouter();
  const [reportOpen, setReportOpen] = useState(false);
  const isOwnPost = currentUser && currentUser.username === authorUsername;

  useEffect(() => {
    
    // Check initial interaction status
          const checkInteractions = async () => {
      try {
        const res = await fetchWithAuth(`/api/posts/${postId}/interactions`);
        if (res.ok) {
          const data = await res.json();
          setHasUpvoted(data.upvoted);
          setHasBookmarked(data.bookmarked);
        }
      } catch (error) {
        console.error('Failed to load interactions status:', error);
      }
    };
    checkInteractions();
  }, [postId]);

      const handleUpvote = async () => {
    if (loading) return;
    setLoading(true);
    try {
      const res = await fetchWithAuth(`/api/posts/${postId}/upvote`, {
        method: 'POST',
      });
      if (res.ok) {
        const data = await res.json();
        setHasUpvoted(data.upvoted);
        setUpvotes(prev => data.upvoted ? prev + 1 : prev - 1);
      } else {
        if (res.status === 401) toast(dict.auth?.pleaseLogin || 'Please login to upvote.', 'error');
      }
    } catch (error) {
      console.error('Upvote failed:', error);
    } finally {
      setLoading(false);
    }
  };

      const handleBookmark = async () => {
    if (loading) return;
    setLoading(true);
    try {
      const res = await fetchWithAuth(`/api/posts/${postId}/bookmark`, {
        method: 'POST',
      });
      if (res.ok) {
        const data = await res.json();
        setHasBookmarked(data.bookmarked);
        setBookmarks((prev) => (data.bookmarked ? prev + 1 : Math.max(0, prev - 1)));
      } else {
        if (res.status === 401) toast(dict.auth?.pleaseLogin || 'Please login to bookmark.', 'error');
      }
    } catch (error) {
      console.error('Bookmark failed:', error);
    } finally {
      setLoading(false);
    }
  };

      const handleShare = () => {
    if (navigator.share) {
      navigator.share({
        title: document.title,
        url: window.location.href
      });
    } else {
      navigator.clipboard.writeText(window.location.href);
      toast(dict.common?.linkCopied || 'Link copied to clipboard!', 'success');
    }
  };

      const handleDelete = async () => {
    if (!confirm(dict.post?.confirmDeletePost || 'Are you sure you want to delete this post?')) return;
    if (loading) return;
    setLoading(true);
    try {
      const res = await fetchWithAuth(`/api/posts/${postId}`, {
        method: 'DELETE',
      });
      if (res.ok) {
        toast(dict.post?.postDeletedSuccessfully || 'Post deleted successfully', 'success');
        router.push('/');
      } else {
        const data = await res.json();
        toast(data.error || dict.apiErrors?.ERR_FAILED_TO_DELETE_POST || 'Failed to delete post', 'error');
      }
    } catch (error) {
      console.error('Delete failed:', error);
      toast(dict.apiErrors?.ERR_FAILED_TO_DELETE_POST || 'Failed to delete post', 'error');
    } finally {
      setLoading(false);
    }
  };

  const canDelete = currentUser && (
    currentUser.username === authorUsername ||
    currentUser.role === 'ADMIN' ||
    currentUser.role === 'SUPER_ADMIN' ||
    currentUser.role === 'MODERATOR'
  );

  return (
    <div className="article-actions">
      <div className="flex items-center space-x-6 text-muted">
        <button 
          onClick={handleUpvote}
          title={dict.community.likes}
          aria-pressed={hasUpvoted}
          disabled={loading}
          className={`flex items-center space-x-2 transition-colors hover:text-primary ${hasUpvoted ? 'text-primary' : ''}`}
        >
          <ArrowBigUp className="h-6 w-6" />
          <span className="font-medium">{upvotes}</span>
        </button>
      </div>
      <div className="flex items-center space-x-4 text-muted">
        <button 
          onClick={handleBookmark}
          title={dict.profile.bookmarks}
          aria-pressed={hasBookmarked}
          disabled={loading}
          className={`flex items-center space-x-2 transition-colors hover:text-primary ${hasBookmarked ? 'text-primary fill-primary' : ''}`}
        >
          <Bookmark className="h-5 w-5" />
          <span className="text-sm font-medium">{bookmarks}</span>
        </button>
        <button
          onClick={handleShare}
          title={dict.post?.share || 'Share'}
          className="transition-colors hover:text-foreground"
        >
          <Share className="h-5 w-5" />
        </button>
        {currentUser && !isOwnPost && (
          <button
            onClick={() => setReportOpen(true)}
            className="transition-colors hover:text-red-500"
            title={dict.report?.postTitle || 'Report this post'}
          >
            <Flag className="h-5 w-5" />
          </button>
        )}
        {canDelete && (
          <>
            <button
              onClick={() => router.push(`/p/${postId}/edit`)}
              disabled={loading}
              className="transition-colors hover:text-primary"
              title={dict.post?.editPost || "Edit Post"}
            >
              <Edit2 className="h-5 w-5" />
            </button>
            <button
              onClick={handleDelete}
              disabled={loading}
              className="transition-colors hover:text-red-500"
              title={dict.post?.deletePost || "Delete Post"}
            >
              <Trash2 className="h-5 w-5" />
            </button>
          </>
        )}
      </div>

      {reportOpen && (
        <ReportDialog
          isOpen
          onClose={() => setReportOpen(false)}
          targetType="POST"
          postId={postId}
        />
      )}
    </div>
  );
}
