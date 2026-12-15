import React, { useEffect, useState } from 'react';
import { HelpCircle, Send } from 'lucide-react';
import { DashboardShell } from '../../components/layout/DashboardShell';
import { apiFetch } from '../../services/api';
import { useAuth } from '../../stores/AuthContext';
import { useToast } from '../../components/ui/Toast';

export const SupportPage: React.FC = () => {
  const { isOnline } = useAuth();
  const { pushToast } = useToast();

  const [tickets, setTickets] = useState<any[]>([]);
  const [category, setCategory] = useState('feature');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);

  const load = () => {
    if (!isOnline) return;
    apiFetch<{ tickets: any[] }>('/feedback/mine')
      .then((res) => setTickets(res.tickets || []))
      .catch(() => {});
  };

  useEffect(() => {
    load();
  }, [isOnline]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isOnline) {
      pushToast('Submitting support tickets requires internet.', 'error');
      return;
    }
    setSending(true);
    try {
      await apiFetch('/feedback', {
        method: 'POST',
        body: JSON.stringify({ category, subject, message }),
      });
      setSubject('');
      setMessage('');
      pushToast('Ticket sent to Admin Support!');
      load();
    } finally {
      setSending(false);
    }
  };

  return (
    <DashboardShell title="Help, FAQ & Support Tickets">
      <div className="grid lg:grid-cols-12 gap-5">
        <form onSubmit={handleSubmit} className="lg:col-span-6 ft-card p-5 space-y-3.5">
          <h2 className="text-base font-bold flex items-center gap-2">
            <HelpCircle className="w-4 h-4 text-[#34D399]" /> Contact Support / Request Feature
          </h2>
          <div>
            <label className="block text-xs text-[#9BB3A4] mb-1">Category</label>
            <select value={category} onChange={(e) => setCategory(e.target.value)} className="ft-input">
              <option value="feature">Feature Request</option>
              <option value="food_request">Pakistani/Global Dish Request</option>
              <option value="exercise_3d">3D Exercise Model Request</option>
              <option value="bug">Report Bug / Sync Issue</option>
              <option value="support">Account Support</option>
            </select>
          </div>
          <div>
            <label className="block text-xs text-[#9BB3A4] mb-1">Subject</label>
            <input
              type="text"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Brief summary..."
              className="ft-input"
              required
            />
          </div>
          <div>
            <label className="block text-xs text-[#9BB3A4] mb-1">Message</label>
            <textarea
              rows={4}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Describe your issue or request..."
              className="ft-input"
              required
            />
          </div>
          <button type="submit" disabled={sending} className="ft-btn-primary">
            <Send className="w-4 h-4" /> {sending ? 'Sending...' : 'Submit Ticket'}
          </button>
        </form>

        <div className="lg:col-span-6 ft-card p-5 space-y-3">
          <h2 className="text-base font-bold">My Support &amp; Feedback Status</h2>
          {tickets.length === 0 ? (
            <p className="text-xs text-[#9BB3A4]">No tickets submitted yet.</p>
          ) : (
            <div className="space-y-2.5">
              {tickets.map((t) => (
                <div key={t._id} className="p-3.5 rounded-xl bg-[#0D1712] border border-[#233B2E] space-y-1.5 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-bold">{t.subject}</span>
                    <span className="px-2 py-0.5 rounded bg-[#1A2C22] text-[#34D399] capitalize">
                      {t.status}
                    </span>
                  </div>
                  <p className="text-[#9BB3A4]">{t.message}</p>
                  {t.adminReply && (
                    <div className="p-2.5 rounded-lg bg-[#14231B] border border-[#2E9D63]/30 text-[#F4F7F5]">
                      <strong className="text-[#34D399]">Admin Reply:</strong> {t.adminReply}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </DashboardShell>
  );
};
