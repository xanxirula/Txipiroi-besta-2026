import React, { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import { ArrowLeft, Download, LogOut, Pencil, Plus, RefreshCw, Trash2 } from "lucide-react";
import { t } from "@/lib/i18n";
import { toCsv, downloadCsv } from "@/lib/csv";
import {
  fetchFestivities,
  createFestivity,
  updateFestivity,
  deleteFestivity,
  createSlot,
  updateSlot,
  deleteSlot,
  fetchRegistrations,
  deleteRegistration,
  recomputeCounters,
  adminMe,
  clearToken,
  getToken,
} from "@/lib/api";

export default function Admin() {
  const navigate = useNavigate();
  const [authReady, setAuthReady] = useState(false);
  const [festivities, setFestivities] = useState([]);
  const [registrations, setRegistrations] = useState([]);
  const [loading, setLoading] = useState(true);

  // Festivity dialog
  const [festDialog, setFestDialog] = useState({ open: false, editing: null });
  const [festForm, setFestForm] = useState({ name: "", description: "", order: 0 });

  // Slot dialog
  const [slotDialog, setSlotDialog] = useState({ open: false, editing: null });
  const [slotForm, setSlotForm] = useState({
    festivity_id: "",
    title: "",
    day: "",
    time: "",
    capacity: 1,
    order: 0,
  });

  const handleLogout = () => {
    clearToken();
    navigate("/admin/login");
  };

  const load = async () => {
    setLoading(true);
    try {
      const [f, r] = await Promise.all([fetchFestivities(), fetchRegistrations()]);
      setFestivities(f);
      setRegistrations(r);
    } catch (e) {
      if (e?.response?.status === 401) {
        clearToken();
        toast.error(t.sessionExpired);
        navigate("/admin/login");
        return;
      }
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const handleRecompute = async () => {
    try {
      const data = await recomputeCounters();
      if (data.fixed_count > 0) {
        toast.success(t.recomputeOk, {
          description: `${data.fixed_count} ${t.recomputeFixed}`,
        });
      } else {
        toast.success(t.recomputeOk);
      }
      load();
    } catch (e) {
      toast.error(t.errorTitle);
    }
  };

  useEffect(() => {
    // Auth gate: verify token on mount
    const token = getToken();
    if (!token) {
      navigate("/admin/login");
      return;
    }
    adminMe()
      .then(async () => {
        setAuthReady(true);
        // Self-heal any counter drift silently on every admin open
        try {
          await recomputeCounters();
        } catch (e) {
          // non-fatal
        }
        load();
      })
      .catch(() => {
        clearToken();
        navigate("/admin/login");
      });
     
  }, []);

  const flatSlots = festivities.flatMap((f) =>
    (f.slots || []).map((s) => ({ ...s, festivity_name: f.name }))
  );

  // --- Festivity handlers ---
  const openNewFest = () => {
    setFestForm({ name: "", description: "", order: festivities.length });
    setFestDialog({ open: true, editing: null });
  };
  const openEditFest = (f) => {
    setFestForm({ name: f.name, description: f.description || "", order: f.order || 0 });
    setFestDialog({ open: true, editing: f });
  };
  const submitFest = async () => {
    try {
      if (festDialog.editing) {
        await updateFestivity(festDialog.editing.id, festForm);
        toast.success(t.successTitle);
      } else {
        await createFestivity(festForm);
        toast.success(t.successTitle);
      }
      setFestDialog({ open: false, editing: null });
      load();
    } catch (e) {
      toast.error(t.errorTitle, { description: e?.response?.data?.detail || t.errorMsg });
    }
  };
  const removeFest = async (id) => {
    if (!window.confirm(t.confirmDelete)) return;
    try {
      await deleteFestivity(id);
      toast.success(t.successTitle);
      load();
    } catch (e) {
      toast.error(t.errorTitle);
    }
  };

  // --- Slot handlers ---
  const openNewSlot = () => {
    setSlotForm({
      festivity_id: festivities[0]?.id || "",
      title: "",
      day: "",
      time: "",
      capacity: 1,
      order: flatSlots.length,
    });
    setSlotDialog({ open: true, editing: null });
  };
  const openEditSlot = (s) => {
    setSlotForm({
      festivity_id: s.festivity_id,
      title: s.title,
      day: s.day,
      time: s.time,
      capacity: s.capacity,
      order: s.order || 0,
    });
    setSlotDialog({ open: true, editing: s });
  };
  const submitSlot = async () => {
    const payload = { ...slotForm, capacity: Number(slotForm.capacity) };
    try {
      if (slotDialog.editing) {
        const { festivity_id, ...rest } = payload;
        await updateSlot(slotDialog.editing.id, rest);
      } else {
        await createSlot(payload);
      }
      toast.success(t.successTitle);
      setSlotDialog({ open: false, editing: null });
      load();
    } catch (e) {
      toast.error(t.errorTitle, { description: e?.response?.data?.detail || t.errorMsg });
    }
  };
  const removeSlot = async (id) => {
    if (!window.confirm(t.confirmDelete)) return;
    try {
      await deleteSlot(id);
      toast.success(t.successTitle);
      load();
    } catch (e) {
      toast.error(t.errorTitle);
    }
  };

  // --- Registration handlers ---
  const removeReg = async (id) => {
    if (!window.confirm(t.confirmDelete)) return;
    try {
      await deleteRegistration(id);
      toast.success(t.successTitle);
      load();
    } catch (e) {
      toast.error(t.errorTitle);
    }
  };

  // --- CSV export ---
  const REG_HEADERS = [
    { label: t.name, value: (r) => r.name },
    { label: t.email, value: (r) => r.email },
    { label: t.phone, value: (r) => r.phone },
    { label: t.festivity, value: (r) => r._festivity_name || "" },
    { label: t.tabSlots, value: (r) => r._slot_title || "" },
    { label: t.day, value: (r) => r._slot_day || "" },
    { label: t.time, value: (r) => r._slot_time || "" },
    { label: t.createdAt, value: (r) => new Date(r.created_at).toLocaleString() },
  ];

  const enrich = (regs) =>
    regs.map((r) => {
      const slot = flatSlots.find((s) => s.id === r.slot_id);
      return {
        ...r,
        _festivity_name: slot?.festivity_name || "",
        _slot_title: slot?.title || "",
        _slot_day: slot?.day || "",
        _slot_time: slot?.time || "",
      };
    });

  const exportAll = () => {
    if (registrations.length === 0) {
      toast.error(t.noData);
      return;
    }
    const csv = toCsv(enrich(registrations), REG_HEADERS);
    const stamp = new Date().toISOString().slice(0, 10);
    downloadCsv(`izen-emateak-${stamp}.csv`, csv);
    toast.success(t.successTitle);
  };

  const exportSlot = (slot) => {
    const regs = registrations.filter((r) => r.slot_id === slot.id);
    if (regs.length === 0) {
      toast.error(t.noData);
      return;
    }
    const csv = toCsv(enrich(regs), REG_HEADERS);
    const safeName = `${slot.festivity_name}-${slot.title}`
      .replace(/[^a-z0-9-]+/gi, "_")
      .slice(0, 60);
    downloadCsv(`${safeName}.csv`, csv);
    toast.success(t.successTitle);
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#FDFBF7] flex items-center justify-center">
        <div className="text-sm text-[#4B5563]" data-testid="admin-loading">...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FDFBF7]">
      <header className="border-b border-black/5 bg-white">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-5 flex items-center justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#0E7C7B]">Admin</p>
            <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#1F2937]">
              {t.adminTitle}
            </h1>
            <p className="text-sm text-[#4B5563]">{t.adminSubtitle}</p>
          </div>
          <div className="flex items-center gap-4">
            <Link
              to="/"
              data-testid="admin-back-link"
              className="inline-flex items-center gap-2 text-sm font-medium text-[#4B5563] hover:text-[#0E7C7B]"
            >
              <ArrowLeft className="w-4 h-4" /> {t.back}
            </Link>
            <button
              onClick={handleLogout}
              data-testid="admin-logout-button"
              className="inline-flex items-center gap-2 text-sm font-semibold text-[#0E7C7B] hover:text-[#0A5C5C]"
            >
              <LogOut className="w-4 h-4" /> {t.signOut}
            </button>
          </div>
        </div>
      </header>

      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8">
        <Tabs defaultValue="festivities" data-testid="admin-tabs">
          <TabsList className="bg-[#F5F2EA] rounded-xl p-1">
            <TabsTrigger
              value="festivities"
              data-testid="tab-festivities"
              className="rounded-lg data-[state=active]:bg-white data-[state=active]:text-[#1F2937]"
            >
              {t.tabFestivities}
            </TabsTrigger>
            <TabsTrigger
              value="slots"
              data-testid="tab-slots"
              className="rounded-lg data-[state=active]:bg-white data-[state=active]:text-[#1F2937]"
            >
              {t.tabSlots}
            </TabsTrigger>
            <TabsTrigger
              value="registrations"
              data-testid="tab-registrations"
              className="rounded-lg data-[state=active]:bg-white data-[state=active]:text-[#1F2937]"
            >
              {t.tabRegistrations}
            </TabsTrigger>
          </TabsList>

          {/* FESTIVITIES TAB */}
          <TabsContent value="festivities" className="mt-6">
            <div className="flex justify-end mb-3">
              <Button
                onClick={openNewFest}
                data-testid="add-festivity-button"
                className="rounded-xl bg-[#0E7C7B] hover:bg-[#0A5C5C] text-white font-semibold"
              >
                <Plus className="w-4 h-4 mr-2" /> {t.addFestivity}
              </Button>
            </div>
            <Card className="bg-white rounded-2xl border border-black/5 overflow-hidden">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-[60px]">#</TableHead>
                    <TableHead>{t.title}</TableHead>
                    <TableHead>{t.description}</TableHead>
                    <TableHead className="text-right">Aukerak</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {festivities.map((f, i) => (
                    <TableRow key={f.id} data-testid={`fest-row-${f.id}`}>
                      <TableCell>{i + 1}</TableCell>
                      <TableCell className="font-medium text-[#1F2937]">{f.name}</TableCell>
                      <TableCell className="text-[#4B5563]">{f.description}</TableCell>
                      <TableCell className="text-right">
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => openEditFest(f)}
                          data-testid={`fest-edit-${f.id}`}
                        >
                          <Pencil className="w-4 h-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => removeFest(f.id)}
                          data-testid={`fest-delete-${f.id}`}
                          className="text-[#0E7C7B] hover:text-[#0A5C5C]"
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                  {festivities.length === 0 && !loading && (
                    <TableRow>
                      <TableCell colSpan={4} className="text-center text-[#4B5563] py-8">
                        {t.noData}
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </Card>
          </TabsContent>

          {/* SLOTS TAB */}
          <TabsContent value="slots" className="mt-6">
            <div className="flex justify-end mb-3 gap-2">
              <Button
                onClick={handleRecompute}
                data-testid="recompute-button"
                variant="outline"
                className="rounded-xl border-[#2D5A4C]/30 text-[#2D5A4C] hover:bg-[#2D5A4C]/5 font-semibold"
              >
                <RefreshCw className="w-4 h-4 mr-2" /> {t.recompute}
              </Button>
              <Button
                onClick={openNewSlot}
                data-testid="add-slot-button"
                disabled={festivities.length === 0}
                className="rounded-xl bg-[#0E7C7B] hover:bg-[#0A5C5C] text-white font-semibold"
              >
                <Plus className="w-4 h-4 mr-2" /> {t.addSlot}
              </Button>
            </div>
            <Card className="bg-white rounded-2xl border border-black/5 overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t.festivity}</TableHead>
                    <TableHead>{t.title}</TableHead>
                    <TableHead>{t.day}</TableHead>
                    <TableHead>{t.time}</TableHead>
                    <TableHead>{t.capacity}</TableHead>
                    <TableHead>{t.registered}</TableHead>
                    <TableHead className="text-right">Aukerak</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {flatSlots.map((s) => (
                    <TableRow key={s.id} data-testid={`slot-row-${s.id}`}>
                      <TableCell className="text-[#4B5563]">{s.festivity_name}</TableCell>
                      <TableCell className="font-medium text-[#1F2937]">{s.title}</TableCell>
                      <TableCell>{s.day}</TableCell>
                      <TableCell>{s.time}</TableCell>
                      <TableCell>{s.capacity}</TableCell>
                      <TableCell>
                        <span
                          className={
                            s.registered_count >= s.capacity
                              ? "text-[#0E7C7B] font-semibold"
                              : "text-[#2D5A4C] font-semibold"
                          }
                        >
                          {s.registered_count} / {s.capacity}
                        </span>
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => exportSlot(s)}
                          data-testid={`slot-export-${s.id}`}
                          title={t.exportSlot}
                          disabled={s.registered_count === 0}
                          className="text-[#2D5A4C] hover:text-[#224439] disabled:opacity-40"
                        >
                          <Download className="w-4 h-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => openEditSlot(s)}
                          data-testid={`slot-edit-${s.id}`}
                        >
                          <Pencil className="w-4 h-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => removeSlot(s.id)}
                          data-testid={`slot-delete-${s.id}`}
                          className="text-[#0E7C7B] hover:text-[#0A5C5C]"
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                  {flatSlots.length === 0 && !loading && (
                    <TableRow>
                      <TableCell colSpan={7} className="text-center text-[#4B5563] py-8">
                        {t.noData}
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </Card>
          </TabsContent>

          {/* REGISTRATIONS TAB */}
          <TabsContent value="registrations" className="mt-6">
            <div className="flex justify-end mb-3">
              <Button
                onClick={exportAll}
                disabled={registrations.length === 0}
                data-testid="export-all-button"
                className="rounded-xl bg-[#2D5A4C] hover:bg-[#224439] text-white font-semibold disabled:opacity-50"
              >
                <Download className="w-4 h-4 mr-2" /> {t.exportAll}
              </Button>
            </div>
            <Card className="bg-white rounded-2xl border border-black/5 overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t.name}</TableHead>
                    <TableHead>{t.email}</TableHead>
                    <TableHead>{t.phone}</TableHead>
                    <TableHead>{t.festivity}</TableHead>
                    <TableHead>{t.tabSlots}</TableHead>
                    <TableHead>{t.createdAt}</TableHead>
                    <TableHead className="text-right">Aukerak</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {registrations.map((r) => {
                    const slot = flatSlots.find((s) => s.id === r.slot_id);
                    return (
                      <TableRow key={r.id} data-testid={`reg-row-${r.id}`}>
                        <TableCell className="font-medium text-[#1F2937]">{r.name}</TableCell>
                        <TableCell className="text-[#4B5563]">{r.email}</TableCell>
                        <TableCell className="text-[#4B5563]">{r.phone}</TableCell>
                        <TableCell>{slot?.festivity_name || "-"}</TableCell>
                        <TableCell>{slot?.title || "-"}</TableCell>
                        <TableCell className="text-[#4B5563] text-xs">
                          {new Date(r.created_at).toLocaleString()}
                        </TableCell>
                        <TableCell className="text-right">
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => removeReg(r.id)}
                            data-testid={`reg-delete-${r.id}`}
                            className="text-[#0E7C7B] hover:text-[#0A5C5C]"
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                  {registrations.length === 0 && !loading && (
                    <TableRow>
                      <TableCell colSpan={7} className="text-center text-[#4B5563] py-8">
                        {t.noData}
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </Card>
          </TabsContent>
        </Tabs>
      </div>

      {/* Festivity dialog */}
      <Dialog
        open={festDialog.open}
        onOpenChange={(open) => setFestDialog({ ...festDialog, open })}
      >
        <DialogContent className="bg-white rounded-2xl">
          <DialogHeader>
            <DialogTitle className="font-display">
              {festDialog.editing ? t.edit : t.addFestivity}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div>
              <Label>{t.title}</Label>
              <Input
                value={festForm.name}
                onChange={(e) => setFestForm({ ...festForm, name: e.target.value })}
                data-testid="fest-form-name"
                className="mt-1 rounded-lg"
              />
            </div>
            <div>
              <Label>{t.description}</Label>
              <Textarea
                value={festForm.description}
                onChange={(e) => setFestForm({ ...festForm, description: e.target.value })}
                data-testid="fest-form-description"
                className="mt-1 rounded-lg"
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="ghost"
              onClick={() => setFestDialog({ open: false, editing: null })}
              className="rounded-xl"
            >
              {t.cancel}
            </Button>
            <Button
              onClick={submitFest}
              data-testid="fest-form-save"
              className="rounded-xl bg-[#0E7C7B] hover:bg-[#0A5C5C] text-white"
            >
              {t.save}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Slot dialog */}
      <Dialog
        open={slotDialog.open}
        onOpenChange={(open) => setSlotDialog({ ...slotDialog, open })}
      >
        <DialogContent className="bg-white rounded-2xl">
          <DialogHeader>
            <DialogTitle className="font-display">
              {slotDialog.editing ? t.edit : t.addSlot}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div>
              <Label>{t.festivity}</Label>
              <Select
                value={slotForm.festivity_id}
                onValueChange={(v) => setSlotForm({ ...slotForm, festivity_id: v })}
                disabled={!!slotDialog.editing}
              >
                <SelectTrigger className="mt-1 rounded-lg" data-testid="slot-form-festivity">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {festivities.map((f) => (
                    <SelectItem key={f.id} value={f.id}>
                      {f.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>{t.title}</Label>
              <Input
                value={slotForm.title}
                onChange={(e) => setSlotForm({ ...slotForm, title: e.target.value })}
                data-testid="slot-form-title"
                className="mt-1 rounded-lg"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>{t.day}</Label>
                <Input
                  value={slotForm.day}
                  onChange={(e) => setSlotForm({ ...slotForm, day: e.target.value })}
                  data-testid="slot-form-day"
                  placeholder="2026-06-23"
                  className="mt-1 rounded-lg"
                />
              </div>
              <div>
                <Label>{t.time}</Label>
                <Input
                  value={slotForm.time}
                  onChange={(e) => setSlotForm({ ...slotForm, time: e.target.value })}
                  data-testid="slot-form-time"
                  placeholder="18:00 - 22:00"
                  className="mt-1 rounded-lg"
                />
              </div>
            </div>
            <div>
              <Label>{t.capacity}</Label>
              <Input
                type="number"
                min={1}
                value={slotForm.capacity}
                onChange={(e) => setSlotForm({ ...slotForm, capacity: e.target.value })}
                data-testid="slot-form-capacity"
                className="mt-1 rounded-lg"
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="ghost"
              onClick={() => setSlotDialog({ open: false, editing: null })}
              className="rounded-xl"
            >
              {t.cancel}
            </Button>
            <Button
              onClick={submitSlot}
              data-testid="slot-form-save"
              className="rounded-xl bg-[#0E7C7B] hover:bg-[#0A5C5C] text-white"
            >
              {t.save}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
