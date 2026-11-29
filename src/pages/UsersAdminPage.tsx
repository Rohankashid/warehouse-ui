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

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setBanner(null);
    setCreating(true);
    try {
      const created = await api.createUser({
        username: newUsername.trim(),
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

  const handleDeleteUser = async (target: UserProfile) => {
    setBanner(null);
    try {
      await api.deleteUser(target.id);
      setUsers((prev) => prev.filter((u) => u.id !== target.id));
      const msg = `Removed access for '${target.username}'.`;
      setBanner({
        type: "success",
        message: msg,
      });
      toast.success(msg);
    } catch (err) {
      setBanner({
        type: "error",
        message: err instanceof ApiError ? err.message : "Failed to remove user.",
      });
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
                required
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Min 8 characters"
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
              disabled={creating}
              data-testid="create-user-submit"
            >
              {creating ? "Creating..." : "Create User"}
            </Button>
          </form>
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
            <Table containerClassName="max-h-[380px] overflow-y-auto rounded-md border">
              <TableHeader className="sticky top-0 z-10 bg-card shadow-[0_1px_0_0_var(--border)]">
                <TableRow className="hover:bg-transparent">
                  <TableHead>Username</TableHead>
                  <TableHead>Role</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredUsers.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={4}
                      className="py-8 text-center text-muted-foreground"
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
                            onClick={() => void handleDeleteUser(u)}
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
                required
                value={resetPasswordValue}
                onChange={(e) => setResetPasswordValue(e.target.value)}
                placeholder="Enter new password (min 8 chars)"
              />
            </div>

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
                disabled={savingReset}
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
