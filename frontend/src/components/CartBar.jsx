import React from "react";
import { Button } from "@/components/ui/button";
import { Loader2, Send, ShoppingBag } from "lucide-react";
import { t } from "@/lib/i18n";

export default function CartBar({ count, onSubmit, submitting }) {
  return (
    <div
      className="fixed bottom-0 left-0 right-0 z-40 pointer-events-none"
      data-testid="cart-bar"
    >
      <div className="max-w-3xl mx-auto px-4 sm:px-6 pb-4 sm:pb-6">
        <div
          className={`pointer-events-auto rounded-2xl border shadow-xl backdrop-blur-md transition-all duration-300 ${
            count > 0
              ? "bg-[#1F2937]/95 border-white/10 translate-y-0 opacity-100"
              : "bg-white/95 border-black/10 translate-y-2 opacity-95"
          }`}
        >
          <div className="flex items-center justify-between gap-3 p-3 sm:p-4">
            <div className="flex items-center gap-3 min-w-0">
              <div
                className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                  count > 0 ? "bg-white/10 text-white" : "bg-[#F5F2EA] text-[#4B5563]"
                }`}
              >
                <ShoppingBag className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                {count > 0 ? (
                  <>
                    <p className="text-[10px] sm:text-xs font-bold uppercase tracking-[0.2em] text-white/60">
                      {t.cartCount}
                    </p>
                    <p className="font-display text-xl sm:text-2xl font-bold text-white leading-tight">
                      {count}
                    </p>
                  </>
                ) : (
                  <p className="text-sm text-[#4B5563] truncate">{t.cartEmpty}</p>
                )}
              </div>
            </div>

            <Button
              onClick={onSubmit}
              disabled={count === 0 || submitting}
              data-testid="cart-submit-button"
              className={
                count > 0
                  ? "rounded-xl bg-[#0E7C7B] hover:bg-[#0A5C5C] text-white font-semibold px-4 sm:px-6 py-5 sm:py-6"
                  : "rounded-xl bg-[#E5E7EB] text-[#9CA3AF] cursor-not-allowed hover:bg-[#E5E7EB] px-4 sm:px-6 py-5 sm:py-6"
              }
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  <span className="hidden sm:inline">{t.cartSubmitting}</span>
                </>
              ) : (
                <>
                  <Send className="w-4 h-4 mr-2" />
                  <span className="hidden sm:inline">{t.cartSubmit}</span>
                  <span className="sm:hidden">{t.submit}</span>
                </>
              )}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
