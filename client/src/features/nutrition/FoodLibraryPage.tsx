import React, { useEffect, useMemo, useState } from 'react';
import { Search, Star, PlusCircle, Clock } from 'lucide-react';
import { DashboardShell } from '../../components/layout/DashboardShell';
import { useAuth } from '../../stores/AuthContext';
import { Modal } from '../../components/ui/Modal';
import { useToast } from '../../components/ui/Toast';
import { apiFetch } from '../../services/api';
import { FOOD_CATEGORIES } from '@shared/constants/index';

export const FoodLibraryPage: React.FC = () => {
  const { snapshot, isOnline } = useAuth();
  const { pushToast } = useToast();

  const [search, setSearch] = useState('');
  const [cuisine, setCuisine] = useState('all');
  const [category, setCategory] = useState('all');
  const [favorites, setFavorites] = useState<string[]>(() =>
    JSON.parse(localStorage.getItem('ft_fav_foods') || '[]')
  );
  const [recentIds] = useState<string[]>(() =>
    JSON.parse(localStorage.getItem('ft_recent_foods') || '[]')
  );
  const [mySubmissions, setMySubmissions] = useState<any[]>([]);
  const [submitOpen, setSubmitOpen] = useState(false);

  // Custom Food Submission Form
  const [dishName, setDishName] = useState('');
  const [variant, setVariant] = useState('Homemade');
  const [subCategory, setSubCategory] = useState<string>('Pakistani Main');
  const [subCuisine, setSubCuisine] = useState<'Pakistani' | 'International' | 'Fusion'>('Pakistani');
  const [ingredientsText, setIngredientsText] = useState('');
  const [servingLabel, setServingLabel] = useState('1 bowl (180g)');
  const [servingGrams, setServingGrams] = useState(180);
  const [calories, setCalories] = useState(180);
  const [protein, setProtein] = useState(10);
  const [carbs, setCarbs] = useState(18);
  const [fat, setFat] = useState(7);
  const [fiber, setFiber] = useState(2);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!isOnline) return;
    apiFetch<{ submissions: any[] }>('/food-submissions/mine')
      .then((res) => setMySubmissions(res.submissions || []))
      .catch(() => {});
  }, [isOnline]);

  const toggleFav = (id: string) => {
    const next = favorites.includes(id)
      ? favorites.filter((f) => f !== id)
      : [...favorites, id];
    setFavorites(next);
    localStorage.setItem('ft_fav_foods', JSON.stringify(next));
  };

  const foods = snapshot?.foods || [];
  const filtered = useMemo(() => {
    return foods.filter((f) => {
      if (cuisine !== 'all' && f.cuisine !== cuisine) return false;
      if (category !== 'all' && f.category !== category) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        const hit =
          f.name.toLowerCase().includes(q) ||
          f.variant?.toLowerCase().includes(q) ||
          (f.aliases || []).some((a: string) => a.toLowerCase().includes(q));
        if (!hit) return false;
      }
      return true;
    });
  }, [foods, cuisine, category, search]);

  const handleSubmitCustom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isOnline) {
      pushToast('Submitting new custom dishes requires an internet connection.', 'error');
      return;
    }
    setSubmitting(true);
    try {
      const res = await apiFetch<{ submission: any }>('/food-submissions', {
        method: 'POST',
        body: JSON.stringify({
          dishName,
          variant,
          category: subCategory,
          cuisine: subCuisine,
          ingredients: ingredientsText
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean),
          servingLabel,
          servingGrams: Number(servingGrams),
          proposedNutrientsPer100g: {
            calories: Number(calories),
            protein: Number(protein),
            carbs: Number(carbs),
            fat: Number(fat),
            fiber: Number(fiber),
          },
        }),
      });
      setMySubmissions((prev) => [res.submission, ...prev]);
      setSubmitOpen(false);
      setDishName('');
      setIngredientsText('');
      pushToast('Custom dish submitted for Admin approval!');
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Submission failed.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <DashboardShell title="Pakistani & International Food Database">
      <div className="space-y-5">
        <div className="ft-card p-4 flex flex-col lg:flex-row gap-3 justify-between">
          <div className="grid sm:grid-cols-3 gap-2.5 flex-1">
            <div className="relative">
              <Search className="w-4 h-4 text-[#9BB3A4] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search dish or Roman Urdu alias..."
                className="ft-input pl-10"
              />
            </div>
            <select value={cuisine} onChange={(e) => setCuisine(e.target.value)} className="ft-input">
              <option value="all">All Cuisines</option>
              <option value="Pakistani">Pakistani</option>
              <option value="International">International</option>
            </select>
            <select value={category} onChange={(e) => setCategory(e.target.value)} className="ft-input">
              <option value="all">All Categories</option>
              {FOOD_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <button type="button" onClick={() => setSubmitOpen(true)} className="ft-btn-primary">
            <PlusCircle className="w-4 h-4" /> Submit Custom Dish
          </button>
        </div>

        {/* Favorites & Recents */}
        {(favorites.length > 0 || recentIds.length > 0) && (
          <div className="ft-card p-4 flex flex-wrap gap-2 items-center text-xs">
            <span className="font-semibold text-[#34D399] flex items-center gap-1">
              <Star className="w-3.5 h-3.5" /> Favorites ({favorites.length})
            </span>
            <span className="text-[#9BB3A4] flex items-center gap-1 ml-3">
              <Clock className="w-3.5 h-3.5" /> Recent ({recentIds.length})
            </span>
          </div>
        )}

        {/* Food Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((f) => {
            const isFav = favorites.includes(f._id);
            return (
              <div key={f._id} className="ft-card p-4 space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-bold text-sm">{f.name}</div>
                    <div className="text-xs text-[#9BB3A4]">
                      {f.variant} • {f.cuisine}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => toggleFav(f._id)}
                    aria-label="Toggle favorite food"
                    className={`min-w-[36px] min-h-[36px] rounded-lg flex items-center justify-center ${
                      isFav ? 'text-amber-300 bg-amber-500/15' : 'text-[#9BB3A4] bg-[#0D1712]'
                    }`}
                  >
                    <Star className="w-4 h-4" fill={isFav ? 'currentColor' : 'none'} />
                  </button>
                </div>

                <div className="grid grid-cols-4 gap-1.5 text-center text-[11px] p-2.5 rounded-xl bg-[#0D1712] border border-[#233B2E]">
                  <div>
                    <div className="font-bold text-[#34D399]">{f.nutrientsPer100g.calories}</div>
                    <div className="text-[#9BB3A4]">kcal/100g</div>
                  </div>
                  <div>
                    <div className="font-bold">{f.nutrientsPer100g.protein}g</div>
                    <div className="text-[#9BB3A4]">Prot</div>
                  </div>
                  <div>
                    <div className="font-bold">{f.nutrientsPer100g.carbs}g</div>
                    <div className="text-[#9BB3A4]">Carbs</div>
                  </div>
                  <div>
                    <div className="font-bold">{f.nutrientsPer100g.fat}g</div>
                    <div className="text-[#9BB3A4]">Fat</div>
                  </div>
                </div>

                <div className="text-[11px] text-[#9BB3A4]">
                  Servings: {(f.servings || []).map((s: any) => s.label).join(' • ')}
                </div>
              </div>
            );
          })}
        </div>

        {/* My Custom Food Submissions */}
        {mySubmissions.length > 0 && (
          <div className="ft-card p-5 space-y-3">
            <h3 className="text-sm font-bold">My Submitted Custom Dishes</h3>
            <div className="space-y-2">
              {mySubmissions.map((s) => (
                <div
                  key={s._id}
                  className="p-3 rounded-xl bg-[#0D1712] border border-[#233B2E] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                >
                  <div>
                    <span className="font-semibold">{s.dishName}</span> ({s.variant}) —{' '}
                    {s.proposedNutrientsPer100g.calories} kcal/100g
                    {s.adminReview?.reason && (
                      <div className="text-[#9BB3A4] mt-0.5">Admin note: {s.adminReview.reason}</div>
                    )}
                  </div>
                  <span
                    className={`px-2.5 py-1 rounded-lg font-semibold capitalize ${
                      s.reviewStatus === 'approved'
                        ? 'bg-[#2E9D63]/20 text-[#34D399]'
                        : s.reviewStatus === 'rejected'
                        ? 'bg-red-500/20 text-red-300'
                        : 'bg-amber-500/20 text-amber-200'
                    }`}
                  >
                    {s.reviewStatus}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Submit Custom Dish Modal */}
      <Modal
        open={submitOpen}
        onClose={() => setSubmitOpen(false)}
        title="Submit Custom Dish for Admin Review"
        subtitle="Verified submissions are added to the official FitTrack Food Database"
        maxWidthClass="max-w-xl"
      >
        <form onSubmit={handleSubmitCustom} className="space-y-3.5">
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-[#9BB3A4] mb-1">Dish Name</label>
              <input
                type="text"
                value={dishName}
                onChange={(e) => setDishName(e.target.value)}
                placeholder="e.g. Chapli Kabab"
                className="ft-input"
                required
              />
            </div>
            <div>
              <label className="block text-xs text-[#9BB3A4] mb-1">Variant / Prep Style</label>
              <input
                type="text"
                value={variant}
                onChange={(e) => setVariant(e.target.value)}
                className="ft-input"
                required
              />
            </div>
            <div>
              <label className="block text-xs text-[#9BB3A4] mb-1">Category</label>
              <select
                value={subCategory}
                onChange={(e) => setSubCategory(e.target.value)}
                className="ft-input"
              >
                {FOOD_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs text-[#9BB3A4] mb-1">Cuisine</label>
              <select
                value={subCuisine}
                onChange={(e) => setSubCuisine(e.target.value as any)}
                className="ft-input"
              >
                <option value="Pakistani">Pakistani</option>
                <option value="International">International</option>
                <option value="Fusion">Fusion</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs text-[#9BB3A4] mb-1">Ingredients (comma separated)</label>
            <input
              type="text"
              value={ingredientsText}
              onChange={(e) => setIngredientsText(e.target.value)}
              placeholder="Minced chicken, coriander, tomato, spices"
              className="ft-input"
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-[#9BB3A4] mb-1">Default Serving Label</label>
              <input
                type="text"
                value={servingLabel}
                onChange={(e) => setServingLabel(e.target.value)}
                className="ft-input"
                required
              />
            </div>
            <div>
              <label className="block text-xs text-[#9BB3A4] mb-1">Serving Grams</label>
              <input
                type="number"
                min={5}
                value={servingGrams}
                onChange={(e) => setServingGrams(Number(e.target.value))}
                className="ft-input"
                required
              />
            </div>
          </div>

          <div>
            <p className="text-xs font-semibold text-[#34D399] mb-1.5">Proposed Values per 100g</p>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              <div>
                <label className="block text-[10px] text-[#9BB3A4]">kcal</label>
                <input
                  type="number"
                  min={0}
                  value={calories}
                  onChange={(e) => setCalories(Number(e.target.value))}
                  className="ft-input text-xs"
                />
              </div>
              <div>
                <label className="block text-[10px] text-[#9BB3A4]">Prot (g)</label>
                <input
                  type="number"
                  min={0}
                  step={0.1}
                  value={protein}
                  onChange={(e) => setProtein(Number(e.target.value))}
                  className="ft-input text-xs"
                />
              </div>
              <div>
                <label className="block text-[10px] text-[#9BB3A4]">Carbs (g)</label>
                <input
                  type="number"
                  min={0}
                  step={0.1}
                  value={carbs}
                  onChange={(e) => setCarbs(Number(e.target.value))}
                  className="ft-input text-xs"
                />
              </div>
              <div>
                <label className="block text-[10px] text-[#9BB3A4]">Fat (g)</label>
                <input
                  type="number"
                  min={0}
                  step={0.1}
                  value={fat}
                  onChange={(e) => setFat(Number(e.target.value))}
                  className="ft-input text-xs"
                />
              </div>
              <div>
                <label className="block text-[10px] text-[#9BB3A4]">Fiber (g)</label>
                <input
                  type="number"
                  min={0}
                  step={0.1}
                  value={fiber}
                  onChange={(e) => setFiber(Number(e.target.value))}
                  className="ft-input text-xs"
                />
              </div>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setSubmitOpen(false)} className="ft-btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={submitting} className="ft-btn-primary">
              {submitting ? 'Submitting...' : 'Submit for Approval'}
            </button>
          </div>
        </form>
      </Modal>
    </DashboardShell>
  );
};
