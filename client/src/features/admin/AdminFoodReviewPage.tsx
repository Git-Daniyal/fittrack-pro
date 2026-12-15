import React, { useEffect, useState } from 'react';
import { CheckCircle2, XCircle } from 'lucide-react';
import { DashboardShell } from '../../components/layout/DashboardShell';
import { apiFetch } from '../../services/api';
import { Modal } from '../../components/ui/Modal';
import { useToast } from '../../components/ui/Toast';

export const AdminFoodReviewPage: React.FC = () => {
  const { pushToast } = useToast();
  const [submissions, setSubmissions] = useState<any[]>([]);
  const [filter, setFilter] = useState('pending');
  const [reviewTarget, setReviewTarget] = useState<{ item: any; decision: 'approved' | 'rejected' } | null>(null);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);

  const load = async () => {
    const res = await apiFetch<{ submissions: any[] }>(`/admin/food-submissions?status=${filter}`);
    setSubmissions(res.submissions || []);
  };

  useEffect(() => {
    load();
  }, [filter]);

  const handleReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reviewTarget || !reason.trim()) return;
    setBusy(true);
    try {
      await apiFetch(`/admin/food-submissions/${reviewTarget.item._id}/review`, {
        method: 'POST',
        body: JSON.stringify({ decision: reviewTarget.decision, reason: reason.trim() }),
      });
      pushToast(
        reviewTarget.decision === 'approved'
          ? `Approved "${reviewTarget.item.dishName}" and published to Food Database!`
          : `Rejected "${reviewTarget.item.dishName}" and notified submitter.`
      );
      setReviewTarget(null);
      setReason('');
      load();
    } finally {
      setBusy(false);
    }
  };

  return (
    <DashboardShell title="Custom Dish Approvals" isAdmin>
      <div className="space-y-4">
        <div className="flex flex-wrap gap-2">
          {['pending', 'approved', 'rejected', 'all'].map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setFilter(st)}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold capitalize border ${
                filter === st
                  ? 'bg-[#2E9D63] border-[#34D399] text-white'
                  : 'bg-[#14231B] border-[#233B2E] text-[#9BB3A4]'
              }`}
            >
              {st}
            </button>
          ))}
        </div>

        {submissions.length === 0 ? (
          <div className="ft-card p-8 text-center text-sm text-[#9BB3A4]">
            No {filter} custom food submissions found.
          </div>
        ) : (
          <div className="grid md:grid-cols-2 gap-4">
            {submissions.map((s) => (
              <div key={s._id} className="ft-card p-5 space-y-3">
                <div className="flex justify-between items-start gap-2">
                  <div>
                    <h3 className="font-bold text-base">
                      {s.dishName} <span className="text-xs text-[#9BB3A4]">({s.variant})</span>
                    </h3>
                    <p className="text-xs text-[#9BB3A4]">
                      Submitted by @{s.userId?.username || 'user'} • {s.cuisine} • {s.category}
                    </p>
                  </div>
                  <span className="px-2 py-0.5 rounded bg-[#1A2C22] text-xs capitalize text-[#34D399]">
                    {s.reviewStatus}
                  </span>
                </div>

                <div className="text-xs text-[#F4F7F5] bg-[#0D1712] p-3 rounded-xl border border-[#233B2E] space-y-1">
                  <div>
                    <strong>Ingredients:</strong> {(s.ingredients || []).join(', ')}
                  </div>
                  <div>
                    <strong>Proposed per 100g:</strong> {s.proposedNutrientsPer100g.calories} kcal • P:
                    {s.proposedNutrientsPer100g.protein}g • C:{s.proposedNutrientsPer100g.carbs}g • F:
                    {s.proposedNutrientsPer100g.fat}g
                  </div>
                  <div>
                    <strong>Serving:</strong> {s.servingLabel} ({s.servingGrams}g)
                  </div>
                </div>

                {s.reviewStatus === 'pending' ? (
                  <div className="flex flex-wrap gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setReviewTarget({ item: s, decision: 'approved' });
                        setReason('Verified macro values and serving weights.');
                      }}
                      className="ft-btn-primary flex-1 text-xs"
                    >
                      <CheckCircle2 className="w-4 h-4" /> Approve &amp; Publish
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setReviewTarget({ item: s, decision: 'rejected' });
                        setReason('');
                      }}
                      className="ft-btn-danger flex-1 text-xs"
                    >
                      <XCircle className="w-4 h-4" /> Reject
                    </button>
                  </div>
                ) : (
                  s.adminReview?.reason && (
                    <p className="text-xs text-[#9BB3A4]">Review note: {s.adminReview.reason}</p>
                  )
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      <Modal
        open={Boolean(reviewTarget)}
        onClose={() => setReviewTarget(null)}
        title={
          reviewTarget?.decision === 'approved'
            ? `Approve Dish: ${reviewTarget.item.dishName}`
            : `Reject Dish: ${reviewTarget?.item.dishName}`
        }
      >
        <form onSubmit={handleReview} className="space-y-3">
          <p className="text-xs text-[#9BB3A4]">
            {reviewTarget?.decision === 'approved'
              ? 'Approving creates an official active Food Database entry and notifies the submitter.'
              : 'Please provide a clear reason for rejection so the user can adjust and resubmit.'}
          </p>
          <div>
            <label className="block text-xs text-[#9BB3A4] mb-1">Admin Review Reason</label>
            <textarea
              rows={3}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Explain approval verification or rejection reason..."
              className="ft-input"
              required
            />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setReviewTarget(null)} className="ft-btn-secondary">
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy}
              className={reviewTarget?.decision === 'approved' ? 'ft-btn-primary' : 'ft-btn-danger'}
            >
              Confirm {reviewTarget?.decision}
            </button>
          </div>
        </form>
      </Modal>
    </DashboardShell>
  );
};
