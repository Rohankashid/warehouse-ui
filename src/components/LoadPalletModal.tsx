import React, { useEffect, useState } from "react";
import { AlertCircle, ArrowRight, PackagePlus } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { api, ApiError } from "@/api/client";
import type { OperationResponse, StorageLocationCell } from "@/types";

const PALLET_NUMBER_RE = /^[A-Za-z0-9._-]+$/;
const BARCODE_RE = /^[A-Za-z0-9-]+$/;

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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const trimmedPallet = palletNumber.trim();
    const trimmedBarcode = barcode.trim();
    const trimmedItem = itemName.trim();
    const parsedQty = Number(quantity);

    if (trimmedPallet.length < 2 || trimmedPallet.length > 64) {
      setError("Pallet number must be between 2 and 64 characters.");
      return;
    }
    if (!PALLET_NUMBER_RE.test(trimmedPallet)) {
      setError(
        "Pallet number may only contain letters, numbers, '.', '_', or '-'."
      );
      return;
    }
    if (trimmedBarcode.length < 2 || trimmedBarcode.length > 64) {
      setError("Barcode must be between 2 and 64 characters.");
      return;
    }
    if (!BARCODE_RE.test(trimmedBarcode)) {
      setError("Barcode may only contain letters, numbers, or '-'.");
      return;
    }
    if (trimmedItem.length < 2 || trimmedItem.length > 128) {
      setError("Item/product name must be between 2 and 128 characters.");
      return;
    }
    if (!Number.isInteger(parsedQty) || parsedQty < 1 || parsedQty > 1000000) {
      setError("Quantity must be a whole number between 1 and 1,000,000.");
      return;
    }
    if (!destination || destination === "A1") {
      setError("Select a free destination storage location.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.loadPallet({
        pallet_number: trimmedPallet,
        barcode: trimmedBarcode,
        item_name: trimmedItem,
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
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent aria-labelledby="load-pallet-title">
        <DialogHeader>
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-100 text-emerald-700">
              <PackagePlus className="h-4 w-4" />
            </div>
            <div>
              <DialogTitle id="load-pallet-title">Load Pallet</DialogTitle>
              <DialogDescription className="flex items-center gap-1 mt-1">
                <span>Palletize at A1</span>
                <ArrowRight className="h-3 w-3" />
                <span>Shuttle transfer to storage</span>
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          {freeSlots.length === 0 && (
            <Alert variant="warning">
              <AlertDescription>
                Warehouse is at full capacity (24/24 storage locations occupied).
                Unload a pallet first.
              </AlertDescription>
            </Alert>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="load-pallet-number">Pallet Number</Label>
              <Input
                id="load-pallet-number"
                name="pallet_number"
                type="text"
                minLength={2}
                maxLength={64}
                required
                placeholder="e.g. PLT-2045"
                value={palletNumber}
                onChange={(e) => setPalletNumber(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="load-barcode">Barcode</Label>
              <Input
                id="load-barcode"
                name="barcode"
                type="text"
                minLength={2}
                maxLength={64}
                required
                placeholder="e.g. 890100200301"
                value={barcode}
                onChange={(e) => setBarcode(e.target.value)}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="load-item-name">Item / Product Name</Label>
            <Input
              id="load-item-name"
              name="item_name"
              type="text"
              minLength={2}
              maxLength={128}
              required
              placeholder="e.g. Precision Stepper Motor"
              value={itemName}
              onChange={(e) => setItemName(e.target.value)}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="load-quantity">Quantity</Label>
              <Input
                id="load-quantity"
                name="quantity"
                type="number"
                min={1}
                max={1000000}
                step={1}
                required
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="load-destination">Destination Location</Label>
              <Select
                id="load-destination"
                name="destination"
                required
                value={destination}
                onChange={(e) => setDestination(e.target.value)}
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
                    {slot.code} —{" "}
                    {slot.state === "FREE"
                      ? "Free"
                      : `Occupied (${slot.pallet?.pallet_number})`}
                  </option>
                ))}
              </Select>
            </div>
          </div>

          <DialogFooter className="pt-2">
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={submitting || freeSlots.length === 0}
            >
              {submitting ? "Transferring..." : "Submit Load"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};
