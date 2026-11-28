import React, { useState, useRef } from 'react';
import {
  X,
  Bug,
  Image as ImageIcon,
  Check,
  Loader2,
  Trash2,
} from 'lucide-react';
import { FeedbackCategory, User } from '../../types';
import { storage } from '../../services/storageService';
import { compressImageToWebP, uploadImageToStorage } from '../../utils/imageUtils';
import { getPlatform } from '../../utils/platform';

interface Props {
  isOpen: boolean;
  user: User;
  currentRoute: string;
  onClose: () => void;
  onSubmitted: (ticketId: string) => void;
}

export const FeedbackModal: React.FC<Props> = ({
  isOpen,
  user,
  currentRoute,
  onClose,
  onSubmitted,
}) => {
  const [category, setCategory] = useState<FeedbackCategory>('bug');
  const [message, setMessage] = useState('');
  const [screenshotPreview, setScreenshotPreview] = useState<string | null>(null);
  const [screenshotBlob, setScreenshotBlob] = useState<Blob | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  if (!isOpen) return null;

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const comp = await compressImageToWebP(file, 1400, 0.82);
    setScreenshotPreview(comp.dataUrl);
    setScreenshotBlob(comp.blob);
    e.target.value = '';
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!message.trim()) return;
    setErrorMsg(null);
    setIsSubmitting(true);

    try {
      let screenshotUrl: string | null = null;
      let screenshotStoragePath: string | null = null;

      if (screenshotBlob && screenshotPreview) {
        const path = `users/${user.uid}/feedback/fb_${Date.now()}.webp`;
        const up = await uploadImageToStorage(screenshotBlob, path, screenshotPreview);
        screenshotUrl = up.downloadUrl;
        screenshotStoragePath = up.storagePath;
      }

      const appVersion = import.meta.env.VITE_APP_VERSION || '2.3.0';
      const viewport =
        typeof window !== 'undefined'
          ? `${window.innerWidth}x${window.innerHeight}`
          : 'unknown';

      const ticket = await storage.submitFeedbackTicket({
        userId: user.uid,
        username: user.username || user.displayNameLower,
        userEmail: user.email,
        category,
        message: message.trim().slice(0, 1000),
        screenshotUrl,
        screenshotStoragePath,
        appVersion,
        platform: getPlatform(),
        viewport,
        currentRoute,
      });

      setMessage('');
      setScreenshotPreview(null);
      setScreenshotBlob(null);
      onSubmitted(ticket.ticketId);
      onClose();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to submit feedback right now.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Help and Report a Bug"
      className="fixed inset-0 z-[65] flex items-center justify-center bg-black/70 backdrop-blur-sm safe-modal overflow-y-auto"
    >
      <div className="w-full max-w-lg bg-[#FAF7F2] rounded-3xl shadow-2xl border border-[#C5A059]/40 overflow-hidden my-auto">
        <div className="px-5 py-4 bg-[#3C2F2F] text-white flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#B84A34] flex items-center justify-center">
              <Bug className="w-5 h-5 text-white" />
            </div>
            <div>
              <h3 className="font-serif font-bold text-base sm:text-lg">
                Help & Report a Bug
              </h3>
              <p className="text-[11px] text-[#F3DFB0]">
                Direct submission to the MEFE engineering & moderation team
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-w-[40px] min-h-[40px] rounded-full flex items-center justify-center text-white/80 hover:bg-white/10 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {errorMsg && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold">
              {errorMsg}
            </div>
          )}

          <div>
            <label className="text-xs font-bold text-[#3C2F2F] block mb-1.5">Category</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as FeedbackCategory)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#D8CFC4] bg-white"
            >
              <option value="bug">Bug / Technical Issue</option>
              <option value="feature_request">Feature Suggestion</option>
              <option value="account">Account & Billing Help</option>
              <option value="other">Other Feedback</option>
            </select>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs font-bold text-[#3C2F2F]">Details *</label>
              <span className="text-[11px] text-[#6B5E58]">{message.length} / 1000</span>
            </div>
            <textarea
              required
              rows={4}
              maxLength={1000}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Tell us what happened, which screen you were on, and what you expected..."
              className="w-full p-3.5 rounded-xl border border-[#D8CFC4] bg-white"
            />
          </div>

          {/* Optional Screenshot */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#3C2F2F]">
                Screenshot (Optional)
              </span>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-[#D8CFC4] hover:border-[#3C2F2F] text-xs font-bold text-[#3C2F2F] cursor-pointer"
              >
                <ImageIcon className="w-3.5 h-3.5 text-[#B84A34]" />
                <span>{screenshotPreview ? 'Replace Screenshot' : 'Attach Screenshot'}</span>
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handleFileChange}
              />
            </div>

            {screenshotPreview && (
              <div className="flex items-center justify-between p-2.5 rounded-xl bg-white border border-[#EAE2D8]">
                <img
                  src={screenshotPreview}
                  alt="Attached screenshot"
                  className="w-14 h-14 rounded-lg object-cover border border-[#D8CFC4]"
                />
                <button
                  type="button"
                  onClick={() => {
                    setScreenshotPreview(null);
                    setScreenshotBlob(null);
                  }}
                  className="inline-flex items-center gap-1 text-xs font-bold text-rose-700 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" /> Remove
                </button>
              </div>
            )}
          </div>

          <div className="p-3 rounded-xl bg-[#F3EDE3] text-[11px] text-[#6B5E58]">
            Diagnostics included automatically: v{import.meta.env.VITE_APP_VERSION || '2.0.0'} •{' '}
            {getPlatform()} • {currentRoute}
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl border border-[#D8CFC4] text-xs font-bold text-[#3C2F2F] cursor-pointer min-h-[44px]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting || !message.trim()}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#B84A34] hover:bg-[#9C3C29] text-white text-xs font-bold cursor-pointer min-h-[44px] disabled:opacity-50"
            >
              {isSubmitting ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Check className="w-4 h-4" />
              )}
              <span>Submit Ticket</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
