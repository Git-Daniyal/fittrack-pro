import React, { useEffect, useState } from 'react';
import { Bot, Send, X, Sparkles, WifiOff, Check, Trash2 } from 'lucide-react';
import { useAuth } from '../../stores/AuthContext';
import { apiFetch } from '../../services/api';
import { performOfflineFirstMutation } from '../../offline/sync';
import { useToast } from '../ui/Toast';
import { calculateBMI, calculateNutrientsForGrams } from '@shared/utils/calculations';

interface ChatMsg {
  role: 'user' | 'assistant';
  text: string;
  mode?: 'offline_rules' | 'online_adapter';
  dataCard?: {
    title: string;
    metrics: Array<{ label: string; value: string }>;
    disclaimer?: string;
  };
  proposedMeal?: {
    mealType: 'breakfast' | 'lunch' | 'dinner' | 'snacks';
    items: Array<{
      foodId: string;
      name: string;
      variant: string;
      servingLabel: string;
      quantityGrams: number;
      servingsCount: number;
      basePer100g: any;
      computedNutrients: any;
    }>;
    totalCalories: number;
    note: string;
  };
}

const SUGGESTED_PROMPTS = [
  'How are my calories today?',
  'Log 2 boiled eggs and 1 roti',
  'Check my BMI and weight trend',
  'Are my goals on a realistic pace?',
];

export const AICoachWidget: React.FC = () => {
  const { user, isOnline, snapshot, refreshSnapshot } = useAuth();
  const { pushToast } = useToast();
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [style, setStyle] = useState<'adaptive' | 'concise' | 'detailed'>('adaptive');
  const [typing, setTyping] = useState(false);
  const [messages, setMessages] = useState<ChatMsg[]>([]);

  useEffect(() => {
    if (!open || !user || !isOnline) return;
    apiFetch<{ messages: ChatMsg[] }>('/ai/history')
      .then((res) => {
        if (res.messages?.length) setMessages(res.messages);
      })
      .catch(() => {});
  }, [open, user, isOnline]);

  if (!user || user.role !== 'user') return null;

  const runOfflineLocalCoach = (msgText: string): ChatMsg => {
    const today = new Date().toISOString().slice(0, 10);
    const lower = msgText.toLowerCase();
    const meals = (snapshot?.mealLogs || []).filter((m) => m.date === today);
    const todayCals = meals.reduce((s, m) => s + (m.nutrients?.calories || 0), 0);
    const target = user.profile?.dailyCalorieTarget || 2100;

    if (lower.includes('egg') || lower.includes('roti') || lower.includes('biryani')) {
      const foods = snapshot?.foods || [];
      const match = foods.find((f) =>
        lower.split(/\s+/).some((w) => w.length > 3 && f.name.toLowerCase().includes(w))
      );
      if (match) {
        const s = match.servings?.[0] || { label: '100g', grams: 100 };
        const calc = calculateNutrientsForGrams(match.nutrientsPer100g, s.grams);
        return {
          role: 'assistant',
          mode: 'offline_rules',
          text: `Offline catalog match: ${match.name} (${s.label}) = ${calc.calories} kcal, ${calc.protein}g protein.`,
          proposedMeal: {
            mealType: 'lunch',
            items: [
              {
                foodId: match._id,
                name: match.name,
                variant: match.variant,
                servingLabel: s.label,
                quantityGrams: s.grams,
                servingsCount: 1,
                basePer100g: match.nutrientsPer100g,
                computedNutrients: calc,
              },
            ],
            totalCalories: calc.calories,
            note: 'Calculated offline from cached Food Database.',
          },
        };
      }
    }

    if (lower.includes('bmi') || lower.includes('weight')) {
      const w = snapshot?.progressEntries?.[0]?.weightKg || user.profile?.weightKg || 70;
      const h = user.profile?.heightCm || 170;
      const bmi = calculateBMI(w, h);
      return {
        role: 'assistant',
        mode: 'offline_rules',
        text: `Offline estimate: Latest weight ${w} kg, screening BMI ${bmi.bmi} (${bmi.category}). ${bmi.disclaimer}`,
      };
    }

    return {
      role: 'assistant',
      mode: 'offline_rules',
      text: `Offline Coach Snapshot (${today}): ${todayCals} / ${target} kcal logged across ${meals.length} meal(s), plus ${snapshot?.workouts?.length || 0} cached workouts. Reconnect for full server history sync.`,
    };
  };

  const sendMessage = async (textOverride?: string) => {
    const text = (textOverride ?? input).trim();
    if (!text || typing) return;
    setInput('');
    setMessages((prev) => [...prev, { role: 'user', text }]);
    setTyping(true);

    try {
      if (!isOnline) {
        await new Promise((r) => setTimeout(r, 350));
        setMessages((prev) => [...prev, runOfflineLocalCoach(text)]);
        return;
      }

      const res = await apiFetch<{ reply: ChatMsg }>('/ai/chat', {
        method: 'POST',
        body: JSON.stringify({ message: text, style }),
      });
      setMessages((prev) => [...prev, res.reply]);
    } catch {
      setMessages((prev) => [...prev, runOfflineLocalCoach(text)]);
    } finally {
      setTyping(false);
    }
  };

  const confirmProposedMeal = async (meal: NonNullable<ChatMsg['proposedMeal']>) => {
    const today = new Date().toISOString().slice(0, 10);
    for (const item of meal.items) {
      await performOfflineFirstMutation({
        userId: user.id,
        entityType: 'mealLog',
        action: 'create',
        payload: {
          date: today,
          mealType: meal.mealType,
          sourceFoodId: item.foodId,
          foodSnapshot: {
            name: item.name,
            variant: item.variant,
            servingLabel: item.servingLabel,
            basePer100g: item.basePer100g,
          },
          quantityGrams: item.quantityGrams,
          servingsCount: item.servingsCount,
          notes: 'Confirmed via AI Coach preview',
        },
      });
    }
    await refreshSnapshot();
    pushToast(`Logged ${meal.items.length} verified item(s) (${meal.totalCalories} kcal)!`);
  };

  return (
    <>
      {/* Floating AI Coach Trigger */}
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="fixed bottom-20 lg:bottom-6 right-4 sm:right-6 z-40 h-14 px-4 rounded-full bg-[#2E9D63] hover:bg-[#34D399] hover:text-[#08120D] text-white font-semibold shadow-2xl border border-[#34D399]/50 flex items-center gap-2 transition"
        aria-label="Open AI Fitness Coach"
      >
        <Bot className="w-5 h-5" />
        <span className="hidden sm:inline text-sm">AI Coach</span>
      </button>

      {open && (
        <div className="fixed inset-0 sm:inset-auto sm:bottom-6 sm:right-6 z-50 w-full sm:w-[410px] h-[100dvh] sm:h-[600px] bg-[#14231B] border border-[#284435] sm:rounded-[20px] shadow-2xl flex flex-col overflow-hidden">
          <div className="px-4 py-3 bg-[#101D16] border-b border-[#233B2E] flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="w-9 h-9 rounded-xl bg-[#2E9D63]/20 border border-[#34D399]/40 flex items-center justify-center">
                <Sparkles className="w-4 h-4 text-[#34D399]" />
              </div>
              <div>
                <div className="text-sm font-bold flex items-center gap-2">
                  AI Fitness Coach
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-semibold ${
                      isOnline
                        ? 'bg-[#2E9D63]/20 text-[#34D399]'
                        : 'bg-amber-500/20 text-amber-200'
                    }`}
                  >
                    {isOnline ? 'Online Ready' : 'Offline Rules'}
                  </span>
                </div>
                <p className="text-[11px] text-[#9BB3A4]">Data-grounded • Estimates only</p>
              </div>
            </div>
            <div className="flex items-center gap-1">
              {isOnline && messages.length > 0 && (
                <button
                  type="button"
                  onClick={async () => {
                    await apiFetch('/ai/history', { method: 'DELETE' }).catch(() => {});
                    setMessages([]);
                  }}
                  className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg hover:bg-[#1A2C22] text-[#9BB3A4]"
                  title="Clear history"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl bg-[#1A2C22] text-[#9BB3A4] hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Style Toggle */}
          <div className="px-4 py-2 border-b border-[#233B2E] flex items-center justify-between text-[11px] bg-[#0D1712]/60">
            <span className="text-[#9BB3A4]">Reply depth:</span>
            <div className="flex gap-1">
              {(['adaptive', 'concise', 'detailed'] as const).map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setStyle(s)}
                  className={`px-2 py-1 rounded-lg capitalize ${
                    style === s ? 'bg-[#2E9D63] text-white font-semibold' : 'text-[#9BB3A4]'
                  }`}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto p-4 space-y-3">
            {messages.length === 0 && (
              <div className="space-y-3">
                <div className="p-3.5 rounded-xl bg-[#0D1712] border border-[#233B2E] text-xs text-[#9BB3A4]">
                  Ask me about today&apos;s calories, natural-language meals (e.g. &ldquo;2 boiled eggs and 1
                  roti&rdquo;), BMI/body-fat estimates, workout plans, or goal pace safety.
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {SUGGESTED_PROMPTS.map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => sendMessage(p)}
                      className="text-left text-xs px-3 py-1.5 rounded-xl bg-[#1A2C22] hover:bg-[#233B2E] border border-[#284435] text-[#F4F7F5]"
                    >
                      {p}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {messages.map((m, idx) => (
              <div key={idx} className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}>
                <div
                  className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed whitespace-pre-line ${
                    m.role === 'user'
                      ? 'bg-[#2E9D63] text-white'
                      : 'bg-[#0D1712] border border-[#233B2E] text-[#F4F7F5]'
                  }`}
                >
                  {m.text}
                </div>

                {m.dataCard && (
                  <div className="mt-2 w-[88%] p-3 rounded-xl bg-[#1A2C22] border border-[#2E9D63]/30 space-y-2 text-xs">
                    <div className="font-semibold text-[#34D399]">{m.dataCard.title}</div>
                    <div className="grid grid-cols-2 gap-1.5">
                      {m.dataCard.metrics.map((met, i) => (
                        <div key={i} className="p-2 rounded-lg bg-[#0D1712]">
                          <div className="text-[10px] text-[#9BB3A4]">{met.label}</div>
                          <div className="font-semibold">{met.value}</div>
                        </div>
                      ))}
                    </div>
                    {m.dataCard.disclaimer && (
                      <p className="text-[10px] text-[#9BB3A4] italic">{m.dataCard.disclaimer}</p>
                    )}
                  </div>
                )}

                {m.proposedMeal && (
                  <div className="mt-2 w-[88%] p-3 rounded-xl bg-[#12261C] border border-[#34D399]/50 space-y-2 text-xs">
                    <div className="font-semibold text-[#34D399]">
                      Confirm Meal ({m.proposedMeal.totalCalories} kcal • {m.proposedMeal.mealType})
                    </div>
                    {m.proposedMeal.items.map((it, i) => (
                      <div key={i} className="text-[11px] text-[#F4F7F5]">
                        • {it.name} ({it.quantityGrams}g) = {it.computedNutrients.calories} kcal
                      </div>
                    ))}
                    <p className="text-[10px] text-[#9BB3A4]">{m.proposedMeal.note}</p>
                    <button
                      type="button"
                      onClick={() => confirmProposedMeal(m.proposedMeal!)}
                      className="ft-btn-primary w-full text-xs min-h-[38px]"
                    >
                      <Check className="w-3.5 h-3.5" /> Confirm & Log Meal
                    </button>
                  </div>
                )}
              </div>
            ))}

            {typing && (
              <div className="text-xs text-[#34D399] animate-pulse flex items-center gap-1.5">
                {!isOnline && <WifiOff className="w-3.5 h-3.5" />}
                Checking your food log &amp; fitness records…
              </div>
            )}
          </div>

          {/* Input */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage();
            }}
            className="p-3 border-t border-[#233B2E] bg-[#101D16] flex items-center gap-2"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask FitTrack Coach..."
              className="ft-input flex-1 text-xs"
            />
            <button type="submit" disabled={typing || !input.trim()} className="ft-btn-primary px-3.5">
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      )}
    </>
  );
};
