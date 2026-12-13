import { Check, Plus, Search, Trash2, X } from 'lucide-react';
import { useState } from 'react';
import { createLibraryColor, deleteLibraryColor } from '../services/api';
import type { ColorLibraryItem } from '../types/hero';

interface ColorLibraryModalProps {
  open: boolean;
  library: ColorLibraryItem[];
  selectedColorNames: string[];
  onClose: () => void;
  onSelectColor: (item: ColorLibraryItem) => void;
  onLibraryChange: () => void;
}

export function ColorLibraryModal({
  open,
  library,
  selectedColorNames,
  onClose,
  onSelectColor,
  onLibraryChange,
}: ColorLibraryModalProps) {
  const [search, setSearch] = useState('');
  const [newName, setNewName] = useState('');
  const [newHex, setNewHex] = useState('#0D9488');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const filtered = library.filter(
    (c) =>
      c.name.toLowerCase().includes(search.trim().toLowerCase()) ||
      c.hex.toLowerCase().includes(search.trim().toLowerCase())
  );

  const handleCreate = async () => {
    const trimmed = newName.trim();
    if (!trimmed) return;
    setBusy(true);
    setError(null);
    try {
      const created = await createLibraryColor({ name: trimmed, hex: newHex });
      setNewName('');
      onLibraryChange();
      onSelectColor(created);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to create color.');
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (item: ColorLibraryItem) => {
    setError(null);
    try {
      await deleteLibraryColor(item.id);
      onLibraryChange();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Cannot delete color.');
    }
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/80 p-4 backdrop-blur-xs">
      <div className="flex max-h-[88vh] w-full max-w-3xl flex-col border border-neutral-800 bg-neutral-950 text-neutral-100 shadow-2xl">
        <div className="flex items-center justify-between border-b border-neutral-800 px-5 py-4">
          <div>
            <h3 className="font-editorial text-2xl text-white">Global Visual Color Library</h3>
            <p className="text-[11px] text-neutral-400">
              Click any swatch to add/toggle it on this product, or create a custom color below.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-neutral-400 hover:text-white cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-4 overflow-y-auto p-5 text-xs">
          {error && (
            <div className="border border-red-500/40 bg-red-500/10 px-3 py-2 text-red-300">
              {error}
            </div>
          )}

          {/* Search & Add Custom Color */}
          <div className="grid grid-cols-1 gap-3 border border-neutral-800 bg-neutral-900/40 p-3 sm:grid-cols-12">
            <div className="relative sm:col-span-5">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-neutral-500" />
              <input
                type="text"
                placeholder="Search colors or HEX..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full border border-neutral-700 bg-neutral-950 py-2 pl-8 pr-3 text-white"
              />
            </div>

            <div className="flex items-center gap-2 sm:col-span-7">
              <input
                type="color"
                value={newHex}
                onChange={(e) => setNewHex(e.target.value.toUpperCase())}
                className="h-9 w-10 shrink-0 cursor-pointer border border-neutral-700 bg-neutral-950"
              />
              <input
                type="text"
                placeholder="Custom Color Name (e.g. Bottle Green)"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                className="min-w-0 flex-1 border border-neutral-700 bg-neutral-950 px-3 py-2 text-white"
              />
              <input
                type="text"
                value={newHex}
                onChange={(e) => setNewHex(e.target.value.toUpperCase())}
                maxLength={7}
                className="w-20 border border-neutral-700 bg-neutral-950 px-2 py-2 font-mono text-white"
              />
              <button
                type="button"
                disabled={busy}
                onClick={handleCreate}
                className="inline-flex shrink-0 items-center gap-1 bg-white px-3 py-2 font-semibold uppercase tracking-wider text-neutral-950 hover:bg-neutral-200 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" /> Add
              </button>
            </div>
          </div>

          {/* Swatch Grid */}
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            {filtered.map((item) => {
              const isSelected = selectedColorNames.some(
                (n) => n.toLowerCase() === item.name.toLowerCase()
              );
              return (
                <div
                  key={item.id}
                  className={`group flex items-center justify-between border p-2 transition ${
                    isSelected
                      ? 'border-white bg-neutral-900'
                      : 'border-neutral-800 bg-neutral-950 hover:border-neutral-600'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onSelectColor(item)}
                    className="flex min-w-0 flex-1 items-center gap-2.5 text-left cursor-pointer"
                  >
                    <span
                      className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-white/25"
                      style={{ backgroundColor: item.hex }}
                    >
                      {isSelected && <Check className="h-3.5 w-3.5 text-white drop-shadow" />}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate font-medium text-white">{item.name}</p>
                      <p className="font-mono text-[10px] text-neutral-500">{item.hex}</p>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(item)}
                    title={`Delete ${item.name} from library`}
                    className="ml-1 p-1 text-neutral-600 opacity-0 transition group-hover:opacity-100 hover:text-red-400 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        <div className="flex justify-end border-t border-neutral-800 px-5 py-3">
          <button
            type="button"
            onClick={onClose}
            className="bg-white px-5 py-2 text-xs font-semibold uppercase tracking-wider text-neutral-950 cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
