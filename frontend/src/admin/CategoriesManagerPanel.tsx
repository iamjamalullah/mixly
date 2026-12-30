import { Edit3, Plus, Trash2, Upload, X } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import {
  createAdminCategory,
  createAdminSize,
  deleteAdminCategory,
  fetchAdminCategories,
  fetchAdminSizes,
  updateAdminCategory,
  uploadCategoryImage,
} from '../services/api';
import type { CategoryRef } from '../types/hero';

export function CategoriesManagerPanel() {
  const [categories, setCategories] = useState<CategoryRef[]>([]);
  const [sizes, setSizes] = useState<{ id: number; name: string; display_order: number }[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [newName, setNewName] = useState('');
  const [newSlug, setNewSlug] = useState('');
  const [parentId, setParentId] = useState<string>('');
  const [newImageUrl, setNewImageUrl] = useState('');
  const [uploadingNew, setUploadingNew] = useState(false);
  const [newSize, setNewSize] = useState('');

  // Edit category modal state
  const [editingCategory, setEditingCategory] = useState<CategoryRef | null>(null);
  const [editName, setEditName] = useState('');
  const [editSlug, setEditSlug] = useState('');
  const [editParentId, setEditParentId] = useState<string>('');
  const [editImageUrl, setEditImageUrl] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [editSeoTitle, setEditSeoTitle] = useState('');
  const [editMetaDescription, setEditMetaDescription] = useState('');
  const [uploadingEdit, setUploadingEdit] = useState(false);
  const [editActive, setEditActive] = useState(true);
  const [savingEdit, setSavingEdit] = useState(false);

  const loadAll = async () => {
    setLoading(true);
    try {
      const [cats, sz] = await Promise.all([fetchAdminCategories(), fetchAdminSizes()]);
      setCategories(cats);
      setSizes(sz);
      setError(null);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to load categories.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleUploadNewImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingNew(true);
    setError(null);
    try {
      const res = await uploadCategoryImage(file);
      setNewImageUrl(res.url);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to upload category image.');
    } finally {
      setUploadingNew(false);
      e.target.value = '';
    }
  };

  const handleUploadEditImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingEdit(true);
    setError(null);
    try {
      const res = await uploadCategoryImage(file);
      setEditImageUrl(res.url);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to upload category image.');
    } finally {
      setUploadingEdit(false);
      e.target.value = '';
    }
  };

  const handleAddCategory = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    try {
      await createAdminCategory({
        name: newName.trim(),
        slug: newSlug.trim().toLowerCase(),
        parent_id: parentId ? Number(parentId) : null,
        image_url: newImageUrl.trim(),
        display_order: categories.length,
        is_active: true,
      });
      setNewName('');
      setNewSlug('');
      setParentId('');
      setNewImageUrl('');
      setSuccess('Category created.');
      await loadAll();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to create category.');
    }
  };

  const openEditCategory = (cat: CategoryRef) => {
    setEditingCategory(cat);
    setEditName(cat.name);
    setEditSlug(cat.slug);
    setEditParentId(cat.parent_id ? String(cat.parent_id) : '');
    setEditImageUrl(cat.image_url || '');
    setEditDescription(cat.description || '');
    setEditSeoTitle(cat.seo_title || '');
    setEditMetaDescription(cat.meta_description || '');
    setEditActive(cat.is_active !== false);
  };

  const handleSaveEditCategory = async (e: FormEvent) => {
    e.preventDefault();
    if (!editingCategory) return;
    setSavingEdit(true);
    setError(null);
    setSuccess(null);
    try {
      await updateAdminCategory(editingCategory.id, {
        name: editName.trim(),
        slug: editSlug.trim().toLowerCase(),
        parent_id: editParentId ? Number(editParentId) : null,
        image_url: editImageUrl.trim(),
        description: editDescription.trim(),
        seo_title: editSeoTitle.trim(),
        meta_description: editMetaDescription.trim(),
        display_order: editingCategory.display_order ?? 0,
        is_active: editActive,
      });
      setEditingCategory(null);
      setSuccess('Category updated.');
      await loadAll();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to update category.');
    } finally {
      setSavingEdit(false);
    }
  };

  const handleDeleteCategory = async (cat: CategoryRef, isParent: boolean) => {
    const msg = isParent
      ? `Delete top-level category "${cat.name}" and all its subcategories?`
      : `Delete subcategory "${cat.name}"?`;
    if (!window.confirm(msg)) return;
    setError(null);
    setSuccess(null);
    try {
      await deleteAdminCategory(cat.id);
      setSuccess(`Category "${cat.name}" deleted.`);
      await loadAll();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to delete category.');
    }
  };

  const handleAddSize = async (e: FormEvent) => {
    e.preventDefault();
    if (!newSize.trim()) return;
    setError(null);
    try {
      await createAdminSize(newSize.trim());
      setNewSize('');
      setSuccess('Size added.');
      await loadAll();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to add size.');
    }
  };

  const parents = categories.filter((c) => c.parent_id === null);

  return (
    <div className="space-y-8">
      <div>
        <h2 className="font-editorial text-2xl text-white">Categories &amp; Sizes</h2>
        <p className="text-xs text-neutral-400">
          Add, edit, or delete categories with circular storefront pictures, and manage default options
        </p>
      </div>

      {error && (
        <div className="border border-red-500/40 bg-red-500/10 px-4 py-3 text-xs text-red-300">
          {error}
        </div>
      )}
      {success && (
        <div className="border border-[#D3AB34]/40 bg-[#FDF8EC] px-4 py-3 text-xs text-[#7C5C10]">
          {success}
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Categories Tree + Add Form */}
        <div className="space-y-6 lg:col-span-8">
          <form
            onSubmit={handleAddCategory}
            className="space-y-3 border border-neutral-800 bg-neutral-900/40 p-4 text-xs"
          >
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
              <input
                type="text"
                required
                placeholder="Category Name"
                value={newName}
                onChange={(e) => {
                  setNewName(e.target.value);
                  setNewSlug(
                    e.target.value
                      .toLowerCase()
                      .replace(/[^a-z0-9]+/g, '-')
                      .replace(/^-|-$/g, '')
                  );
                }}
                className="border border-neutral-700 bg-neutral-950 px-3 py-2 text-white"
              />
              <input
                type="text"
                required
                placeholder="Slug (e.g. household)"
                value={newSlug}
                onChange={(e) => setNewSlug(e.target.value)}
                className="border border-neutral-700 bg-neutral-950 px-3 py-2 text-white"
              />
              <select
                value={parentId}
                onChange={(e) => setParentId(e.target.value)}
                className="border border-neutral-700 bg-neutral-950 px-3 py-2 text-white"
              >
                <option value="">Top-Level Category</option>
                {parents.map((p) => (
                  <option key={p.id} value={p.id}>
                    Under {p.name}
                  </option>
                ))}
              </select>
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-1.5 bg-white px-4 py-2 font-semibold uppercase tracking-wider text-neutral-950 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" /> Add
              </button>
            </div>

            {/* Category Picture Upload */}
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <label className="inline-flex items-center gap-1.5 border border-neutral-700 bg-neutral-950 px-3 py-1.5 text-neutral-200 hover:border-white cursor-pointer">
                <Upload className="h-3.5 w-3.5" />
                {uploadingNew ? 'Uploading...' : 'Upload Category Picture'}
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={handleUploadNewImage}
                />
              </label>
              {newImageUrl && (
                <div className="flex items-center gap-2">
                  <img
                    src={newImageUrl}
                    alt="Category preview"
                    className="h-10 w-10 rounded-full border border-teal-500 object-cover"
                  />
                  <button
                    type="button"
                    onClick={() => setNewImageUrl('')}
                    className="text-red-400 hover:text-red-300 cursor-pointer"
                  >
                    Remove
                  </button>
                </div>
              )}
            </div>
          </form>

          {loading ? (
            <div className="border border-neutral-800 p-8 text-center text-xs text-neutral-400">
              Loading categories...
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {parents.map((parent) => {
                const subs = categories.filter((c) => c.parent_id === parent.id);
                return (
                  <div key={parent.id} className="border border-neutral-800 bg-neutral-900/40 p-4 space-y-3">
                    <div className="flex items-center justify-between gap-2 border-b border-neutral-800 pb-2">
                      <div className="flex min-w-0 items-center gap-3">
                        {parent.image_url ? (
                          <img
                            src={parent.image_url}
                            alt={parent.name}
                            className="h-11 w-11 shrink-0 rounded-full border-2 border-teal-500 object-cover"
                          />
                        ) : (
                          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-neutral-700 bg-neutral-950 text-xs font-semibold text-neutral-400">
                            {parent.name.slice(0, 2).toUpperCase()}
                          </div>
                        )}
                        <div className="min-w-0">
                          <h3 className="font-editorial text-xl text-white truncate">
                            {parent.name}
                            {parent.is_active === false && (
                              <span className="ml-2 text-[10px] uppercase tracking-wider text-neutral-500">
                                (Hidden)
                              </span>
                            )}
                          </h3>
                          <span className="text-[11px] text-neutral-400">/{parent.slug}</span>
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEditCategory(parent)}
                          aria-label={`Edit ${parent.name}`}
                          className="border border-neutral-700 p-1.5 text-neutral-300 hover:border-white hover:text-white cursor-pointer"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteCategory(parent, true)}
                          aria-label={`Delete ${parent.name}`}
                          className="border border-neutral-700 p-1.5 text-neutral-400 hover:border-red-500 hover:text-red-400 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>

                    <ul className="space-y-1.5 text-xs">
                      {subs.length === 0 ? (
                        <li className="text-[11px] text-neutral-500 italic">No subcategories yet.</li>
                      ) : (
                        subs.map((sub) => (
                          <li
                            key={sub.id}
                            className="flex items-center justify-between gap-2 border border-neutral-800/70 bg-neutral-950/60 px-3 py-2"
                          >
                            <div className="flex min-w-0 items-center gap-2.5">
                              {sub.image_url && (
                                <img
                                  src={sub.image_url}
                                  alt={sub.name}
                                  className="h-7 w-7 shrink-0 rounded-full border border-teal-500 object-cover"
                                />
                              )}
                              <span className="min-w-0 truncate">
                                {sub.name} <span className="text-neutral-500">({sub.slug})</span>
                              </span>
                            </div>
                            <div className="flex shrink-0 items-center gap-2">
                              <button
                                type="button"
                                onClick={() => openEditCategory(sub)}
                                aria-label={`Edit ${sub.name}`}
                                className="text-neutral-400 hover:text-white cursor-pointer"
                              >
                                <Edit3 className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteCategory(sub, false)}
                                aria-label={`Delete ${sub.name}`}
                                className="text-neutral-500 hover:text-red-400 cursor-pointer"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </li>
                        ))
                      )}
                    </ul>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Right: Sizes Manager */}
        <div className="space-y-4 border border-neutral-800 bg-neutral-900/40 p-5 lg:col-span-4">
          <h3 className="font-editorial text-xl text-white">Default Sizes / Options</h3>
          <form onSubmit={handleAddSize} className="flex gap-2 text-xs">
            <input
              type="text"
              required
              placeholder="New Size/Option (e.g. 4XL)"
              value={newSize}
              onChange={(e) => setNewSize(e.target.value)}
              className="min-w-0 flex-1 border border-neutral-700 bg-neutral-950 px-3 py-2 text-white"
            />
            <button
              type="submit"
              className="bg-white px-4 py-2 font-semibold uppercase tracking-wider text-neutral-950 cursor-pointer"
            >
              Add
            </button>
          </form>
          <div className="flex flex-wrap gap-2">
            {sizes.map((s) => (
              <span
                key={s.id}
                className="border border-neutral-700 bg-neutral-950 px-3 py-1.5 text-xs text-neutral-200"
              >
                {s.name}
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* Edit Category Modal */}
      {editingCategory && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md border border-neutral-800 bg-neutral-950 p-6 text-neutral-100">
            <div className="mb-4 flex items-center justify-between border-b border-neutral-800 pb-3">
              <h3 className="font-editorial text-xl text-white">Edit Category</h3>
              <button
                type="button"
                onClick={() => setEditingCategory(null)}
                className="text-neutral-400 hover:text-white cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleSaveEditCategory} className="space-y-4 text-xs">
              <div>
                <label className="mb-1 block uppercase tracking-wider text-neutral-400">Name *</label>
                <input
                  type="text"
                  required
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full border border-neutral-700 bg-neutral-900 px-3 py-2 text-sm text-white"
                />
              </div>
              <div>
                <label className="mb-1 block uppercase tracking-wider text-neutral-400">Slug *</label>
                <input
                  type="text"
                  required
                  value={editSlug}
                  onChange={(e) => setEditSlug(e.target.value)}
                  className="w-full border border-neutral-700 bg-neutral-900 px-3 py-2 text-sm text-white"
                />
              </div>
              <div>
                <label className="mb-1 block uppercase tracking-wider text-neutral-400">Parent Category</label>
                <select
                  value={editParentId}
                  onChange={(e) => setEditParentId(e.target.value)}
                  className="w-full border border-neutral-700 bg-neutral-900 px-3 py-2 text-sm text-white"
                >
                  <option value="">Top-Level Category</option>
                  {parents
                    .filter((p) => p.id !== editingCategory.id)
                    .map((p) => (
                      <option key={p.id} value={p.id}>
                        Under {p.name}
                      </option>
                    ))}
                </select>
              </div>
              <div>
                <label className="mb-1.5 block uppercase tracking-wider text-neutral-400">
                  Category Picture
                </label>
                <div className="flex items-center gap-3">
                  {editImageUrl && (
                    <img
                      src={editImageUrl}
                      alt={editName}
                      className="h-14 w-14 rounded-full border-2 border-teal-500 object-cover"
                    />
                  )}
                  <label className="inline-flex items-center gap-1.5 border border-neutral-700 bg-neutral-900 px-3 py-2 text-neutral-200 hover:border-white cursor-pointer">
                    <Upload className="h-3.5 w-3.5" />
                    {uploadingEdit ? 'Uploading...' : editImageUrl ? 'Replace Picture' : 'Upload Picture'}
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={handleUploadEditImage}
                    />
                  </label>
                  {editImageUrl && (
                    <button
                      type="button"
                      onClick={() => setEditImageUrl('')}
                      className="text-red-400 hover:text-red-300 cursor-pointer"
                    >
                      Remove
                    </button>
                  )}
                </div>
              </div>
              <div>
                <label className="mb-1 block uppercase tracking-wider text-neutral-400">
                  Category Description
                </label>
                <textarea
                  rows={3}
                  value={editDescription}
                  onChange={(e) => setEditDescription(e.target.value)}
                  placeholder="Describe this category for shoppers and search engines..."
                  className="w-full border border-neutral-700 bg-neutral-900 px-3 py-2 text-xs text-white"
                />
              </div>
              <div>
                <label className="mb-1 block uppercase tracking-wider text-neutral-400">
                  SEO Title
                </label>
                <input
                  type="text"
                  maxLength={160}
                  value={editSeoTitle}
                  onChange={(e) => setEditSeoTitle(e.target.value)}
                  placeholder="e.g. Men's Pure Leather Wallets in Pakistan | Mixly Pakistan"
                  className="w-full border border-neutral-700 bg-neutral-900 px-3 py-2 text-xs text-white"
                />
              </div>
              <div>
                <label className="mb-1 block uppercase tracking-wider text-neutral-400">
                  Meta Description
                </label>
                <textarea
                  rows={2}
                  maxLength={320}
                  value={editMetaDescription}
                  onChange={(e) => setEditMetaDescription(e.target.value)}
                  placeholder="150-160 character summary with verified features and COD delivery..."
                  className="w-full border border-neutral-700 bg-neutral-900 px-3 py-2 text-xs text-white"
                />
              </div>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={editActive}
                  onChange={(e) => setEditActive(e.target.checked)}
                  className="accent-white"
                />
                Active (visible on storefront)
              </label>
              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingCategory(null)}
                  className="border border-neutral-700 px-4 py-2 uppercase tracking-wider text-neutral-300 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingEdit}
                  className="bg-white px-5 py-2 font-semibold uppercase tracking-wider text-neutral-950 cursor-pointer"
                >
                  {savingEdit ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
