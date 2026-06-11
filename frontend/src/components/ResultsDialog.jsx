import React from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { CheckCircle2, AlertCircle, XCircle } from "lucide-react";
import { t } from "@/lib/i18n";

export default function ResultsDialog({ open, onOpenChange, results }) {
  const successes = results.filter((r) => r.ok);
  const fails = results.filter((r) => !r.ok);

  let subtitle = t.resultsSubtitleAll;
  let HeaderIcon = CheckCircle2;
  let headerColor = "text-[#2D5A4C]";
  let headerBg = "bg-[#2D5A4C]/10";
  if (fails.length > 0 && successes.length > 0) {
    subtitle = t.resultsSubtitlePartial;
    HeaderIcon = AlertCircle;
    headerColor = "text-[#D97706]";
    headerBg = "bg-[#D97706]/10";
  } else if (fails.length > 0 && successes.length === 0) {
    subtitle = t.resultsSubtitleNone;
    HeaderIcon = XCircle;
    headerColor = "text-[#0E7C7B]";
    headerBg = "bg-[#0E7C7B]/10";
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="sm:max-w-[520px] bg-white rounded-2xl border border-black/10 max-h-[85vh] overflow-y-auto"
        data-testid="results-dialog"
      >
        <DialogHeader>
          <div
            className={`mx-auto w-14 h-14 rounded-full ${headerBg} flex items-center justify-center mb-2`}
          >
            <HeaderIcon className={`w-8 h-8 ${headerColor}`} />
          </div>
          <DialogTitle className="font-display text-2xl text-[#1F2937] text-center">
            {t.resultsHeading}
          </DialogTitle>
          <DialogDescription className="text-[#4B5563] text-center">
            {subtitle}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-2 mt-2" data-testid="results-list">
          {results.map((r, i) => (
            <div
              key={i}
              className="bg-[#F5F2EA] rounded-xl px-4 py-3 text-sm flex items-start gap-3"
              data-testid={`result-row-${r.slot.id}`}
            >
              {r.ok ? (
                <CheckCircle2 className="w-5 h-5 text-[#2D5A4C] shrink-0 mt-0.5" />
              ) : r.full ? (
                <AlertCircle className="w-5 h-5 text-[#0E7C7B] shrink-0 mt-0.5" />
              ) : (
                <XCircle className="w-5 h-5 text-[#0E7C7B] shrink-0 mt-0.5" />
              )}
              <div className="min-w-0 flex-1">
                <p className="text-xs text-[#0E7C7B] font-bold uppercase tracking-wider">
                  {r.festivity_name}
                </p>
                <p className="font-medium text-[#1F2937] truncate">
                  {r.slot.title}
                </p>
                <p className="text-xs text-[#4B5563]">
                  {r.slot.day} · {r.slot.time}
                </p>
                <p
                  className={`text-xs font-semibold mt-1 ${
                    r.ok ? "text-[#2D5A4C]" : "text-[#0E7C7B]"
                  }`}
                >
                  {r.ok
                    ? t.resultSuccess
                    : r.full
                      ? t.resultFull
                      : t.resultError}
                </p>
              </div>
            </div>
          ))}
        </div>

        <DialogFooter className="mt-3 gap-2">
          <Button
            onClick={() => onOpenChange(false)}
            data-testid="results-close-button"
            className="rounded-xl bg-[#0E7C7B] text-white hover:bg-[#0A5C5C] font-semibold w-full sm:w-auto"
          >
            {t.close}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
