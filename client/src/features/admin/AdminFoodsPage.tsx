import React, { useEffect, useState } from 'react';
import { Plus, Search, Edit3, Archive, Upload } from 'lucide-react';
import { DashboardShell } from '../../components/layout/DashboardShell';
import { apiFetch } from '../../services/api';
import { Modal } from '../../components/ui/Modal';
import { ConfirmModal } from '../../components/ui/ConfirmModal';
import { useToast } from '../../components/ui/Toast';
import { FOOD_CATEGORIES } from '@shared/constants/index';

export const AdminFoodsPage: React.FC = () => {
  const { pushToast } = useToast();
  const [foods, setFoods] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [editing, setEditing] = useState<any | null>(null);
  const [archiveTarget, setArchiveTarget] = useState<any | null>(null);
  const [saving, setSaving] = useState(false);

  // Dish Form State
  const [name, setName] = useState('');
  const [variant, setVariant] = useState('Standard');
  const [aliasesText, setAliasesText] = useState('');
  const [category, setCategory] = useState<string>('Pakistani Main');
  const [cuisine, setCuisine] = useState<'Pakistani' | 'International' | 'Fusion'>('Pakistani');
  const [calories, setCalories] = useState(180);
  const [protein, setProtein] = useState(10);
  const [carbs, setCarbs] = useState(18);
  const [fat, setFat] = useState(7);
  const [fiber, setFiber] = useState(1.5);
  const [servingLabel, setServingLabel] = useState('1 plate (220g)');
  const [servingGrams, setServingGrams] = useState(220);
  const [importJson, setImportJson] = useState('');

  const load = async () => {
    const params = new URLSearchParams();
    if (search.trim()) params.set('search', search.trim());
    const res = await apiFetch<{ foods: any[] }>(`/admin/foods?${params.toString()}`);
    setFoods(res.foods || []);
  };

  useEffect(() => {
    load();
  }, []);

  const openAdd = () => {
    setEditing(null);
    setName('');
    setVariant('Standard');
    setAliasesText('');
    setCategory('Pakistani Main');
    setCuisine('Pakistani');
    setCalories(180);
    setProtein(10);
    setCarbs(18);
    setFat(7);
    setFiber(1.5);
    setServingLabel('1 plate (220g)');
    setServingGrams(220);
    setFormOpen(true);
  };

  const openEdit = (f: any) => {
    setEditing(f);
    setName(f.name);
    setVariant(f.variant);
    setAliasesText((f.aliases || []).join(', '));
    setCategory(f.category);
    setCuisine(f.cuisine);
    setCalories(f.nutrientsPer100g.calories);
    setProtein(f.nutrientsPer100g.protein);
    setCarbs(f.nutrientsPer100g.carbs);
    setFat(f.nutrientsPer100g.fat);
    setFiber(f.nutrientsPer100g.fiber || 0);
    setServingLabel(f.servings?.[0]?.label || '100g');
    setServingGrams(f.servings?.[0]?.grams || 100);
    setFormOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        name: name.trim(),
        variant: variant.trim(),
        aliases: aliasesText
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        category,
        cuisine,
        nutrientsPer100g: {
          calories: Number(calories),
          protein: Number(protein),
          carbs: Number(carbs),
          fat: Number(fat),
          fiber: Number(fiber),
        },
        servings: [
          { label: servingLabel.trim(), grams: Number(servingGrams) },
          { label: '100g', grams: 100 },
        ],
        status: 'active',
      };
      if (editing) {
        await apiFetch(`/admin/foods/${editing._id}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
        pushToast(`Updated "${name}"!`);
      } else {
        await apiFetch('/admin/foods', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        pushToast(`Added dish "${name}" to Food Database!`);
      }
      setFormOpen(false);
      load();
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Save failed.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleArchive = async () => {
    if (!archiveTarget) return;
    setSaving(true);
    try {
      await apiFetch(`/admin/foods/${archiveTarget._id}`, { method: 'DELETE' });
      setArchiveTarget(null);
      pushToast('Dish archived.', 'info');
      load();
    } finally {
      setSaving(false);
    }
  };

  const handleBulkImport = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const parsed = JSON.parse(importJson);
      const res = await apiFetch<{ inserted: number; skippedDuplicates: number }>('/admin/foods/import', {
        method: 'POST',
        body: JSON.stringify({ items: Array.isArray(parsed) ? parsed : [parsed] }),
      });
      pushToast(
        `Imported ${res.inserted} dish(es); skipped ${res.skippedDuplicates} duplicate(s).`
      );
      setImportOpen(false);
      setImportJson('');
      load();
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Invalid JSON format.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <DashboardShell title="Food & Dishes Database (Admin)" isAdmin>
      <div className="space-y-5">
        <div className="ft-card p-4 flex flex-col md:flex-row gap-3 justify-between">
          <div className="flex flex-col sm:flex-row gap-2 flex-1">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-[#9BB3A4] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && load()}
                placeholder="Search dishes, aliases, variants..."
                className="ft-input pl-10"
              />
            </div>
            <button type="button" onClick={load} className="ft-btn-secondary">
              Filter
            </button>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => setImportOpen(true)} className="ft-btn-secondary text-xs">
              <Upload className="w-4 h-4 text-[#34D399]" /> Bulk JSON Import
            </button>
            <button type="button" onClick={openAdd} className="ft-btn-primary text-xs">
              <Plus className="w-4 h-4" /> Add New Dish
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {foods.map((f) => (
            <div key={f._id} className="ft-card p-4 space-y-2.5">
              <div className="flex justify-between items-start gap-2">
                <div>
                  <div className="font-bold text-sm">{f.name}</div>
                  <div className="text-xs text-[#9BB3A4]">
                    {f.variant} • {f.cuisine} • {f.category}
                  </div>
                </div>
                <span
                  className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                    f.status === 'active'
                      ? 'bg-[#2E9D63]/20 text-[#34D399]'
                      : 'bg-red-500/20 text-red-200'
                  }`}
                >
                  {f.status}
                </span>
              </div>
              <div className="text-xs text-[#F4F7F5] bg-[#0D1712] p-2.5 rounded-xl border border-[#233B2E]">
                Per 100g: <strong>{f.nutrientsPer100g.calories} kcal</strong> • P:{f.nutrientsPer100g.protein}g
                • C:{f.nutrientsPer100g.carbs}g • F:{f.nutrientsPer100g.fat}g
              </div>
              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => openEdit(f)}
                  className="ft-btn-secondary text-xs px-3 min-h-[36px]"
                >
                  <Edit3 className="w-3.5 h-3.5" /> Edit
                </button>
                {f.status === 'active' && (
                  <button
                    type="button"
                    onClick={() => setArchiveTarget(f)}
                    className="ft-btn-danger text-xs px-3 min-h-[36px]"
                  >
                    <Archive className="w-3.5 h-3.5" /> Archive
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Add / Edit Dish Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? 'Edit Dish in Food Database' : 'Add New Pakistani / Global Dish'}
        subtitle="Duplicate name + variant checks prevent accidental duplicate entries"
        maxWidthClass="max-w-xl"
      >
        <form onSubmit={handleSave} className="space-y-3.5">
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-[#9BB3A4] mb-1">Dish Name</label>
              <input value={name} onChange={(e) => setName(e.target.value)} className="ft-input" required />
            </div>
            <div>
              <label className="block text-xs text-[#9BB3A4] mb-1">Variant</label>
              <input value={variant} onChange={(e) => setVariant(e.target.value)} className="ft-input" required />
            </div>
            <div>
              <label className="block text-xs text-[#9BB3A4] mb-1">Category</label>
              <select value={category} onChange={(e) => setCategory(e.target.value)} className="ft-input">
                {FOOD_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs text-[#9BB3A4] mb-1">Cuisine</label>
              <select value={cuisine} onChange={(e) => setCuisine(e.target.value as any)} className="ft-input">
                <option value="Pakistani">Pakistani</option>
                <option value="International">International</option>
                <option value="Fusion">Fusion</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs text-[#9BB3A4] mb-1">Aliases / Roman Urdu Search Terms</label>
            <input
              value={aliasesText}
              onChange={(e) => setAliasesText(e.target.value)}
              placeholder="biryani, murghi biryani, chawal"
              className="ft-input"
            />
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
            <div>
              <label className="block text-[10px] text-[#9BB3A4]">kcal/100g</label>
              <input type="number" value={calories} onChange={(e) => setCalories(Number(e.target.value))} className="ft-input text-xs" />
            </div>
            <div>
              <label className="block text-[10px] text-[#9BB3A4]">Protein</label>
              <input type="number" step="0.1" value={protein} onChange={(e) => setProtein(Number(e.target.value))} className="ft-input text-xs" />
            </div>
            <div>
              <label className="block text-[10px] text-[#9BB3A4]">Carbs</label>
              <input type="number" step="0.1" value={carbs} onChange={(e) => setCarbs(Number(e.target.value))} className="ft-input text-xs" />
            </div>
            <div>
              <label className="block text-[10px] text-[#9BB3A4]">Fat</label>
              <input type="number" step="0.1" value={fat} onChange={(e) => setFat(Number(e.target.value))} className="ft-input text-xs" />
            </div>
            <div>
              <label className="block text-[10px] text-[#9BB3A4]">Fiber</label>
              <input type="number" step="0.1" value={fiber} onChange={(e) => setFiber(Number(e.target.value))} className="ft-input text-xs" />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-[#9BB3A4] mb-1">Primary Serving Label</label>
              <input value={servingLabel} onChange={(e) => setServingLabel(e.target.value)} className="ft-input" required />
            </div>
            <div>
              <label className="block text-xs text-[#9BB3A4] mb-1">Serving Grams</label>
              <input type="number" value={servingGrams} onChange={(e) => setServingGrams(Number(e.target.value))} className="ft-input" required />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setFormOpen(false)} className="ft-btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="ft-btn-primary">
              {saving ? 'Saving...' : 'Save Dish'}
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        title="Bulk Import Dishes (Duplicate Checked)"
      >
        <form onSubmit={handleBulkImport} className="space-y-3">
          <p className="text-xs text-[#9BB3A4]">
            Paste a JSON array of dish objects matching the FoodItem schema. Existing name+variant entries
            are automatically skipped.
          </p>
          <textarea
            rows={7}
            value={importJson}
            onChange={(e) => setImportJson(e.target.value)}
            placeholder='[{"name":"Paya","variant":"Beef","category":"Pakistani Main","cuisine":"Pakistani","nutrientsPer100g":{"calories":195,"protein":14,"carbs":2,"fat":14,"fiber":0},"servings":[{"label":"1 bowl (200g)","grams":200}]}]'
            className="ft-input font-mono text-xs"
            required
          />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setImportOpen(false)} className="ft-btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="ft-btn-primary">
              Import Dataset
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmModal
        open={Boolean(archiveTarget)}
        onClose={() => setArchiveTarget(null)}
        onConfirm={handleArchive}
        title="Archive Dish"
        recordName={`${archiveTarget?.name} (${archiveTarget?.variant})`}
        consequence="Hides this dish from new user searches while preserving past historical meal snapshots."
        confirmLabel="Archive Dish"
        loading={saving}
      />
    </DashboardShell>
  );
};
