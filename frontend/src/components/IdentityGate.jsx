import React, { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Sparkles } from "lucide-react";
import { t } from "@/lib/i18n";

const emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function IdentityGate({ open, onSubmit, onClose, initial }) {
  const [form, setForm] = useState(
    initial || { name: "", email: "", phone: "" }
  );
  const [errors, setErrors] = useState({});

  const validate = () => {
    const e = {};
    if (!form.name.trim()) e.name = t.required;
    if (!form.email.trim()) e.email = t.required;
    else if (!emailRe.test(form.email)) e.email = t.invalidEmail;
    if (!form.phone.trim()) e.phone = t.required;
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleSubmit = (ev) => {
    ev.preventDefault();
    if (!validate()) return;
    onSubmit({
      name: form.name.trim(),
      email: form.email.trim(),
      phone: form.phone.trim(),
    });
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next && onClose) onClose();
      }}
    >
      <DialogContent
        className="sm:max-w-[460px] bg-white rounded-2xl border border-black/10"
        data-testid="identity-gate"
        onPointerDownOutside={(e) => e.preventDefault()}
        onEscapeKeyDown={(e) => e.preventDefault()}
      >
        <DialogHeader>
          <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.2em] text-[#0E7C7B]">
            <Sparkles className="w-3.5 h-3.5" /> {t.appTitle}
          </div>
          <DialogTitle className="font-display text-2xl text-[#1F2937]">
            {t.identityHeading}
          </DialogTitle>
          <DialogDescription className="text-[#4B5563]">
            {t.identitySubtitle}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} noValidate className="space-y-4 mt-2">
          <div>
            <Label htmlFor="ig-name" className="text-sm font-medium text-[#1F2937]">
              {t.name}
            </Label>
            <Input
              id="ig-name"
              data-testid="identity-name-input"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="mt-1 rounded-lg border-black/10 focus-visible:ring-[#0E7C7B]/30"
              autoFocus
            />
            {errors.name && (
              <p className="text-xs text-[#0E7C7B] mt-1">{errors.name}</p>
            )}
          </div>
          <div>
            <Label htmlFor="ig-email" className="text-sm font-medium text-[#1F2937]">
              {t.email}
            </Label>
            <Input
              id="ig-email"
              type="email"
              data-testid="identity-email-input"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              className="mt-1 rounded-lg border-black/10 focus-visible:ring-[#0E7C7B]/30"
            />
            {errors.email && (
              <p className="text-xs text-[#0E7C7B] mt-1">{errors.email}</p>
            )}
          </div>
          <div>
            <Label htmlFor="ig-phone" className="text-sm font-medium text-[#1F2937]">
              {t.phone}
            </Label>
            <Input
              id="ig-phone"
              type="tel"
              data-testid="identity-phone-input"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              className="mt-1 rounded-lg border-black/10 focus-visible:ring-[#0E7C7B]/30"
            />
            {errors.phone && (
              <p className="text-xs text-[#0E7C7B] mt-1">{errors.phone}</p>
            )}
          </div>

          <Button
            type="submit"
            data-testid="identity-submit-button"
            className="w-full rounded-xl bg-[#0E7C7B] text-white hover:bg-[#0A5C5C] font-semibold mt-2"
          >
            {t.identityContinue}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
