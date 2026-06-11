import React from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Calendar, Clock, Users, Check, Plus } from "lucide-react";
import { t } from "@/lib/i18n";

export default function SlotCard({ slot, selected, onToggle, index = 0 }) {
  const remaining = Math.max(0, slot.capacity - slot.registered_count);
  const pct = slot.capacity > 0 ? (slot.registered_count / slot.capacity) * 100 : 0;
  const isFull = remaining === 0;

  let barColor = "bg-[#2D5A4C]";
  if (isFull) barColor = "bg-[#0E7C7B]";
  else if (pct >= 66) barColor = "bg-[#D97706]";

  const cardOutline = selected
    ? "border-[#0E7C7B]/40 ring-2 ring-[#0E7C7B]/15"
    : "border-black/5";

  return (
    <Card
      data-testid={`slot-card-${slot.id}`}
      className={`slot-card fade-up p-5 sm:p-6 bg-white border ${cardOutline} rounded-2xl transition-all`}
      style={{ animationDelay: `${index * 40}ms` }}
    >
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex-1 min-w-0">
          <h3 className="font-display text-lg sm:text-xl font-semibold text-[#1F2937] truncate">
            {slot.title}
          </h3>
          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-[#4B5563]">
            <span className="inline-flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5" /> {slot.day}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5" /> {slot.time}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Users className="w-3.5 h-3.5" /> {slot.capacity}
            </span>
          </div>
        </div>

        <div className="sm:text-right shrink-0">
          {isFull ? (
            <Badge
              data-testid={`slot-badge-full-${slot.id}`}
              className="bg-[#0E7C7B]/10 text-[#0E7C7B] hover:bg-[#0E7C7B]/10 border border-[#0E7C7B]/20 font-semibold"
            >
              {t.slotFull}
            </Badge>
          ) : (
            <div className="text-sm">
              <span className="font-display font-bold text-2xl text-[#1F2937]">
                {remaining}
              </span>
              <span className="text-[#4B5563] ml-1">/ {slot.capacity}</span>
              <p className="text-xs text-[#4B5563] -mt-0.5">{t.slotAvailable}</p>
            </div>
          )}
        </div>
      </div>

      <div className="mt-4">
        <div className="h-2 w-full rounded-full bg-[#EAE5D9] overflow-hidden">
          <div
            className={`${barColor} h-full transition-all duration-500`}
            style={{ width: `${Math.min(100, pct)}%` }}
            data-testid={`slot-progress-${slot.id}`}
          />
        </div>
      </div>

      <div className="mt-4">
        <Button
          data-testid={`slot-toggle-button-${slot.id}`}
          onClick={() => onToggle(slot)}
          disabled={isFull}
          className={
            isFull
              ? "w-full rounded-xl bg-[#E5E7EB] text-[#9CA3AF] cursor-not-allowed hover:bg-[#E5E7EB]"
              : selected
                ? "w-full rounded-xl bg-[#2D5A4C] hover:bg-[#224439] text-white font-semibold"
                : "w-full rounded-xl bg-[#0E7C7B] hover:bg-[#0A5C5C] text-white font-semibold"
          }
        >
          {isFull ? (
            t.slotFull
          ) : selected ? (
            <>
              <Check className="w-4 h-4 mr-2" /> {t.selected}
            </>
          ) : (
            <>
              <Plus className="w-4 h-4 mr-2" /> {t.select}
            </>
          )}
        </Button>
      </div>
    </Card>
  );
}
