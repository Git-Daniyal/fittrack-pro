import React, { useState } from 'react';
import { FileSpreadsheet, Check, Plus } from 'lucide-react';
import { DashboardShell } from '../../components/layout/DashboardShell';
import { useAuth } from '../../stores/AuthContext';
import { apiFetch } from '../../services/api';
import { useToast } from '../../components/ui/Toast';
import { performOfflineFirstMutation } from '../../offline/sync';

export const DietPlansPage: React.FC = () => {
  const { user, snapshot, isOnline, refreshSnapshot } = useAuth();
  const { pushToast } = useToast();
  const [busy, setBusy] = useState<string | null>(null);

  const allPlans = snapshot?.dietPlans || [];
  const personalPlans = allPlans.filter((p) => !p.isTemplate);
  const templates = allPlans.filter((p) => p.isTemplate);

  const adoptPlan = async (planId: string) => {
    if (!isOnline) {
      pushToast('Adopting a new template requires an online connection.', 'info');
      return;
    }
    setBusy(planId);
    try {
      await apiFetch(`/diet-plans/${planId}/adopt`, { method: 'POST' });
      await refreshSnapshot();
      pushToast('Diet plan adopted into your personal workspace!');
    } finally {
      setBusy(null);
    }
  };

  const logMealFromPlan = async (m: any) => {
    if (!user) return;
    const today = new Date().toISOString().slice(0, 10);
    const grams = m.quantityGrams || 100;
    const factor = 100 / grams;
    await performOfflineFirstMutation({
      userId: user.id,
      entityType: 'mealLog',
      action: 'create',
      payload: {
        date: today,
        mealType: m.mealType,
        foodSnapshot: {
          name: m.name,
          variant: 'Diet Plan Portion',
          servingLabel: m.servingLabel,
          basePer100g: {
            calories: Math.round(m.calories * factor),
            protein: Number((m.protein * factor).toFixed(1)),
            carbs: Number((m.carbs * factor).toFixed(1)),
            fat: Number((m.fat * factor).toFixed(1)),
            fiber: 2,
          },
        },
        quantityGrams: grams,
        servingsCount: 1,
      },
    });
    await refreshSnapshot();
    pushToast(`Logged "${m.name}" to today's ${m.mealType}!`);
  };

  return (
    <DashboardShell title="Personalized Diet Plans">
      <div className="space-y-6">
        <div className="ft-card p-4 text-xs text-[#9BB3A4] flex items-center gap-2">
          <FileSpreadsheet className="w-4 h-4 text-[#34D399]" />
          Saved diet plans are cached in IndexedDB for offline reference and quick meal logging.
        </div>

        {personalPlans.length > 0 && (
          <div className="space-y-3">
            <h2 className="text-base font-bold">My Active Diet Plans</h2>
            <div className="grid lg:grid-cols-2 gap-4">
              {personalPlans.map((plan) => (
                <div key={plan._id} className="ft-card p-5 space-y-3 border-[#2E9D63]/40">
                  <div>
                    <h3 className="font-bold text-base">{plan.title}</h3>
                    <p className="text-xs text-[#9BB3A4]">{plan.goal}</p>
                    <p className="text-xs text-[#34D399] mt-1">
                      Target: {plan.targets.calories} kcal • P:{plan.targets.protein}g • C:
                      {plan.targets.carbs}g • F:{plan.targets.fat}g
                    </p>
                  </div>
                  <div className="space-y-2">
                    {(plan.meals || []).map((m: any, i: number) => (
                      <div
                        key={i}
                        className="p-2.5 rounded-xl bg-[#0D1712] border border-[#233B2E] flex items-center justify-between gap-2 text-xs"
                      >
                        <div>
                          <span className="uppercase text-[10px] text-[#34D399] font-semibold mr-1.5">
                            {m.mealType}
                          </span>
                          <span className="font-medium">{m.name}</span>
                          <div className="text-[11px] text-[#9BB3A4]">
                            {m.servingLabel} • {m.calories} kcal ({m.protein}g P)
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => logMealFromPlan(m)}
                          className="ft-btn-secondary text-[11px] px-2.5 min-h-[34px]"
                        >
                          <Plus className="w-3 h-3" /> Log
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="space-y-3">
          <h2 className="text-base font-bold">Curated Pakistani &amp; Fitness Diet Templates</h2>
          <div className="grid lg:grid-cols-2 gap-4">
            {templates.map((tpl) => (
              <div key={tpl._id} className="ft-card p-5 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div>
                    <h3 className="font-bold text-base">{tpl.title}</h3>
                    <p className="text-xs text-[#9BB3A4]">{tpl.goal}</p>
                    <p className="text-xs text-[#34D399] mt-1">
                      {tpl.targets.calories} kcal • P:{tpl.targets.protein}g • C:{tpl.targets.carbs}g
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={busy === tpl._id}
                    onClick={() => adoptPlan(tpl._id)}
                    className="ft-btn-primary text-xs px-3"
                  >
                    <Check className="w-3.5 h-3.5" />
                    {busy === tpl._id ? 'Saving...' : 'Adopt Plan'}
                  </button>
                </div>
                <div className="space-y-1.5">
                  {(tpl.meals || []).map((m: any, i: number) => (
                    <div key={i} className="text-xs text-[#9BB3A4] flex justify-between">
                      <span>
                        <strong className="capitalize text-white">{m.mealType}:</strong> {m.name}
                      </span>
                      <span className="text-[#34D399] shrink-0 ml-2">{m.calories} kcal</span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </DashboardShell>
  );
};
