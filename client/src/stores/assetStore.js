import { create } from 'zustand';
import api from '../services/api';

const useAssetStore = create((set, get) => ({
  assets: [],
  filtered: [],
  selectedIds: [],
  viewMode: 'grid', // grid | list | detail
  filterType: null,
  searchQuery: '',
  loading: false,

  fetchAssets: async (projectId) => {
    set({ loading: true });
    try {
      const res = await api.get(`/api/projects/${projectId}/assets`);
      set({ assets: res.data, filtered: res.data, loading: false });
    } catch {
      set({ loading: false });
    }
  },

  setFilter: (type) => {
    const { assets, searchQuery } = get();
    let filtered = type ? assets.filter((a) => a.type === type) : assets;
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      filtered = filtered.filter(
        (a) =>
          a.name?.toLowerCase().includes(q) ||
          a.description?.toLowerCase().includes(q) ||
          a.tags?.some((t) => t.toLowerCase().includes(q))
      );
    }
    set({ filterType: type, filtered });
  },

  setSearch: (query) => {
    const { assets, filterType } = get();
    let filtered = filterType
      ? assets.filter((a) => a.type === filterType)
      : assets;
    if (query) {
      const q = query.toLowerCase();
      filtered = filtered.filter(
        (a) =>
          a.name?.toLowerCase().includes(q) ||
          a.description?.toLowerCase().includes(q) ||
          a.tags?.some((t) => t.toLowerCase().includes(q))
      );
    }
    set({ searchQuery: query, filtered });
  },

  toggleSelect: (id) =>
    set((s) => ({
      selectedIds: s.selectedIds.includes(id)
        ? s.selectedIds.filter((i) => i !== id)
        : [...s.selectedIds, id],
    })),

  selectAll: () => set((s) => ({ selectedIds: s.filtered.map((a) => a.id) })),
  clearSelection: () => set({ selectedIds: [] }),

  setViewMode: (mode) => set({ viewMode: mode }),

  deleteAsset: async (projectId, assetId) => {
    await api.delete(`/api/projects/${projectId}/assets/${assetId}`);
    set((s) => ({
      assets: s.assets.filter((a) => a.id !== assetId),
      filtered: s.filtered.filter((a) => a.id !== assetId),
      selectedIds: s.selectedIds.filter((id) => id !== assetId),
    }));
  },

  batchDelete: async (projectId) => {
    const { selectedIds } = get();
    await api.post(`/api/projects/${projectId}/assets/batch`, {
      action: 'delete',
      ids: selectedIds,
    });
    set((s) => ({
      assets: s.assets.filter((a) => !selectedIds.includes(a.id)),
      filtered: s.filtered.filter((a) => !selectedIds.includes(a.id)),
      selectedIds: [],
    }));
  },
}));

export default useAssetStore;
