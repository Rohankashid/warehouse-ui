import React, { useEffect, useState } from "react";
import { AlertCircle, ArrowRight, PackagePlus, X } from "lucide-react";
import { api, ApiError } from "../api/client";
import type { OperationResponse, StorageLocationCell } from "../types";

interface LoadPalletModalProps {
  isOpen: boolean;
  locations: StorageLocationCell[];
  initialDestination?: string;
  onClose: () => void;
  onSuccess: (response: OperationResponse) => void;
}

export const LoadPalletModal: React.FC<LoadPalletModalProps> = ({
  isOpen,
  locations,
  initialDestination,
  onClose,
  onSuccess,
}) => {
  const storageSlots = locations.filter((loc) => !loc.is_transfer_point);
  const freeSlots = storageSlots.filter((loc) => loc.state === "FREE");

  const [palletNumber, setPalletNumber] = useState("");
  const [barcode, setBarcode] = useState("");
  const [itemName, setItemName] = useState("");
  const [quantity, setQuantity] = useState("1");
  const [destination, setDestination] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setError(null);
    setPalletNumber("");
    setBarcode("");
    setItemName("");
    setQuantity("1");
    if (
      initialDestination &&
      freeSlots.some((slot) => slot.code === initialDestination)
    ) {
      setDestination(initialDestination);
    } else {
      setDestination(freeSlots[0]?.code ?? "");
    }
  }, [isOpen, initialDestination]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const parsedQty = Number(quantity);
    if (!palletNumber.trim()) {
      setError("Pallet number is required.");
      return;
    }
    if (!barcode.trim()) {
      setError("Barcode is required.");
      return;
    }
    if (!itemName.trim()) {
      setError("Item/product name is required.");
      return;
    }
    if (!Number.isInteger(parsedQty) || parsedQty < 1) {
      setError("Quantity must be a whole number of at least 1.");
      return;
    }
    if (!destination) {
      setError("Select a free destination storage location.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.loadPallet({
        pallet_number: palletNumber.trim(),
        barcode: barcode.trim(),
        item_name: itemName.trim(),
        quantity: parsedQty,
        destination,
      });
      onSuccess(res);
      onClose();
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError("Failed to load pallet. Please try again.");
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="load-pallet-title"
    >
      <div className="w-full max-w-lg rounded-2xl bg-white shadow-xl border border-slate-200 overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-100 text-emerald-700">
              <PackagePlus className="h-5 w-5" />
            </div>
            <div>
              <h2 id="load-pallet-title" className="text-lg font-semibold text-slate-900">
                Load Pallet
              </h2>
              <p className="text-xs text-slate-500 flex items-center gap-1">
                <span>Palletize at A1</span>
                <ArrowRight className="h-3 w-3" />
                <span>Shuttle transfer to storage</span>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close load dialog"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2.5 text-sm text-rose-800"
            >
              <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {freeSlots.length === 0 && (
            <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 text-sm text-amber-800">
              Warehouse is at full capacity (24/24 storage locations occupied). Unload a pallet first.
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="load-pallet-number"
                className="block text-sm font-medium text-slate-700 mb-1"
              >
                Pallet Number
              </label>
              <input
                id="load-pallet-number"
                name="pallet_number"
                type="text"
                required
                placeholder="e.g. PLT-2045"
                value={palletNumber}
                onChange={(e) => setPalletNumber(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900"
              />
            </div>

            <div>
              <label
                htmlFor="load-barcode"
                className="block text-sm font-medium text-slate-700 mb-1"
              >
                Barcode
              </label>
              <input
                id="load-barcode"
                name="barcode"
                type="text"
                required
                placeholder="e.g. 890100200301"
                value={barcode}
                onChange={(e) => setBarcode(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="load-item-name"
              className="block text-sm font-medium text-slate-700 mb-1"
            >
              Item / Product Name
            </label>
            <input
              id="load-item-name"
              name="item_name"
              type="text"
              required
              placeholder="e.g. Precision Stepper Motor"
              value={itemName}
              onChange={(e) => setItemName(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="load-quantity"
                className="block text-sm font-medium text-slate-700 mb-1"
              >
                Quantity
              </label>
              <input
                id="load-quantity"
                name="quantity"
                type="number"
                min={1}
                step={1}
                required
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900"
              />
            </div>

            <div>
              <label
                htmlFor="load-destination"
                className="block text-sm font-medium text-slate-700 mb-1"
              >
                Destination Location
              </label>
              <select
                id="load-destination"
                name="destination"
                required
                value={destination}
                onChange={(e) => setDestination(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900"
              >
                <option value="" disabled>
                  Select storage slot...
                </option>
                {storageSlots.map((slot) => (
                  <option
                    key={slot.code}
                    value={slot.code}
                    disabled={slot.state !== "FREE"}
                  >
                    {slot.code} — {slot.state === "FREE" ? "Free" : `Occupied (${slot.pallet?.pallet_number})`}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting || freeSlots.length === 0}
              className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {submitting ? "Transferring..." : "Submit Load"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
