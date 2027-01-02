"use client";

import React, { useState, useEffect } from "react";
import {
  X,
  Calendar,
  Plus,
  Trash2,
  DollarSign,
  User,
  Phone,
  Mail,
  Building2,
  MapPin,
  Tag,
  Clock,
  Sparkles,
} from "lucide-react";
import {
  CategoryDTO,
  CreateEnquiryInput,
  EnquiryDTO,
  EnquiryStatus,
  PriorityLevel,
} from "@/models/types";
import { formatCurrency } from "@/lib/utils";

interface EnquiryFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (data: CreateEnquiryInput) => Promise<void>;
  categories: CategoryDTO[];
  initialData?: EnquiryDTO | null;
  prefillData?: {
    customerName?: string;
    customerPhone?: string;
    productSummary?: string;
    notes?: string;
    source?: string;
  } | null;
}

export const EnquiryFormModal: React.FC<EnquiryFormModalProps> = ({
  isOpen,
  onClose,
  onSubmit,
  categories,
  initialData,
  prefillData,
}) => {
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [customerAddress, setCustomerAddress] = useState("");
  const [deliveryAddress, setDeliveryAddress] = useState("");
  const [productSummary, setProductSummary] = useState("");
  const [deliveryDate, setDeliveryDate] = useState("");
  const [status, setStatus] = useState<EnquiryStatus>("ATTEMPT");
  const [priority, setPriority] = useState<PriorityLevel>("MEDIUM");
  const [categoryId, setCategoryId] = useState<string>("");
  const [source, setSource] = useState("Phone Call");
  const [advancePaid, setAdvancePaid] = useState<number>(0);
  const [notes, setNotes] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [items, setItems] = useState<
    Array<{ itemName: string; description: string; quantity: number; unitPrice: number }>
  >([
    { itemName: "", description: "", quantity: 1, unitPrice: 0 },
  ]);

  // Set initial form state
  useEffect(() => {
    if (initialData) {
      setCustomerName(initialData.customerName);
      setCustomerPhone(initialData.customerPhone);
      setCustomerEmail(initialData.customerEmail || "");
      setCompanyName(initialData.companyName || "");
      setCustomerAddress(initialData.customerAddress || "");
      setDeliveryAddress(initialData.deliveryAddress || initialData.customerAddress || "");
      setProductSummary(initialData.productSummary);
      setDeliveryDate(new Date(initialData.deliveryDate).toISOString().split("T")[0]);
      setStatus(initialData.status);
      setPriority(initialData.priority);
      setCategoryId(initialData.categoryId || "");
      setSource(initialData.source || "Phone Call");
      setAdvancePaid(initialData.advancePaid || 0);
      setNotes(initialData.notes || "");
      if (initialData.items && initialData.items.length > 0) {
        setItems(
          initialData.items.map((i) => ({
            itemName: i.itemName,
            description: i.description || "",
            quantity: i.quantity,
            unitPrice: i.unitPrice,
          }))
        );
      }
    } else {
      // Default: set delivery date to 3 days from now
      const defaultDate = new Date();
      defaultDate.setDate(defaultDate.getDate() + 3);
      setDeliveryDate(defaultDate.toISOString().split("T")[0]);
      setCustomerName(prefillData?.customerName || "");
      setCustomerPhone(prefillData?.customerPhone || "");
      setCustomerEmail("");
      setCompanyName("");
      setCustomerAddress("");
      setDeliveryAddress("");
      setProductSummary(prefillData?.productSummary || "");
      setStatus("ATTEMPT");
      setPriority("MEDIUM");
      setCategoryId(categories[0]?.id || "");
      setSource(prefillData?.source || "WhatsApp");
      setAdvancePaid(0);
      setNotes(prefillData?.notes || "");
      setItems([{ itemName: "", description: "", quantity: 1, unitPrice: 0 }]);
    }
  }, [initialData, prefillData, categories, isOpen]);

  if (!isOpen) return null;

  // Delivery Date Presets
  const handleQuickDeliveryPreset = (daysOffset: number) => {
    const d = new Date();
    d.setDate(d.getDate() + daysOffset);
    setDeliveryDate(d.toISOString().split("T")[0]);
  };

  const handleAddItem = () => {
    setItems((prev) => [...prev, { itemName: "", description: "", quantity: 1, unitPrice: 0 }]);
  };

  const handleRemoveItem = (index: number) => {
    setItems((prev) => prev.filter((_, i) => i !== index));
  };

  const handleItemChange = (index: number, field: string, value: any) => {
    setItems((prev) => {
      const copy = [...prev];
      copy[index] = { ...copy[index], [field]: value };
      return copy;
    });
  };

  // Calculate items total
  const calculatedTotal = items.reduce(
    (sum, item) => sum + (Number(item.quantity) || 0) * (Number(item.unitPrice) || 0),
    0
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customerName.trim() || !customerPhone.trim() || !productSummary.trim() || !deliveryDate) {
      alert("Please fill in Customer Name, Phone, Product/Scope, and Delivery Date.");
      return;
    }

    setIsSubmitting(true);
    try {
      await onSubmit({
        customerName,
        customerPhone,
        customerEmail: customerEmail || undefined,
        companyName: companyName || undefined,
        customerAddress: customerAddress || undefined,
        deliveryAddress: deliveryAddress || customerAddress || undefined,
        productSummary,
        deliveryDate: new Date(deliveryDate),
        status,
        priority,
        categoryId: categoryId || undefined,
        source,
        estimatedAmount: calculatedTotal > 0 ? calculatedTotal : 0,
        advancePaid: Number(advancePaid) || 0,
        notes: notes || undefined,
        items: items
          .filter((i) => i.itemName.trim().length > 0)
          .map((i) => ({
            itemName: i.itemName,
            description: i.description,
            quantity: Number(i.quantity) || 1,
            unitPrice: Number(i.unitPrice) || 0,
            totalPrice: (Number(i.quantity) || 1) * (Number(i.unitPrice) || 0),
          })),
      });
      onClose();
    } catch (err: any) {
      alert(`Error saving enquiry: ${err.message}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  const selectedCategory = categories.find((c) => c.id === categoryId);
  const categoryFeatures: string[] = selectedCategory?.features
    ? JSON.parse(selectedCategory.features)
    : [];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto">
      <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 w-full max-w-3xl max-h-[92vh] flex flex-col overflow-hidden my-6">
        {/* Modal Header */}
        <div className="p-5 border-b border-slate-100 flex items-center justify-between bg-slate-50/70">
          <div>
            <h3 className="text-lg font-bold text-slate-900">
              {initialData ? "Edit Customer Enquiry" : "Add New Customer Enquiry"}
            </h3>
            <p className="text-xs text-slate-500">
              Configure order specifications, customer contact, and delivery commitments
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-slate-600 hover:bg-slate-200 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body Form */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Section 1: Customer Details */}
          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-3 flex items-center gap-1.5">
              <User className="w-3.5 h-3.5" />
              <span>Customer Information</span>
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Customer Name <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="e.g. Rajesh Kumar"
                  className="w-full px-3 py-2 bg-slate-50 rounded-xl border border-slate-200 text-sm focus:bg-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Phone / WhatsApp <span className="text-red-500">*</span>
                </label>
                <input
                  type="tel"
                  required
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="e.g. +91 98765 43210"
                  className="w-full px-3 py-2 bg-slate-50 rounded-xl border border-slate-200 text-sm focus:bg-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Email Address
                </label>
                <input
                  type="email"
                  value={customerEmail}
                  onChange={(e) => setCustomerEmail(e.target.value)}
                  placeholder="customer@domain.com"
                  className="w-full px-3 py-2 bg-slate-50 rounded-xl border border-slate-200 text-sm focus:bg-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Company / Organization
                </label>
                <input
                  type="text"
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  placeholder="e.g. Acme Tech Corp"
                  className="w-full px-3 py-2 bg-slate-50 rounded-xl border border-slate-200 text-sm focus:bg-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
                />
              </div>
            </div>
          </div>

          {/* Section 2: Specific Date of Delivery & Categorization */}
          <div className="bg-blue-50/50 p-4 rounded-2xl border border-blue-100 space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-bold uppercase tracking-wider text-blue-900 flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-blue-600" />
                <span>Specific Date of Delivery (Admin Scheduled)</span>
              </h4>
              <span className="text-[11px] font-semibold text-blue-700 bg-blue-100 px-2 py-0.5 rounded-full">
                SLA / Delivery Target
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Target Delivery Date <span className="text-red-500">*</span>
                </label>
                <input
                  type="date"
                  required
                  value={deliveryDate}
                  onChange={(e) => setDeliveryDate(e.target.value)}
                  className="w-full px-3 py-2 bg-white rounded-xl border border-blue-200 text-sm font-medium text-slate-800 focus:ring-2 focus:ring-blue-500 focus:outline-none"
                />

                {/* Quick Presets */}
                <div className="flex items-center gap-1.5 mt-2">
                  <span className="text-[10px] text-slate-500">Quick:</span>
                  <button
                    type="button"
                    onClick={() => handleQuickDeliveryPreset(0)}
                    className="text-[10px] font-semibold px-2 py-0.5 bg-white border border-slate-200 rounded-md hover:bg-blue-50 hover:text-blue-700"
                  >
                    Today
                  </button>
                  <button
                    type="button"
                    onClick={() => handleQuickDeliveryPreset(1)}
                    className="text-[10px] font-semibold px-2 py-0.5 bg-white border border-slate-200 rounded-md hover:bg-blue-50 hover:text-blue-700"
                  >
                    Tomorrow
                  </button>
                  <button
                    type="button"
                    onClick={() => handleQuickDeliveryPreset(3)}
                    className="text-[10px] font-semibold px-2 py-0.5 bg-white border border-slate-200 rounded-md hover:bg-blue-50 hover:text-blue-700"
                  >
                    +3 Days
                  </button>
                  <button
                    type="button"
                    onClick={() => handleQuickDeliveryPreset(7)}
                    className="text-[10px] font-semibold px-2 py-0.5 bg-white border border-slate-200 rounded-md hover:bg-blue-50 hover:text-blue-700"
                  >
                    +1 Week
                  </button>
                </div>
              </div>

              {/* Delivery Address */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Destination / Delivery Address
                </label>
                <input
                  type="text"
                  value={deliveryAddress}
                  onChange={(e) => setDeliveryAddress(e.target.value)}
                  placeholder="Delivery address / warehouse location"
                  className="w-full px-3 py-2 bg-white rounded-xl border border-blue-200 text-sm text-slate-800 focus:ring-2 focus:ring-blue-500 focus:outline-none"
                />
              </div>
            </div>

            {/* Category selection & features */}
            <div className="pt-2 border-t border-blue-100">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Category & Special Features
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
                <select
                  value={categoryId}
                  onChange={(e) => setCategoryId(e.target.value)}
                  className="w-full px-3 py-2 bg-white rounded-xl border border-blue-200 text-sm font-medium text-slate-800 focus:ring-2 focus:ring-blue-500"
                >
                  <option value="">Select Category...</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.slaDays}D turnaround)
                    </option>
                  ))}
                </select>

                {/* Features preview */}
                {categoryFeatures.length > 0 && (
                  <div className="flex flex-wrap gap-1">
                    {categoryFeatures.map((feat, idx) => (
                      <span
                        key={idx}
                        className="text-[10px] font-medium px-2 py-0.5 rounded-md bg-white border border-blue-200 text-blue-700 shadow-2xs"
                      >
                        ✓ {feat}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Section 3: Status, Priority, and Source */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Status Pipeline <span className="text-red-500">*</span>
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as EnquiryStatus)}
                className="w-full px-3 py-2 bg-slate-50 rounded-xl border border-slate-200 text-sm font-semibold focus:bg-white focus:ring-2 focus:ring-blue-500"
              >
                <option value="ATTEMPT">Attempt (Outreach made)</option>
                <option value="REATTEMPT">Reattempt (Follow-up scheduled)</option>
                <option value="PENDING">Pending (Proposal under review)</option>
                <option value="CONFIRMED">Confirmed (Order agreed)</option>
                <option value="PURCHASED">Purchased (Settled & delivered)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Priority Level
              </label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as PriorityLevel)}
                className="w-full px-3 py-2 bg-slate-50 rounded-xl border border-slate-200 text-sm font-semibold focus:bg-white focus:ring-2 focus:ring-blue-500"
              >
                <option value="LOW">Low</option>
                <option value="MEDIUM">Medium</option>
                <option value="HIGH">High</option>
                <option value="URGENT">Urgent (Express Action)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Enquiry Source
              </label>
              <select
                value={source}
                onChange={(e) => setSource(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 rounded-xl border border-slate-200 text-sm focus:bg-white focus:ring-2 focus:ring-blue-500"
              >
                {source &&
                  ![
                    "WhatsApp",
                    "Phone Call",
                    "Direct Walk-in",
                    "Website",
                    "Referral",
                  ].includes(source) && <option value={source}>{source}</option>}
                <option value="WhatsApp">WhatsApp</option>
                <option value="Phone Call">Phone Call</option>
                <option value="Direct Walk-in">Direct Walk-in</option>
                <option value="Website">Website</option>
                <option value="Referral">Referral</option>
              </select>
            </div>
          </div>

          {/* Section 4: Product / Scope Summary */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Product / Enquiry Overview <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              required
              value={productSummary}
              onChange={(e) => setProductSummary(e.target.value)}
              placeholder="e.g. 5x Enterprise Dual-Band WiFi Routers with Gigabit switches"
              className="w-full px-3 py-2 bg-slate-50 rounded-xl border border-slate-200 text-sm focus:bg-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
            />
          </div>

          {/* Section 5: Itemized Scope / Order Items */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Itemized Order List & Pricing
              </label>
              <button
                type="button"
                onClick={handleAddItem}
                className="flex items-center space-x-1 text-xs text-blue-600 hover:text-blue-700 font-semibold"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Item</span>
              </button>
            </div>

            <div className="space-y-2">
              {items.map((item, index) => (
                <div
                  key={index}
                  className="flex items-center gap-2 p-2 bg-slate-50 rounded-xl border border-slate-200"
                >
                  <input
                    type="text"
                    placeholder="Item / Service Name"
                    value={item.itemName}
                    onChange={(e) => handleItemChange(index, "itemName", e.target.value)}
                    className="flex-2 px-3 py-1.5 bg-white rounded-lg border border-slate-200 text-xs focus:ring-1 focus:ring-blue-500 focus:outline-none"
                  />
                  <input
                    type="number"
                    min="1"
                    placeholder="Qty"
                    value={item.quantity}
                    onChange={(e) => handleItemChange(index, "quantity", e.target.value)}
                    className="w-16 px-2 py-1.5 bg-white rounded-lg border border-slate-200 text-xs text-center focus:ring-1 focus:ring-blue-500 focus:outline-none"
                  />
                  <input
                    type="number"
                    min="0"
                    placeholder="Unit Price"
                    value={item.unitPrice}
                    onChange={(e) => handleItemChange(index, "unitPrice", e.target.value)}
                    className="w-24 px-2 py-1.5 bg-white rounded-lg border border-slate-200 text-xs text-right focus:ring-1 focus:ring-blue-500 focus:outline-none"
                  />
                  <div className="w-24 text-right text-xs font-semibold text-slate-800 pr-1">
                    {formatCurrency((item.quantity || 0) * (item.unitPrice || 0))}
                  </div>
                  {items.length > 1 && (
                    <button
                      type="button"
                      onClick={() => handleRemoveItem(index)}
                      className="p-1 rounded-lg hover:bg-red-100 text-slate-400 hover:text-red-600 transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>

            {/* Total and Advance summary */}
            <div className="mt-3 p-3 bg-slate-100/80 rounded-xl flex items-center justify-between">
              <div className="flex items-center space-x-3">
                <span className="text-xs text-slate-600">Advance Paid:</span>
                <input
                  type="number"
                  min="0"
                  value={advancePaid}
                  onChange={(e) => setAdvancePaid(Number(e.target.value))}
                  className="w-28 px-2 py-1 bg-white rounded-lg border border-slate-200 text-xs text-right font-semibold"
                />
              </div>

              <div className="text-right">
                <span className="text-xs text-slate-500 mr-2">Estimated Total:</span>
                <span className="text-base font-bold text-slate-900">
                  {formatCurrency(calculatedTotal)}
                </span>
              </div>
            </div>
          </div>

          {/* Section 6: Follow-up Remarks & Notes */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Internal Follow-up Remarks / Requirements Notes
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Call attempted at 11 AM, client requested product catalog, GST invoice required..."
              className="w-full px-3 py-2 bg-slate-50 rounded-xl border border-slate-200 text-xs focus:bg-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
            />
          </div>

          {/* Modal Footer */}
          <div className="pt-4 border-t border-slate-100 flex items-center justify-end space-x-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-slate-600 hover:bg-slate-100 text-sm font-medium transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-6 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 active:scale-[0.98] text-white text-sm font-semibold shadow-sm transition-all disabled:opacity-50"
            >
              {isSubmitting ? "Saving..." : initialData ? "Save Changes" : "Create Enquiry"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
