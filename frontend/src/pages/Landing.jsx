import React, { useEffect, useMemo, useState } from "react";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ArrowDown, MapPin, Sparkles, UserCheck } from "lucide-react";
import { toast } from "sonner";
import SlotCard from "@/components/SlotCard";
import IdentityGate from "@/components/IdentityGate";
import CartBar from "@/components/CartBar";
import ResultsDialog from "@/components/ResultsDialog";
import { fetchFestivities, createRegistration } from "@/lib/api";
import { t } from "@/lib/i18n";

const STORAGE_KEY = "jaietako_identity_v1";

export default function Landing() {
  const [festivities, setFestivities] = useState([]);
  const [loading, setLoading] = useState(true);

  // Identity (persistent)
  const [identity, setIdentity] = useState(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  });
  const [identityOpen, setIdentityOpen] = useState(!identity);

  // Selection (in-memory)
  const [selectedIds, setSelectedIds] = useState(new Set());

  // Submit / results
  const [submitting, setSubmitting] = useState(false);
  const [results, setResults] = useState([]);
  const [resultsOpen, setResultsOpen] = useState(false);

  // Accordion default — auto-expand a festivity if ?festivity=<id> is in URL
  const initialOpenIds = useMemo(() => {
    if (typeof window === "undefined") return [];
    const params = new URLSearchParams(window.location.search);
    const fid = params.get("festivity");
    return fid ? [fid] : [];
  }, []);
  const [openIds, setOpenIds] = useState(initialOpenIds);

  const load = async () => {
    try {
      const data = await fetchFestivities();
      setFestivities(data);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    const interval = setInterval(load, 10000);
    return () => clearInterval(interval);
     
  }, []);

  // Once festivities load, if a deep link was used, default-open that one and scroll to it.
  useEffect(() => {
    if (festivities.length === 0) return;
    if (initialOpenIds.length > 0) {
      // already set initial open ids; just scroll
      const id = initialOpenIds[0];
      const el = document.querySelector(`[data-testid="festivity-${id}"]`);
      if (el) {
        setTimeout(() => el.scrollIntoView({ behavior: "smooth", block: "start" }), 200);
      }
    } else if (openIds.length === 0) {
      setOpenIds([festivities[0].id]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [festivities.length]);

  const handleIdentitySubmit = (data) => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    setIdentity(data);
    setIdentityOpen(false);
  };

  const handleChangeIdentity = () => {
    setIdentityOpen(true);
  };

  const toggleSlot = (slot) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(slot.id)) next.delete(slot.id);
      else next.add(slot.id);
      return next;
    });
  };

  // flat list of selected slot objects with festivity info
  const selectedSlots = useMemo(() => {
    const out = [];
    festivities.forEach((f) =>
      (f.slots || []).forEach((s) => {
        if (selectedIds.has(s.id)) {
          out.push({ ...s, festivity_name: f.name });
        }
      })
    );
    return out;
  }, [festivities, selectedIds]);

  const handleSubmitAll = async () => {
    if (!identity || selectedSlots.length === 0) return;
    setSubmitting(true);
    const responses = await Promise.all(
      selectedSlots.map((slot) =>
        createRegistration({
          slot_id: slot.id,
          name: identity.name,
          email: identity.email,
          phone: identity.phone,
        })
          .then(() => ({ ok: true, slot, festivity_name: slot.festivity_name }))
          .catch((err) => ({
            ok: false,
            full: err?.response?.status === 409,
            slot,
            festivity_name: slot.festivity_name,
          }))
      )
    );
    setSubmitting(false);
    setResults(responses);
    setResultsOpen(true);

    const ok = responses.filter((r) => r.ok).length;
    const full = responses.filter((r) => !r.ok).length;
    if (ok > 0 && full === 0) toast.success(t.successTitle, { description: t.successMsg });
    else if (ok > 0) toast.warning(t.successTitle, { description: t.resultsSubtitlePartial });
    else toast.error(t.errorFullTitle, { description: t.resultsSubtitleNone });

    // Remove successfully-registered slots from selection so user can keep choosing
    const successIds = new Set(responses.filter((r) => r.ok).map((r) => r.slot.id));
    setSelectedIds((prev) => {
      const next = new Set(prev);
      successIds.forEach((id) => next.delete(id));
      // Also remove failed-full ones so they don't stay stuck
      responses.filter((r) => !r.ok && r.full).forEach((r) => next.delete(r.slot.id));
      return next;
    });

    // Refresh capacities
    load();
  };

  const totalSlots = useMemo(
    () => festivities.reduce((acc, f) => acc + (f.slots?.length || 0), 0),
    [festivities]
  );

  const scrollToList = () => {
    document
      .getElementById("festivities-list")
      ?.scrollIntoView({ behavior: "smooth" });
  };

  return (
    <div className="min-h-screen bg-[#FDFBF7] pb-32">
      {/* HERO */}
      <section className="relative overflow-hidden">
        <div className="absolute inset-0">
          {/* Solidarity / union — deep teal to turquoise gradient */}
          <div className="absolute inset-0 bg-gradient-to-br from-[#0A3A3A] via-[#0E7C7B] to-[#2EB6A8]" />
          {/* Soft cyan highlight */}
          <div
            className="absolute inset-0"
            style={{
              background:
                "radial-gradient(ellipse at 30% 20%, rgba(140,230,225,0.35), transparent 55%)",
            }}
          />
          {/* Fade to page bg at the bottom for seamless transition */}
          <div className="absolute inset-x-0 bottom-0 h-32 bg-gradient-to-b from-transparent to-[#FDFBF7]" />
          <div className="grain-overlay" />
        </div>

        <div className="relative max-w-3xl mx-auto px-4 sm:px-6 pt-14 sm:pt-24 pb-12 sm:pb-24 flex flex-col items-center text-center">
          <h1
            data-testid="hero-heading"
            className="font-display text-3xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight text-white leading-[1.1]"
          >
            {t.heroHeading}
          </h1>

          <div
            data-testid="hero-intro"
            className="mt-6 sm:mt-8 max-w-2xl text-left sm:text-center space-y-3 text-white/95 text-sm sm:text-base leading-relaxed"
          >
            <p className="font-bold">
              Ikasturte honetan, azken urteotan bezala famili bakoitzak 2 jai +
              Herri Urrats egin behar du derrigorrez. Lan taldeetan izena eman
              ez duten familiek 3. jai batean eman beharko dute izena.
            </p>
            <p>
              Cette année comme lors des dernières années scolaires chaque
              famille devra obligatoirement travailler lors de 2 fêtes + Herri
              Urrats. Les familles qui n'auront pas donné leur nom dans les
              groupes de travail devront le faire en 3 fêtes.
            </p>
            <p className="italic">
              En este curso, como en los ultimos años cada familia debera
              trabajar en 2 fiestas + Herri Urrats de forma obligatoria. Las
              familias que no hayan dado su nombre en los grupos de trabajo
              tendrán que hacerlo en 3 fiestas.
            </p>
            <p className="pt-2 border-t border-white/20">
              Ezin da jai berdineko bi lan txandetan izena eman / Il est
              impossible de s'inscrire dans deux groupes d'une même fête / No
              se puede dar el nombre en dos turnos de una misma fiesta
            </p>
          </div>

          <div className="mt-7 sm:mt-9 flex flex-wrap items-center justify-center gap-3">
            <Button
              data-testid="hero-scroll-button"
              onClick={scrollToList}
              className="rounded-xl bg-white text-[#0E7C7B] hover:bg-white/90 font-bold px-5 sm:px-6 py-5 sm:py-6 shadow-lg"
            >
              {t.scrollCta} <ArrowDown className="ml-2 w-4 h-4" />
            </Button>
            <div className="text-white/90 text-xs sm:text-sm">
              <span className="font-semibold text-white">{festivities.length}</span>{" "}
              jaiak ·{" "}
              <span className="font-semibold text-white">{totalSlots}</span>{" "}
              txandak
            </div>
          </div>
        </div>
      </section>

      {/* IDENTITY BAR (after identity is filled) */}
      {identity && (
        <div className="max-w-3xl mx-auto px-4 sm:px-6 mt-4 sm:mt-6">
          <div
            data-testid="identity-bar"
            className="bg-white border border-black/5 rounded-2xl px-4 sm:px-5 py-3 flex flex-wrap items-center justify-between gap-3"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-full bg-[#2D5A4C]/10 text-[#2D5A4C] flex items-center justify-center shrink-0">
                <UserCheck className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#4B5563]">
                  {t.loggedAs}
                </p>
                <p className="text-sm font-medium text-[#1F2937] truncate">
                  {identity.name}{" "}
                  <span className="text-[#4B5563] font-normal">
                    · {identity.email}
                  </span>
                </p>
              </div>
            </div>
            <button
              onClick={handleChangeIdentity}
              data-testid="change-identity-button"
              className="text-xs font-semibold text-[#0E7C7B] hover:text-[#0A5C5C] uppercase tracking-wider"
            >
              {t.changeIdentity}
            </button>
          </div>
        </div>
      )}

      {/* FESTIVITIES LIST */}
      <section
        id="festivities-list"
        className="max-w-3xl mx-auto px-4 sm:px-6 mt-6 sm:mt-8"
      >
        {loading ? (
          <div className="space-y-3" data-testid="loading-skeleton">
            {[...Array(4)].map((_, i) => (
              <Skeleton key={i} className="h-16 rounded-2xl bg-[#F5F2EA]" />
            ))}
          </div>
        ) : festivities.length === 0 ? (
          <div className="bg-white rounded-2xl p-10 text-center border border-black/5">
            <p className="text-[#4B5563]">{t.noData}</p>
          </div>
        ) : (
          <Accordion
            type="multiple"
            value={openIds}
            onValueChange={setOpenIds}
            className="space-y-3"
            data-testid="festivities-accordion"
          >
            {festivities.map((fest, idx) => {
              const selectedInFest = (fest.slots || []).filter((s) =>
                selectedIds.has(s.id)
              ).length;
              return (
                <AccordionItem
                  key={fest.id}
                  value={fest.id}
                  data-testid={`festivity-${fest.id}`}
                  className="bg-white border border-black/5 rounded-2xl px-5 sm:px-6 overflow-hidden"
                >
                  <AccordionTrigger className="hover:no-underline py-5">
                    <div className="flex items-center gap-3 sm:gap-4 text-left flex-1 min-w-0">
                      <div className="w-9 h-9 shrink-0 rounded-full bg-[#0E7C7B]/10 text-[#0E7C7B] flex items-center justify-center font-display font-bold">
                        {idx + 1}
                      </div>
                      <div className="min-w-0 flex-1">
                        <h2 className="font-display text-base sm:text-xl font-semibold text-[#1F2937] truncate">
                          {fest.name}
                        </h2>
                        {fest.description ? (
                          <p className="text-xs sm:text-sm text-[#4B5563] truncate">
                            {fest.description}
                          </p>
                        ) : null}
                      </div>
                      <div className="ml-auto pr-2 flex items-center gap-2 shrink-0">
                        {selectedInFest > 0 && (
                          <span
                            className="inline-flex items-center justify-center w-6 h-6 text-[11px] font-bold rounded-full bg-[#2D5A4C] text-white"
                            data-testid={`festivity-selected-badge-${fest.id}`}
                          >
                            {selectedInFest}
                          </span>
                        )}
                        <span className="text-xs text-[#4B5563]">
                          {fest.slots?.length || 0} txandak
                        </span>
                      </div>
                    </div>
                  </AccordionTrigger>
                  <AccordionContent>
                    <div className="grid grid-cols-1 gap-3 pb-5">
                      {(fest.slots || []).map((slot, i) => (
                        <SlotCard
                          key={slot.id}
                          slot={slot}
                          index={i}
                          selected={selectedIds.has(slot.id)}
                          onToggle={toggleSlot}
                        />
                      ))}
                      {(!fest.slots || fest.slots.length === 0) && (
                        <p className="text-sm text-[#4B5563] py-2">
                          {t.noData}
                        </p>
                      )}
                    </div>
                  </AccordionContent>
                </AccordionItem>
              );
            })}
          </Accordion>
        )}
      </section>

      {/* FOOTER */}
      <footer className="border-t border-black/5 mt-10">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 py-6 sm:py-8 flex items-center justify-center gap-4">
          <div className="flex items-center gap-2 text-sm text-[#4B5563]">
            <MapPin className="w-4 h-4 text-[#0E7C7B]" />
            <span>{t.footer}</span>
          </div>
        </div>
      </footer>

      {/* Identity gate */}
      <IdentityGate
        open={identityOpen}
        initial={identity}
        onSubmit={handleIdentitySubmit}
        onClose={identity ? () => setIdentityOpen(false) : undefined}
      />

      {/* Cart bar */}
      {identity && (
        <CartBar
          count={selectedIds.size}
          submitting={submitting}
          onSubmit={handleSubmitAll}
        />
      )}

      {/* Results dialog */}
      <ResultsDialog
        open={resultsOpen}
        onOpenChange={setResultsOpen}
        results={results}
      />
    </div>
  );
}
