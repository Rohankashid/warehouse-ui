export type UserRole = "ADMIN" | "AUDITOR" | "TECHNICIAN";

export interface UserProfile {
  id: number;
  username: string;
  role: UserRole;
  is_active: boolean;
  date_joined?: string;
  last_login?: string | null;
}

export interface Pallet {
  id: number;
  pallet_number: string;
  barcode: string;
  item_name: string;
  quantity: number;
  location_code: string | null;
  status: "IN_STOCK" | "UNLOADED";
  loaded_by_username: string;
  loaded_at: string;
}

export type LocationState = "TRANSFER" | "FREE" | "OCCUPIED";

export interface StorageLocationCell {
  code: string;
  col: string;
  row: number;
  is_transfer_point: boolean;
  state: LocationState;
  pallet: Pallet | null;
}

export interface WarehouseMapResponse {
  columns: string[];
  rows: number[];
  transfer_point: string;
  capacity: number;
  occupied_count: number;
  free_count: number;
  updated_at: string;
  locations: StorageLocationCell[];
}

export interface ShuttleStatus {
  identifier: string;
  status: "IDLE" | "ACTIVE" | "MAINTENANCE" | "OFFLINE";
  battery_pct: number;
  updated_at: string;
}

export interface DailyHistoryPoint {
  date: string;
  label: string;
  occupied_count: number;
  free_count: number;
  capacity: number;
  is_today: boolean;
}

export interface MovementLogEntry {
  id: number;
  action: "LOAD" | "UNLOAD";
  pallet_number: string;
  barcode: string;
  item_name: string;
  quantity: number;
  from_location: string;
  to_location: string;
  performed_by_username: string;
  timestamp: string;
}

export interface AuditorDashboardResponse {
  summary: {
    capacity: number;
    occupied_count: number;
    free_count: number;
    utilization_pct: number;
    transfer_point: string;
    updated_at: string;
  };
  history_definition: string;
  history: DailyHistoryPoint[];
  active_pallets: Pallet[];
  recent_movements: MovementLogEntry[];
}

export interface LoadPalletPayload {
  pallet_number: string;
  barcode: string;
  item_name: string;
  quantity: number;
  destination: string;
}

export interface OperationResponse {
  message: string;
  pallet: Pallet;
  movement: MovementLogEntry;
  occupied_count: number;
  free_count: number;
}
