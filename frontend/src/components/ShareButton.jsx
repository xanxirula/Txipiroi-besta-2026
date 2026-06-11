import React from "react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Share2, MessageCircle, Link2 } from "lucide-react";
import { toast } from "sonner";
import { t } from "@/lib/i18n";

export default function ShareButton({ festivity, testIdSuffix = "" }) {
  const url = `${window.location.origin}${window.location.pathname}?festivity=${festivity.id}`;
  const text = `${t.shareMessage.replace("{fest}", festivity.name)} ${url}`;

  const handleNative = async () => {
    try {
      if (navigator.share) {
        await navigator.share({ title: festivity.name, text, url });
      }
    } catch {
      // user cancelled
    }
  };

  const handleWhatsapp = () => {
    const w = window.open(
      `https://wa.me/?text=${encodeURIComponent(text)}`,
      "_blank"
    );
    if (!w) {
      // popup blocked → toast
      toast.error(t.errorTitle);
    }
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      toast.success(t.shareCopied);
    } catch {
      toast.error(t.errorTitle);
    }
  };

  // If Web Share API is available (mobile mostly), use it directly without dropdown
  const useNative =
    typeof navigator !== "undefined" && typeof navigator.share === "function";

  if (useNative) {
    return (
      <button
        onClick={(e) => {
          e.stopPropagation();
          handleNative();
        }}
        data-testid={`share-button-${testIdSuffix || festivity.id}`}
        className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-[#F5F2EA] text-[#4B5563] hover:bg-[#EAE5D9] hover:text-[#0E7C7B] transition-colors"
        aria-label={t.share}
      >
        <Share2 className="w-4 h-4" />
      </button>
    );
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          onClick={(e) => e.stopPropagation()}
          data-testid={`share-button-${testIdSuffix || festivity.id}`}
          className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-[#F5F2EA] text-[#4B5563] hover:bg-[#EAE5D9] hover:text-[#0E7C7B] transition-colors"
          aria-label={t.share}
        >
          <Share2 className="w-4 h-4" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="bg-white rounded-xl">
        <DropdownMenuItem
          onClick={handleWhatsapp}
          data-testid={`share-whatsapp-${festivity.id}`}
          className="cursor-pointer"
        >
          <MessageCircle className="w-4 h-4 mr-2 text-[#25D366]" />
          {t.shareWhatsapp}
        </DropdownMenuItem>
        <DropdownMenuItem
          onClick={handleCopy}
          data-testid={`share-copy-${festivity.id}`}
          className="cursor-pointer"
        >
          <Link2 className="w-4 h-4 mr-2 text-[#4B5563]" />
          {t.shareCopyLink}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
