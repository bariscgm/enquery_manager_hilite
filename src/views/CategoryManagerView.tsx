"use client";

import React, { useState } from "react";
import {
  Layers,
  Plus,
  Clock,
  CheckCircle,
  Tag,
  Trash2,
  Edit2,
  FolderPlus,
  Package,
} from "lucide-react";
import { CategoryDTO } from "@/models/types";

interface CategoryManagerViewProps {
  categories: CategoryDTO[];
  onCreateCategory: (data: {
    name: string;
    color: string;
    description: string;
    slaDays: number;
    features: string[];
  }) => Promise<void>;
  onDeleteCategory: (id: string) => Promise<void>;
  onFilterByCategory: (categoryId: string) => void;
}

export const CategoryManagerView: React.FC<CategoryManagerViewProps> = ({
  categories,
  onCreateCategory,
  onDeleteCategory,
  onFilterByCategory,
}) => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [name, setName] = useState("");
  const [color, setColor] = useState("#2563EB");
  const [description, setDescription] = useState("");
  const [slaDays, setSlaDays] = useState(3);
  const [featureTagInput, setFeatureTagInput] = useState("");
  const [featuresList, setFeaturesList] = useState<string[]>([
    "Warranty Included",
    "Fast Delivery",
  ]);
  const [isSaving, setIsSaving] = useState(false);

  const handleAddFeatureTag = () => {
    if (featureTagInput.trim() && !featuresList.includes(featureTagInput.trim())) {
      setFeaturesList([...featuresList, featureTagInput.trim()]);
      setFeatureTagInput("");
    }
  };

  const handleRemoveFeatureTag = (tag: string) => {
    setFeaturesList(featuresList.filter((t) => t !== tag));
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    setIsSaving(true);
    try {
      await onCreateCategory({
        name: name.trim(),
        color,
        description,
        slaDays: Number(slaDays) || 3,
        features: featuresList,
      });
      setName("");
      setDescription("");
      setFeaturesList(["Warranty Included", "Fast Delivery"]);
      setIsModalOpen(false);
    } catch (err: any) {
      alert(`Error creating category: ${err.message}`);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-6 mb-12">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-blue-600 via-indigo-600 to-violet-700 rounded-3xl p-6 text-white shadow-md flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center space-x-2">
            <span className="p-2 rounded-xl bg-white/20 backdrop-blur-xs">
              <Layers className="w-5 h-5 text-white" />
            </span>
            <h2 className="text-xl font-bold">Category & Feature Management</h2>
          </div>
          <p className="text-blue-100 text-xs sm:text-sm mt-1 max-w-xl">
            Categorize customer enquiries by department, business model, and service level with
            custom feature tags and delivery SLAs.
          </p>
        </div>

        <button
          onClick={() => setIsModalOpen(true)}
          className="flex items-center space-x-2 px-4 py-2.5 rounded-xl bg-white text-blue-700 hover:bg-blue-50 text-xs font-bold shadow-md transition-all active:scale-95 whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          <span>Add New Category</span>
        </button>
      </div>

      {/* Category Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {categories.map((cat) => {
          const features: string[] = cat.features ? JSON.parse(cat.features) : [];

          return (
            <div
              key={cat.id}
              className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-sm hover:shadow-md transition-all flex flex-col justify-between"
            >
              <div>
                {/* Header with Color & Count */}
                <div className="flex items-start justify-between mb-3">
                  <div className="flex items-center space-x-2.5">
                    <span
                      className="w-4 h-4 rounded-full flex-shrink-0 shadow-xs"
                      style={{ backgroundColor: cat.color }}
                    />
                    <h3 className="font-bold text-base text-slate-900">{cat.name}</h3>
                  </div>

                  <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-slate-100 text-slate-700 border border-slate-200">
                    {cat._count?.enquiries || 0} enquiries
                  </span>
                </div>

                {cat.description && (
                  <p className="text-xs text-slate-500 mb-4">{cat.description}</p>
                )}

                {/* SLA Turnaround */}
                <div className="flex items-center space-x-1.5 text-xs font-semibold text-slate-700 bg-slate-50 p-2.5 rounded-xl border border-slate-100 mb-3">
                  <Clock className="w-3.5 h-3.5 text-blue-600" />
                  <span>Standard SLA: {cat.slaDays} Days Turnaround</span>
                </div>

                {/* Features & Options */}
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1.5">
                    Categorized Features & Options:
                  </span>
                  <div className="flex flex-wrap gap-1.5 min-h-[40px]">
                    {features.length > 0 ? (
                      features.map((feat, idx) => (
                        <span
                          key={idx}
                          className="text-[11px] font-medium px-2 py-0.5 rounded-md bg-blue-50 text-blue-800 border border-blue-200/60"
                        >
                          ✓ {feat}
                        </span>
                      ))
                    ) : (
                      <span className="text-xs text-slate-400 italic">No custom features set</span>
                    )}
                  </div>
                </div>
              </div>

              {/* Bottom Actions */}
              <div className="pt-4 mt-4 border-t border-slate-100 flex items-center justify-between">
                <button
                  onClick={() => onFilterByCategory(cat.id)}
                  className="text-xs font-semibold text-blue-600 hover:text-blue-700 flex items-center space-x-1"
                >
                  <Package className="w-3.5 h-3.5" />
                  <span>View Enquiries</span>
                </button>

                <button
                  onClick={() => {
                    if (confirm(`Are you sure you want to delete category "${cat.name}"?`)) {
                      onDeleteCategory(cat.id);
                    }
                  }}
                  className="p-1.5 rounded-lg hover:bg-red-50 text-slate-400 hover:text-red-600 transition-colors"
                  title="Delete category"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Create Category Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 w-full max-w-lg p-6 space-y-4">
            <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2">
              <FolderPlus className="w-5 h-5 text-blue-600" />
              <span>Create Category with Features</span>
            </h3>

            <form onSubmit={handleCreateSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Category Name <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. VIP Corporate, Urgent Repair, Wholesale"
                  className="w-full px-3 py-2 bg-slate-50 rounded-xl border border-slate-200 text-sm focus:bg-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Theme Color
                  </label>
                  <div className="flex items-center space-x-2">
                    <input
                      type="color"
                      value={color}
                      onChange={(e) => setColor(e.target.value)}
                      className="w-10 h-10 p-1 rounded-xl border border-slate-200 cursor-pointer"
                    />
                    <input
                      type="text"
                      value={color}
                      onChange={(e) => setColor(e.target.value)}
                      className="flex-1 px-3 py-2 bg-slate-50 rounded-xl border border-slate-200 text-xs font-mono"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Standard Turnaround SLA (Days)
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={slaDays}
                    onChange={(e) => setSlaDays(Number(e.target.value))}
                    className="w-full px-3 py-2 bg-slate-50 rounded-xl border border-slate-200 text-sm focus:bg-white focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Description
                </label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Brief description of when this category applies..."
                  className="w-full px-3 py-2 bg-slate-50 rounded-xl border border-slate-200 text-xs focus:bg-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
                />
              </div>

              {/* Feature Tags Creator */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Add Categorized Features / Options
                </label>
                <div className="flex items-center gap-2 mb-2">
                  <input
                    type="text"
                    value={featureTagInput}
                    onChange={(e) => setFeatureTagInput(e.target.value)}
                    placeholder="e.g. GST Billing, Advance Mandatory, Fragile..."
                    className="flex-1 px-3 py-1.5 bg-slate-50 rounded-xl border border-slate-200 text-xs focus:bg-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        handleAddFeatureTag();
                      }
                    }}
                  />
                  <button
                    type="button"
                    onClick={handleAddFeatureTag}
                    className="px-3 py-1.5 rounded-xl bg-slate-200 hover:bg-slate-300 text-xs font-semibold text-slate-800 transition-colors"
                  >
                    Add Tag
                  </button>
                </div>

                {/* Tag Pills */}
                <div className="flex flex-wrap gap-1.5">
                  {featuresList.map((tag, idx) => (
                    <span
                      key={idx}
                      className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-lg bg-blue-50 text-blue-800 text-xs border border-blue-200"
                    >
                      <span>✓ {tag}</span>
                      <button
                        type="button"
                        onClick={() => handleRemoveFeatureTag(tag)}
                        className="text-blue-500 hover:text-red-600"
                      >
                        ×
                      </button>
                    </span>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-end space-x-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-slate-600 hover:bg-slate-100 text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-sm"
                >
                  {isSaving ? "Creating..." : "Save Category"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
