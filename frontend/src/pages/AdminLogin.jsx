import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { Loader2, Lock } from "lucide-react";
import { t } from "@/lib/i18n";
import { adminLogin, setToken } from "@/lib/api";

export default function AdminLogin() {
  const navigate = useNavigate();
  const [form, setForm] = useState({ email: "", password: "" });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (ev) => {
    ev.preventDefault();
    if (!form.email.trim() || !form.password) {
      setError(t.required);
      return;
    }
    setSubmitting(true);
    setError("");
    try {
      const data = await adminLogin(form.email.trim(), form.password);
      setToken(data.token);
      toast.success(t.successTitle);
      navigate("/admin");
    } catch (err) {
      const status = err?.response?.status;
      if (status === 429) {
        setError(t.tooManyAttempts);
      } else if (status === 401) {
        setError(t.invalidCredentials);
      } else {
        setError(err?.response?.data?.detail || t.errorMsg);
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FDFBF7] flex items-center justify-center px-4">
      <Card
        className="w-full max-w-md bg-white rounded-2xl border border-black/5 p-8 shadow-sm"
        data-testid="admin-login-card"
      >
        <div className="flex justify-center mb-5">
          <div className="w-14 h-14 rounded-full bg-[#0E7C7B]/10 text-[#0E7C7B] flex items-center justify-center">
            <Lock className="w-6 h-6" />
          </div>
        </div>
        <div className="text-center mb-6">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#0E7C7B]">
            Admin
          </p>
          <h1 className="font-display text-2xl font-semibold text-[#1F2937] mt-1">
            {t.adminLoginHeading}
          </h1>
          <p className="text-sm text-[#4B5563] mt-1">{t.adminLoginSubtitle}</p>
        </div>

        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <div>
            <Label htmlFor="al-email" className="text-sm font-medium text-[#1F2937]">
              {t.email}
            </Label>
            <Input
              id="al-email"
              type="email"
              data-testid="admin-email-input"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              className="mt-1 rounded-lg border-black/10 focus-visible:ring-[#0E7C7B]/30"
              autoFocus
            />
          </div>
          <div>
            <Label htmlFor="al-password" className="text-sm font-medium text-[#1F2937]">
              {t.password}
            </Label>
            <Input
              id="al-password"
              type="password"
              data-testid="admin-password-input"
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              className="mt-1 rounded-lg border-black/10 focus-visible:ring-[#0E7C7B]/30"
            />
          </div>

          {error && (
            <div
              data-testid="admin-login-error"
              className="bg-[#0E7C7B]/10 text-[#0E7C7B] text-sm rounded-lg px-3 py-2 border border-[#0E7C7B]/20"
            >
              {error}
            </div>
          )}

          <Button
            type="submit"
            disabled={submitting}
            data-testid="admin-login-submit"
            className="w-full rounded-xl bg-[#0E7C7B] hover:bg-[#0A5C5C] text-white font-semibold"
          >
            {submitting ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" /> {t.signingIn}
              </>
            ) : (
              t.signIn
            )}
          </Button>
        </form>
      </Card>
    </div>
  );
}
