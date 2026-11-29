import React, { useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  KeyRound,
  Search,
  Trash2,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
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
import {
  isStrongPassword,
  PasswordChecklist,
} from "@/components/ui/password-checklist";
import { PasswordInput } from "@/components/ui/password-input";
import { Select } from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { api, ApiError } from "@/api/client";
import { useAuth } from "@/context/AuthContext";
import type { UserProfile, UserRole } from "@/types";

const USERNAME_RE = /^[A-Za-z0-9_.-]+$/;

export const UsersAdminPage: React.FC = () => {
  const { user: currentUser } = useAuth();
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [banner, setBanner] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  const [newUsername, setNewUsername] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [newRole, setNewRole] = useState<UserRole>("TECHNICIAN");
  const [creating, setCreating] = useState(false);

  const [resetTarget, setResetTarget] = useState<UserProfile | null>(null);
  const [resetPasswordValue, setResetPasswordValue] = useState("");
  const [savingReset, setSavingReset] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<UserProfile | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [userQuery, setUserQuery] = useState("");

  const filteredUsers = useMemo(() => {
    const q = userQuery.trim().toLowerCase();
    if (!q) return users;
    return users.filter(
      (u) =>
        u.username.toLowerCase().includes(q) ||
        u.role.toLowerCase().includes(q)
    );
  }, [users, userQuery]);

  const loadUsers = async () => {
    try {
      const list = await api.listUsers();
      setUsers(list);
    } catch (err) {
      setBanner({
        type: "error",
        message: err instanceof ApiError ? err.message : "Failed to load users.",
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadUsers();
  }, []);

  const createPasswordValid = isStrongPassword(newPassword);
  const resetPasswordValid = isStrongPassword(resetPasswordValue);

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedUsername = newUsername.trim();
    if (trimmedUsername.length < 3 || trimmedUsername.length > 50) {
      setBanner({
        type: "error",
        message: "Username must be between 3 and 50 characters.",
      });
      return;
    }
    if (!USERNAME_RE.test(trimmedUsername)) {
      setBanner({
        type: "error",
        message:
          "Username may only contain letters, numbers, '.', '_', or '-'.",
      });
      return;
    }
    if (!createPasswordValid) {
      setBanner({
        type: "error",
        message: "Password does not meet all security requirements.",
      });
      return;
    }
    setBanner(null);
    setCreating(true);
    try {
      const created = await api.createUser({
        username: trimmedUsername,
        password: newPassword,
        role: newRole,
      });
      const msg = `Created user '${created.username}' with role ${created.role}.`;
      setBanner({
        type: "success",
        message: msg,
      });
      toast.success(msg);
      setNewUsername("");
      setNewPassword("");
      setNewRole("TECHNICIAN");
      await loadUsers();
    } catch (err) {
      setBanner({
        type: "error",
        message: err instanceof ApiError ? err.message : "Failed to create user.",
      });
    } finally {
      setCreating(false);
    }
  };

  const handleRoleChange = async (target: UserProfile, role: UserRole) => {
    setBanner(null);
    try {
      const updated = await api.updateUser(target.id, { role });
      setUsers((prev) => prev.map((u) => (u.id === updated.id ? updated : u)));
      const msg = `Updated '${updated.username}' role to ${updated.role}.`;
      setBanner({
        type: "success",
        message: msg,
      });
      toast.success(msg);
    } catch (err) {
      setBanner({
        type: "error",
        message: err instanceof ApiError ? err.message : "Failed to update role.",
      });
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetTarget) return;
    if (!resetPasswordValid) {
      setBanner({
        type: "error",
        message: "Password does not meet all security requirements.",
      });
      return;
    }
    setBanner(null);
    setSavingReset(true);
    try {
      await api.updateUser(resetTarget.id, { password: resetPasswordValue });
      const msg = `Password reset for '${resetTarget.username}'.`;
      setBanner({
        type: "success",
        message: msg,
      });
      toast.success(msg);
      setResetTarget(null);
      setResetPasswordValue("");
    } catch (err) {
      setBanner({
        type: "error",
        message:
          err instanceof ApiError ? err.message : "Failed to reset password.",
      });
    } finally {
      setSavingReset(false);
    }
  };

  const handleConfirmDeleteUser = async () => {
    if (!deleteTarget) return;
    setBanner(null);
    setDeleting(true);
    try {
      await api.deleteUser(deleteTarget.id);
      setUsers((prev) => prev.filter((u) => u.id !== deleteTarget.id));
      const msg = `Removed access for '${deleteTarget.username}'.`;
      setBanner({
        type: "success",
        message: msg,
      });
      toast.success(msg);
      setDeleteTarget(null);
    } catch (err) {
      const msg =
        err instanceof ApiError ? err.message : "Failed to remove user.";
      setBanner({
        type: "error",
        message: msg,
      });
      toast.error(msg);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">User Management</h1>
        <p className="text-sm text-muted-foreground">
          Create accounts, assign Auditor or Technician roles, reset passwords,
          and remove user access.
        </p>
      </div>

      {banner && (
        <Alert
          variant={banner.type === "success" ? "success" : "destructive"}
          data-testid="users-banner"
          className="items-center"
        >
          {banner.type === "success" ? (
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
          ) : (
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
          )}
          <AlertDescription>{banner.message}</AlertDescription>
        </Alert>
      )}

      {/* Create User Card */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <UserPlus className="h-4 w-4 text-muted-foreground" />
            <span>Create New User</span>
          </CardTitle>
          <CardDescription>
            Provision a new operator or auditor account with an initial password
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form
            onSubmit={handleCreateUser}
            className="grid grid-cols-1 sm:grid-cols-4 gap-4 items-end"
          >
            <div className="space-y-1.5">
              <Label htmlFor="create-username">Username</Label>
              <Input
                id="create-username"
                name="username"
                type="text"
                minLength={3}
                maxLength={50}
                required
                value={newUsername}
                onChange={(e) => setNewUsername(e.target.value)}
                placeholder="e.g. ops_tech_2"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="create-password">Initial Password</Label>
              <PasswordInput
                id="create-password"
                name="password"
                minLength={8}
                maxLength={128}
                required
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Strong password"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="create-role">Role</Label>
              <Select
                id="create-role"
                name="role"
                value={newRole}
                onChange={(e) => setNewRole(e.target.value as UserRole)}
              >
                <option value="TECHNICIAN">Technician</option>
                <option value="AUDITOR">Auditor</option>
                <option value="ADMIN">Admin</option>
              </Select>
            </div>

            <Button
              type="submit"
              disabled={creating || !newUsername.trim() || !createPasswordValid}
              data-testid="create-user-submit"
            >
              {creating ? "Creating..." : "Create User"}
            </Button>
          </form>

          <PasswordChecklist password={newPassword} className="mt-4" />
        </CardContent>
      </Card>

      {/* Accounts Table */}
      <Card>
        <CardHeader className="flex-col sm:flex-row sm:items-center sm:justify-between gap-3 space-y-0">
          <CardTitle className="flex items-center gap-2 text-base">
            <Users className="h-4 w-4 text-muted-foreground" />
            <span>Accounts ({users.length})</span>
          </CardTitle>
          <div className="relative w-full sm:w-64 shrink-0">
            <Search className="h-4 w-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
            <Input
              type="text"
              aria-label="Search accounts"
              maxLength={100}
              value={userQuery}
              onChange={(e) => setUserQuery(e.target.value)}
              placeholder="Filter username or role..."
              className="pl-9 pr-8"
            />
            {userQuery && (
              <button
                type="button"
                aria-label="Clear account search"
                onClick={() => setUserQuery("")}
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-0.5 text-muted-foreground hover:text-foreground cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="text-sm text-muted-foreground py-4">
              Loading users...
            </p>
          ) : (
            <Table
              className="min-w-[560px] table-fixed"
              containerClassName="h-[340px] overflow-y-auto [scrollbar-gutter:stable] rounded-md border"
            >
              <TableHeader className="sticky top-0 z-10 bg-card shadow-[0_1px_0_0_var(--border)]">
                <TableRow className="hover:bg-transparent">
                  <TableHead className="w-[200px]">Username</TableHead>
                  <TableHead className="w-[150px]">Role</TableHead>
                  <TableHead className="w-[100px]">Status</TableHead>
                  <TableHead className="w-[220px] text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredUsers.length === 0 ? (
                  <TableRow className="hover:bg-transparent">
                    <TableCell
                      colSpan={4}
                      className="h-[280px] text-center text-muted-foreground"
                    >
                      No matching accounts found.
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredUsers.map((u) => {
                  const isSelf = u.id === currentUser?.id;
                  return (
                    <TableRow key={u.id} data-testid={`user-row-${u.username}`}>
                      <TableCell className="font-medium">
                        {u.username}
                        {isSelf && (
                          <span className="ml-2 text-xs text-muted-foreground">
                            (you)
                          </span>
                        )}
                      </TableCell>
                      <TableCell className="w-40">
                        <Select
                          aria-label={`Role for ${u.username}`}
                          value={u.role}
                          disabled={isSelf}
                          onChange={(e) =>
                            void handleRoleChange(u, e.target.value as UserRole)
                          }
                          className="h-8 text-xs font-medium"
                        >
                          <option value="ADMIN">ADMIN</option>
                          <option value="AUDITOR">AUDITOR</option>
                          <option value="TECHNICIAN">TECHNICIAN</option>
                        </Select>
                      </TableCell>
                      <TableCell>
                        <Badge variant={u.is_active ? "success" : "secondary"}>
                          {u.is_active ? "Active" : "Disabled"}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="inline-flex items-center gap-2">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              setResetTarget(u);
                              setResetPasswordValue("");
                            }}
                            data-testid={`reset-password-${u.username}`}
                          >
                            <KeyRound className="h-3.5 w-3.5" />
                            <span>Reset Password</span>
                          </Button>

                          <Button
                            type="button"
                            variant="destructive"
                            size="sm"
                            disabled={isSelf}
                            onClick={() => setDeleteTarget(u)}
                            data-testid={`delete-user-${u.username}`}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            <span>Remove</span>
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                }))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Remove User Confirmation Dialog */}
      <Dialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open && !deleting) {
            setDeleteTarget(null);
          }
        }}
      >
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Remove user access?</DialogTitle>
            <DialogDescription>
              This will permanently revoke access and delete{" "}
              <strong className="text-foreground">
                {deleteTarget?.username}
              </strong>{" "}
              ({deleteTarget?.role}). Existing movement audit logs will retain
              their username.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={deleting}
              onClick={() => setDeleteTarget(null)}
              data-testid="cancel-delete-user"
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={deleting}
              onClick={() => void handleConfirmDeleteUser()}
              data-testid="confirm-delete-user"
            >
              <Trash2 className="h-4 w-4" />
              <span>{deleting ? "Removing..." : "Remove User"}</span>
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Reset Password Dialog */}
      <Dialog
        open={Boolean(resetTarget)}
        onOpenChange={(open) => {
          if (!open) {
            setResetTarget(null);
            setResetPasswordValue("");
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Reset Password</DialogTitle>
            <DialogDescription>
              Set a new password for{" "}
              <strong className="text-foreground">{resetTarget?.username}</strong>.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleResetPassword} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="reset-password-input">
                Set New Password for{" "}
                <strong>{resetTarget?.username}</strong>
              </Label>
              <PasswordInput
                id="reset-password-input"
                minLength={8}
                maxLength={128}
                required
                value={resetPasswordValue}
                onChange={(e) => setResetPasswordValue(e.target.value)}
                placeholder="Enter strong password"
              />
            </div>

            <PasswordChecklist password={resetPasswordValue} />

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setResetTarget(null);
                  setResetPasswordValue("");
                }}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={savingReset || !resetPasswordValid}
                data-testid="confirm-reset-password"
              >
                {savingReset ? "Saving..." : "Save Password"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
};
