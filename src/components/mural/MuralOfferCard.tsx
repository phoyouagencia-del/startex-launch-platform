import { useState } from "react";
import { ImageOff, Loader2, MessageCircle, Pencil, Trash2 } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { initials } from "@/lib/community";
import { whatsappLink, type MuralOffer } from "@/lib/mural-ofertas";

type Props = {
  offer: MuralOffer;
  isMine?: boolean;
  onEdit?: () => void;
  onDelete?: () => Promise<void>;
};

export function MuralOfferCard({ offer, isMine = false, onEdit, onDelete }: Props) {
  const [deleting, setDeleting] = useState(false);
  const waLink = whatsappLink(offer.whatsapp);

  async function handleDelete() {
    if (!onDelete) return;
    setDeleting(true);
    try {
      await onDelete();
    } finally {
      setDeleting(false);
    }
  }

  return (
    <article className="flex h-full flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-card transition-transform hover:-translate-y-0.5">
      <div className="aspect-[16/10] bg-surface-raised">
        {offer.imagem_url ? (
          <img
            src={offer.imagem_url}
            alt={`Oferta de ${offer.nome}`}
            className="h-full w-full object-cover"
            loading="lazy"
          />
        ) : (
          <div className="flex h-full items-center justify-center text-muted-foreground">
            <ImageOff className="size-9" />
          </div>
        )}
      </div>

      <div className="flex flex-1 flex-col p-5">
        <div className="flex items-center gap-3">
          <Avatar className="size-12 shrink-0 border-2 border-primary/20">
            {offer.avatar_url ? <AvatarImage src={offer.avatar_url} alt={offer.nome} /> : null}
            <AvatarFallback>{initials(offer.nome)}</AvatarFallback>
          </Avatar>
          <div className="min-w-0">
            <h3 className="truncate font-display text-base font-bold leading-tight">
              {offer.nome}
            </h3>
            {offer.profissao && (
              <p className="mt-0.5 truncate text-xs font-medium text-primary">{offer.profissao}</p>
            )}
          </div>
        </div>

        <p className="mt-4 line-clamp-6 whitespace-pre-line text-sm leading-relaxed text-muted-foreground">
          {offer.descricao}
        </p>

        <div className="mt-auto flex flex-wrap gap-2 border-t border-border pt-4">
          {waLink && (
            <Button asChild size="sm" variant="hero" className="flex-1">
              <a href={waLink} target="_blank" rel="noreferrer">
                <MessageCircle className="size-4" /> Falar no WhatsApp
              </a>
            </Button>
          )}

          {isMine && onEdit && (
            <Button type="button" size="sm" variant="outline" onClick={onEdit}>
              <Pencil className="size-4" /> Editar
            </Button>
          )}

          {isMine && onDelete && (
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button type="button" size="sm" variant="ghost" disabled={deleting}>
                  {deleting ? (
                    <Loader2 className="size-4 animate-spin" />
                  ) : (
                    <Trash2 className="size-4" />
                  )}
                  Excluir
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Excluir esta oferta?</AlertDialogTitle>
                  <AlertDialogDescription>
                    Essa ação não pode ser desfeita. A oferta será removida do mural.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancelar</AlertDialogCancel>
                  <AlertDialogAction onClick={handleDelete}>Excluir oferta</AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          )}
        </div>
      </div>
    </article>
  );
}
