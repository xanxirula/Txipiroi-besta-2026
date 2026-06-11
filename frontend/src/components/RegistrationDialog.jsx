import React, { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { Loader2, CheckCircle2 } from "lucide-react";
import { t } from "@/lib/i18n";
import { createRegistration } from "@/lib/api";

const emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function RegistrationDialog({ open, onOpenChange, slot, festivity, onSuccess }) {
  const [form, setForm] = useState({ name: "", email: "", phone: "" });
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [confirmed, setConfirmed] = useState(false);

  const reset = () => {
    setForm({ name: "", email: "", phone: "" });
    setErrors({});
    setSubmitting(false);
    setConfirmed(false);
  };

  const handleClose = (next) => {
    if (!next) reset();
    onOpenChange(next);
  };

  const validate = () => {
    const e = {};
    if (!form.name.trim()) e.name = t.required;
    if (!form.email.trim()) e.email = t.required;
    else if (!emailRe.test(form.email)) e.email = t.invalidEmail;
    if (!form.phone.trim()) e.phone = t.required;
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleSubmit = async (ev) => {
    ev.preventDefault();
    if (!validate() || !slot) return;
    setSubmitting(true);
    try {
      await createRegistration({
        slot_id: slot.id,
        name: form.name.trim(),
        email: form.email.trim(),
        phone: form.phone.trim(),
      });
      setConfirmed(true);
      toast.success(t.successTitle, { description: t.successMsg });
      onSuccess && onSuccess();
    } catch (err) {
      const status = err?.response?.status;
      if (status === 409) {
        toast.error(t.errorFullTitle, { description: t.errorFullMsg });
        onSuccess && onSuccess(); // refresh capacities
      } else {
        toast.error(t.errorTitle, { description: err?.response?.data?.detail || t.errorMsg });
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (!slot) return null;

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent
        className="sm:max-w-[480px] bg-white rounded-2xl border border-black/10"
        data-testid="registration-dialog"
      >
        {!confirmed ? (
          <>
            <DialogHeader>
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#0E7C7B]">
                {festivity?.name}
              </p>
              <DialogTitle className="font-display text-2xl text-[#1F2937]">
                {slot.title}
              </DialogTitle>
              <DialogDescription className="text-[#4B5563]">
                {slot.day} · {slot.time}
              </DialogDescription>
            </DialogHeader>

            <form onSubmit={handleSubmit} noValidate className="space-y-4 mt-2" data-testid="registration-form">
              <div>
                <Label htmlFor="name" className="text-sm font-medium text-[#1F2937]">
                  {t.name}
                </Label>
                <Input
                  id="name"
                  data-testid="form-name-input"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="mt-1 rounded-lg border-black/10 focus-visible:ring-[#0E7C7B]/30"
                />
                {errors.name && <p className="text-xs text-[#0E7C7B] mt-1">{errors.name}</p>}
              </div>
              <div>
                <Label htmlFor="email" className="text-sm font-medium text-[#1F2937]">
                  {t.email}
                </Label>
                <Input
                  id="email"
                  type="email"
                  data-testid="form-email-input"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  className="mt-1 rounded-lg border-black/10 focus-visible:ring-[#0E7C7B]/30"
                />
                {errors.email && <p className="text-xs text-[#0E7C7B] mt-1">{errors.email}</p>}
              </div>
              <div>
                <Label htmlFor="phone" className="text-sm font-medium text-[#1F2937]">
                  {t.phone}
                </Label>
                <Input
                  id="phone"
                  type="tel"
                  data-testid="form-phone-input"
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  className="mt-1 rounded-lg border-black/10 focus-visible:ring-[#0E7C7B]/30"
                />
                {errors.phone && <p className="text-xs text-[#0E7C7B] mt-1">{errors.phone}</p>}
              </div>

              <DialogFooter className="gap-2 pt-2">
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => handleClose(false)}
                  data-testid="form-cancel-button"
                  className="rounded-xl"
                >
                  {t.cancel}
                </Button>
                <Button
                  type="submit"
                  disabled={submitting}
                  data-testid="form-submit-button"
                  className="rounded-xl bg-[#0E7C7B] text-white hover:bg-[#0A5C5C] font-semibold"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" /> {t.submitting}
                    </>
                  ) : (
                    t.submit
                  )}
                </Button>
              </DialogFooter>
            </form>
          </>
        ) : (
          <div className="py-6 text-center" data-testid="registration-confirmed">
            <div className="mx-auto w-14 h-14 rounded-full bg-[#2D5A4C]/10 flex items-center justify-center mb-4">
              <CheckCircle2 className="w-8 h-8 text-[#2D5A4C]" />
            </div>
            <h3 className="font-display text-2xl text-[#1F2937] mb-1">{t.confirmHeading}</h3>
            <p className="text-[#4B5563] text-sm mb-5">{t.confirmSubtitle}</p>

            <div className="text-left bg-[#F5F2EA] rounded-xl p-4 space-y-2 text-sm">
              <div className="flex justify-between"><span className="text-[#4B5563]">{t.confirmFestivity}</span><span className="font-medium text-[#1F2937]">{festivity?.name}</span></div>
              <div className="flex justify-between"><span className="text-[#4B5563]">{t.confirmSlot}</span><span className="font-medium text-[#1F2937]">{slot.title}</span></div>
              <div className="flex justify-between"><span className="text-[#4B5563]">{t.confirmDay}</span><span className="font-medium text-[#1F2937]">{slot.day}</span></div>
              <div className="flex justify-between"><span className="text-[#4B5563]">{t.confirmTime}</span><span className="font-medium text-[#1F2937]">{slot.time}</span></div>
            </div>

            <Button
              onClick={() => handleClose(false)}
              data-testid="confirmation-close-button"
              className="mt-5 rounded-xl bg-[#0E7C7B] text-white hover:bg-[#0A5C5C] font-semibold"
            >
              {t.close}
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
