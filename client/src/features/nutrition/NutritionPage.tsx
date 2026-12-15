import React, { useMemo, useState } from 'react';
import { Plus, Trash2, Edit3, Search, Utensils } from 'lucide-react';
import { DashboardShell } from '../../components/layout/DashboardShell';
import { useAuth } from '../../stores/AuthContext';
import { Modal } from '../../components/ui/Modal';
import { ConfirmModal } from '../../components/ui/ConfirmModal';
import { useToast } from '../../components/ui/Toast';
import { performOfflineFirstMutation } from '../../offline/sync';
import { calculateNutrientsForGrams, round1 } from '@shared/utils/calculations';
import { MEAL_TYPES, type MealType } from '@shared/constants/index';

export const NutritionPage: React.FC = () => {
  const { user, snapshot, refreshSnapshot } = useAuth();
  const { pushToast } = useToast();

  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().slice(0, 10));
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<any | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<any | null>(null);
  const [saving, setSaving] = useState(false);

  // Add/Edit Meal State
  const [mealType, setMealType] = useState<MealType>('lunch');
  const [foodSearch, setFoodSearch] = useState('');
  const [selectedFood, setSelectedFood] = useState<any | null>(null);
  const [quantityGrams, setQuantityGrams] = useState(150);
  const [notes, setNotes] = useState('');

  const foods = snapshot?.foods || [];
  const mealsForDate = useMemo(
    () => (snapshot?.mealLogs || []).filter((m) => m.date === selectedDate),
    [snapshot, selectedDate]
  );

  const totals = useMemo(() => {
    return mealsForDate.reduce(
      (acc, m) => ({
        calories: acc.calories + (m.nutrients?.calories || 0),
        protein: round1(acc.protein + (m.nutrients?.protein || 0)),
        carbs: round1(acc.carbs + (m.nutrients?.carbs || 0)),
        fat: round1(acc.fat + (m.nutrients?.fat || 0)),
        fiber: round1(acc.fiber + (m.nutrients?.fiber || 0)),
      }),
      { calories: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 }
    );
  }, [mealsForDate]);

  const matchingFoods = useMemo(() => {
    const q = foodSearch.trim().toLowerCase();
    if (!q) return foods.slice(0, 15);
    return foods
      .filter(
        (f) =>
          f.name.toLowerCase().includes(q) ||
          f.variant?.toLowerCase().includes(q) ||
          (f.aliases || []).some((a: string) => a.toLowerCase().includes(q))
      )
      .slice(0, 15);
  }, [foods, foodSearch]);

  const openAdd = (defaultType: MealType = 'lunch') => {
    setEditing(null);
    setMealType(defaultType);
    setFoodSearch('');
    const first = foods[0] || null;
    setSelectedFood(first);
    setQuantityGrams(first?.servings?.[0]?.grams || 150);
    setNotes('');
    setFormOpen(true);
  };

  const openEdit = (m: any) => {
    setEditing(m);
    setMealType(m.mealType);
    setSelectedFood({
      _id: m.sourceFoodId,
      name: m.foodSnapshot.name,
      variant: m.foodSnapshot.variant,
      nutrientsPer100g: m.foodSnapshot.basePer100g,
      servings: [{ label: m.foodSnapshot.servingLabel, grams: m.quantityGrams }],
    });
    setQuantityGrams(m.quantityGrams);
    setNotes(m.notes || '');
    setFormOpen(true);
  };

  const previewNutrients = selectedFood
    ? calculateNutrientsForGrams(selectedFood.nutrientsPer100g, quantityGrams)
    : { calories: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !selectedFood) return;
    setSaving(true);
    try {
      const recentIds: string[] = JSON.parse(localStorage.getItem('ft_recent_foods') || '[]');
      if (selectedFood._id) {
        const nextRecent = [
          selectedFood._id,
          ...recentIds.filter((id) => id !== selectedFood._id),
        ].slice(0, 10);
        localStorage.setItem('ft_recent_foods', JSON.stringify(nextRecent));
      }

      const payload = {
        date: selectedDate,
        mealType,
        sourceFoodId: selectedFood._id,
        foodSnapshot: {
          name: selectedFood.name,
          variant: selectedFood.variant || 'Standard',
          servingLabel: `${quantityGrams}g`,
          basePer100g: selectedFood.nutrientsPer100g,
        },
        quantityGrams: Number(quantityGrams),
        servingsCount: 1,
        notes: notes.trim(),
      };

      const res = await performOfflineFirstMutation({
        userId: user.id,
        entityType: 'mealLog',
        action: editing ? 'update' : 'create',
        entityId: editing?._id,
        version: editing?.version || 1,
        payload,
      });

      await refreshSnapshot();
      setFormOpen(false);
      pushToast(
        res.queuedOffline
          ? 'Meal saved offline (Pending Sync).'
          : `${selectedFood.name} (${previewNutrients.calories} kcal) saved!`
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!user || !deleteTarget) return;
    setSaving(true);
    try {
      await performOfflineFirstMutation({
        userId: user.id,
        entityType: 'mealLog',
        action: 'delete',
        entityId: deleteTarget._id,
        version: deleteTarget.version || 1,
      });
      await refreshSnapshot();
      setDeleteTarget(null);
      pushToast('Meal entry deleted.', 'info');
    } finally {
      setSaving(false);
    }
  };

  const calTarget = user?.profile?.dailyCalorieTarget || 2100;

  return (
    <DashboardShell title="Nutrition & Food Log">
      <div className="space-y-5">
        {/* Date & Summary Bar */}
        <div className="ft-card p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <label htmlFor="meal-date" className="text-xs font-semibold text-[#9BB3A4]">
              Viewing Date:
            </label>
            <input
              id="meal-date"
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="ft-input w-full sm:w-44"
            />
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
            <div className="px-3 py-2 rounded-xl bg-[#0D1712] border border-[#233B2E]">
              <div className="text-[11px] text-[#9BB3A4]">Calories</div>
              <div className="font-bold text-sm text-[#34D399]">
                {totals.calories} / {calTarget}
              </div>
            </div>
            <div className="px-3 py-2 rounded-xl bg-[#0D1712] border border-[#233B2E]">
              <div className="text-[11px] text-[#9BB3A4]">Protein</div>
              <div className="font-bold text-sm">{totals.protein} g</div>
            </div>
            <div className="px-3 py-2 rounded-xl bg-[#0D1712] border border-[#233B2E]">
              <div className="text-[11px] text-[#9BB3A4]">Carbs</div>
              <div className="font-bold text-sm">{totals.carbs} g</div>
            </div>
            <div className="px-3 py-2 rounded-xl bg-[#0D1712] border border-[#233B2E]">
              <div className="text-[11px] text-[#9BB3A4]">Fat / Fiber</div>
              <div className="font-bold text-sm">
                {totals.fat}g / {totals.fiber}g
              </div>
            </div>
          </div>

          <button type="button" onClick={() => openAdd('lunch')} className="ft-btn-primary">
            <Plus className="w-4 h-4" /> Log Food
          </button>
        </div>

        {/* Meal Sections */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {MEAL_TYPES.map((type) => {
            const list = mealsForDate.filter((m) => m.mealType === type);
            const subCals = list.reduce((s, m) => s + (m.nutrients?.calories || 0), 0);
            return (
              <div key={type} className="ft-card p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="font-bold text-base capitalize">{type}</h3>
                    <p className="text-xs text-[#9BB3A4]">{subCals} kcal</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => openAdd(type)}
                    className="ft-btn-secondary text-xs px-3 min-h-[38px]"
                  >
                    <Plus className="w-3.5 h-3.5 text-[#34D399]" /> Add
                  </button>
                </div>

                {list.length === 0 ? (
                  <p className="text-xs text-[#9BB3A4] py-2">No items logged for {type}.</p>
                ) : (
                  <div className="space-y-2">
                    {list.map((m) => (
                      <div
                        key={m._id}
                        className="p-3 rounded-xl bg-[#0D1712] border border-[#233B2E] flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-semibold truncate">
                            {m.foodSnapshot.name}{' '}
                            <span className="text-[#9BB3A4] font-normal">
                              ({m.foodSnapshot.variant})
                            </span>
                          </div>
                          <div className="text-[11px] text-[#9BB3A4] mt-0.5">
                            {m.quantityGrams}g • {m.nutrients.calories} kcal • P:{m.nutrients.protein}g
                            C:{m.nutrients.carbs}g F:{m.nutrients.fat}g
                          </div>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => openEdit(m)}
                            className="min-w-[36px] min-h-[36px] rounded-lg bg-[#14231B] flex items-center justify-center text-[#9BB3A4] hover:text-white"
                            aria-label="Edit meal"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(m)}
                            className="min-w-[36px] min-h-[36px] rounded-lg bg-[#14231B] flex items-center justify-center text-red-400 hover:text-red-300"
                            aria-label="Delete meal"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Add / Edit Meal Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? 'Edit Meal Entry' : 'Log Food (Auto Nutrient Calculation)'}
        subtitle="Nutrients scale directly from verified per-100g catalog values"
        maxWidthClass="max-w-xl"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-[#9BB3A4] mb-1">Meal Type</label>
              <select
                value={mealType}
                onChange={(e) => setMealType(e.target.value as MealType)}
                className="ft-input capitalize"
              >
                {MEAL_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs text-[#9BB3A4] mb-1">Quantity (grams / ml)</label>
              <input
                type="number"
                min={1}
                max={5000}
                value={quantityGrams}
                onChange={(e) => setQuantityGrams(Number(e.target.value))}
                className="ft-input"
                required
              />
            </div>
          </div>

          {!editing && (
            <div className="space-y-2">
              <div className="relative">
                <Search className="w-4 h-4 text-[#9BB3A4] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={foodSearch}
                  onChange={(e) => setFoodSearch(e.target.value)}
                  placeholder="Search biryani, roti, anda, nihari, chai..."
                  className="ft-input pl-10"
                />
              </div>
              <div className="max-h-44 overflow-y-auto space-y-1.5 pr-1">
                {matchingFoods.map((f) => (
                  <button
                    key={f._id}
                    type="button"
                    onClick={() => {
                      setSelectedFood(f);
                      setQuantityGrams(f.servings?.[0]?.grams || 100);
                    }}
                    className={`w-full text-left p-2.5 rounded-xl border text-xs transition flex items-center justify-between ${
                      selectedFood?._id === f._id
                        ? 'bg-[#1A2C22] border-[#34D399]'
                        : 'bg-[#0D1712] border-[#233B2E] hover:bg-[#14231B]'
                    }`}
                  >
                    <div>
                      <span className="font-semibold">{f.name}</span>{' '}
                      <span className="text-[#9BB3A4]">({f.variant})</span>
                    </div>
                    <span className="text-[#34D399]">{f.nutrientsPer100g.calories} kcal/100g</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {selectedFood?.servings?.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {selectedFood.servings.map((s: any, i: number) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => setQuantityGrams(s.grams)}
                  className="px-2.5 py-1.5 rounded-lg bg-[#0D1712] border border-[#233B2E] hover:border-[#2E9D63] text-xs text-[#9BB3A4] hover:text-white"
                >
                  {s.label}
                </button>
              ))}
            </div>
          )}

          {/* Live Calculated Preview */}
          {selectedFood && (
            <div className="p-4 rounded-xl bg-[#0D1712] border border-[#2E9D63]/40 space-y-2">
              <div className="text-xs font-semibold text-[#34D399] flex items-center gap-1.5">
                <Utensils className="w-3.5 h-3.5" />
                Auto-Calculated: {selectedFood.name} ({quantityGrams}g)
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center text-xs">
                <div>
                  <div className="font-bold text-base text-[#34D399]">{previewNutrients.calories}</div>
                  <div className="text-[#9BB3A4]">kcal</div>
                </div>
                <div>
                  <div className="font-bold text-base">{previewNutrients.protein}g</div>
                  <div className="text-[#9BB3A4]">Protein</div>
                </div>
                <div>
                  <div className="font-bold text-base">{previewNutrients.carbs}g</div>
                  <div className="text-[#9BB3A4]">Carbs</div>
                </div>
                <div>
                  <div className="font-bold text-base">{previewNutrients.fat}g</div>
                  <div className="text-[#9BB3A4]">Fat</div>
                </div>
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs text-[#9BB3A4] mb-1">Optional Notes</label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Homemade with minimal oil"
              className="ft-input"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setFormOpen(false)} className="ft-btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={saving || !selectedFood} className="ft-btn-primary">
              {saving ? 'Saving...' : 'Save Meal'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmModal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Delete Meal Entry"
        recordName={deleteTarget?.foodSnapshot?.name || ''}
        consequence="This removes this meal entry from your daily calorie and macro totals."
        loading={saving}
      />
    </DashboardShell>
  );
};
