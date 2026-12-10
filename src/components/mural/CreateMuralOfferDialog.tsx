import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
  type RefObject,
} from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Camera, ImagePlus, Loader2, Send, Trash2, Upload } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { FieldError } from "@/components/site/AuthLayout";
import { maskPhoneBR } from "@/lib/format";
import { fieldErrors } from "@/lib/validation";
import {
  createMuralOffer,
  isValidMuralImage,
  muralOffersKey,
  offerSchema,
  updateMuralOffer,
  uploadMuralImage,
  type MuralOffer,
} from "@/lib/mural-ofertas";

type MemberInfo = {
  userId: string;
  nome: string;
  telefone: string;
  avatarUrl: string;
};

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  member: MemberInfo;
  existingOffer: MuralOffer | null;
};

type FormValues = {
  nome: string;
  profissao: string;
  descricao: string;
  whatsapp: string;
};

const emptyForm: FormValues = { nome: "", profissao: "", descricao: "", whatsapp: "" };

function PhotoPicker({
  title,
  hint,
  preview,
  round = false,
  onPick,
  onClear,
}: {
  title: string;
  hint: string;
  preview: string | null;
  round?: boolean;
  onPick: (file: File) => void;
  onClear: () => void;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const cameraRef = useRef<HTMLInputElement>(null);

  function handlePick(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (file) onPick(file);
  }

  return (
    <div className="flex flex-col items-center gap-2 text-center">
      <div
        className={
          round
            ? "size-24 overflow-hidden rounded-full border-2 border-primary/20 bg-muted"
            : "aspect-[16/10] w-full overflow-hidden rounded-xl border-2 border-primary/20 bg-muted"
        }
      >
        {preview ? (
          <img src={preview} alt={title} className="h-full w-full object-cover" />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-muted-foreground">
            <ImagePlus className="size-7" />
          </div>
        )}
      </div>
      <div>
        <p className="text-sm font-semibold">{title}</p>
        <p className="mt-0.5 text-xs text-muted-foreground">{hint}</p>
      </div>
      <div className="flex flex-wrap justify-center gap-2">
        <Button type="button" size="sm" variant="outline" onClick={() => fileRef.current?.click()}>
          <ImagePlus className="size-4" /> Galeria
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => cameraRef.current?.click()}
        >
          <Camera className="size-4" /> Câmera
        </Button>
        {preview && (
          <Button type="button" size="sm" variant="ghost" onClick={onClear}>
            <Trash2 className="size-4" /> Remover
          </Button>
        )}
      </div>
      <PhotoInputs refs={{ fileRef, cameraRef }} onChange={handlePick} title={title} />
    </div>
  );
}

function PhotoInputs({
  refs,
  onChange,
  title,
}: {
  refs: {
    fileRef: RefObject<HTMLInputElement | null>;
    cameraRef: RefObject<HTMLInputElement | null>;
  };
  onChange: (event: ChangeEvent<HTMLInputElement>) => void;
  title: string;
}) {
  return (
    <>
      <input
        ref={refs.fileRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/gif"
        className="hidden"
        aria-label={`Escolher ${title} do dispositivo`}
        onChange={onChange}
      />
      <input
        ref={refs.cameraRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/gif"
        capture="environment"
        className="hidden"
        aria-label={`Tirar ${title} com a câmera`}
        onChange={onChange}
      />
    </>
  );
}

export function CreateMuralOfferDialog({ open, onOpenChange, member, existingOffer }: Props) {
  const queryClient = useQueryClient();
  const [form, setForm] = useState<FormValues>(emptyForm);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);
  const avatarObjectUrl = useRef<string | null>(null);
  const imageObjectUrl = useRef<string | null>(null);

  useEffect(() => {
    if (!open) return;
    if (avatarObjectUrl.current) URL.revokeObjectURL(avatarObjectUrl.current);
    if (imageObjectUrl.current) URL.revokeObjectURL(imageObjectUrl.current);
    avatarObjectUrl.current = null;
    imageObjectUrl.current = null;
    setAvatarFile(null);
    setImageFile(null);
    setErrors({});

    if (existingOffer) {
      setForm({
        nome: existingOffer.nome,
        profissao: existingOffer.profissao,
        descricao: existingOffer.descricao,
        whatsapp: maskPhoneBR(existingOffer.whatsapp),
      });
      setAvatarUrl(existingOffer.avatar_url);
      setAvatarPreview(existingOffer.avatar_url);
      setImageUrl(existingOffer.imagem_url);
      setImagePreview(existingOffer.imagem_url);
    } else {
      setForm({
        nome: member.nome,
        profissao: "",
        descricao: "",
        whatsapp: maskPhoneBR(member.telefone),
      });
      setAvatarUrl(member.avatarUrl || null);
      setAvatarPreview(member.avatarUrl || null);
      setImageUrl(null);
      setImagePreview(null);
    }
  }, [open, existingOffer, member.nome, member.telefone, member.avatarUrl]);

  useEffect(() => {
    return () => {
      if (avatarObjectUrl.current) URL.revokeObjectURL(avatarObjectUrl.current);
      if (imageObjectUrl.current) URL.revokeObjectURL(imageObjectUrl.current);
    };
  }, []);

  function setField(field: keyof FormValues, value: string) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  function pickAvatar(file: File) {
    const error = isValidMuralImage(file);
    if (error) {
      toast.error(error);
      return;
    }
    if (avatarObjectUrl.current) URL.revokeObjectURL(avatarObjectUrl.current);
    const url = URL.createObjectURL(file);
    avatarObjectUrl.current = url;
    setAvatarFile(file);
    setAvatarPreview(url);
  }

  function clearAvatar() {
    if (avatarObjectUrl.current) URL.revokeObjectURL(avatarObjectUrl.current);
    avatarObjectUrl.current = null;
    setAvatarFile(null);
    setAvatarUrl(null);
    setAvatarPreview(null);
  }

  function pickImage(file: File) {
    const error = isValidMuralImage(file);
    if (error) {
      toast.error(error);
      return;
    }
    if (imageObjectUrl.current) URL.revokeObjectURL(imageObjectUrl.current);
    const url = URL.createObjectURL(file);
    imageObjectUrl.current = url;
    setImageFile(file);
    setImagePreview(url);
  }

  function clearImage() {
    if (imageObjectUrl.current) URL.revokeObjectURL(imageObjectUrl.current);
    imageObjectUrl.current = null;
    setImageFile(null);
    setImageUrl(null);
    setImagePreview(null);
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    const parsed = offerSchema.safeParse(form);
    if (!parsed.success) {
      setErrors(fieldErrors(parsed.error));
      return;
    }

    setErrors({});
    setSaving(true);
    try {
      const [finalAvatar, finalImage] = await Promise.all([
        avatarFile
          ? uploadMuralImage(member.userId, avatarFile, "avatar")
          : Promise.resolve(avatarUrl),
        imageFile
          ? uploadMuralImage(member.userId, imageFile, "oferta")
          : Promise.resolve(imageUrl),
      ]);

      const payload = {
        ...parsed.data,
        avatar_url: finalAvatar ?? null,
        imagem_url: finalImage ?? null,
      };

      if (existingOffer) {
        await updateMuralOffer(existingOffer.id, payload);
        toast.success("Oferta atualizada.");
      } else {
        await createMuralOffer(member.userId, payload);
        toast.success("Sua oferta foi publicada no mural!");
      }

      await queryClient.invalidateQueries({ queryKey: muralOffersKey });
      onOpenChange(false);
    } catch {
      toast.error("Não foi possível salvar sua oferta. Tente novamente.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{existingOffer ? "Editar oferta" : "Publicar oferta"}</DialogTitle>
          <DialogDescription>
            Divulgue seu serviço no mural. Você pode publicar quantas ofertas quiser.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={onSubmit} noValidate className="mt-2 space-y-4">
          <div className="grid gap-4 rounded-xl border border-border bg-muted/20 p-4 sm:grid-cols-[auto_1fr] sm:items-center">
            <PhotoPicker
              title="Sua foto"
              hint="Aparece no seu cartão"
              preview={avatarPreview}
              round
              onPick={pickAvatar}
              onClear={clearAvatar}
            />
            <PhotoPicker
              title="Imagem da oferta"
              hint="Ilustre o seu serviço"
              preview={imagePreview}
              onPick={pickImage}
              onClear={clearImage}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="mural-nome">Seu nome</Label>
              <Input
                id="mural-nome"
                value={form.nome}
                onChange={(event) => setField("nome", event.target.value)}
                autoComplete="name"
              />
              <FieldError message={errors["nome"]} />
            </div>
            <div>
              <Label htmlFor="mural-profissao">Profissão ou empresa</Label>
              <Input
                id="mural-profissao"
                value={form.profissao}
                onChange={(event) => setField("profissao", event.target.value)}
                placeholder="Ex.: Consultoria de marketing"
              />
              <FieldError message={errors["profissao"]} />
            </div>
            <div className="sm:col-span-2">
              <Label htmlFor="mural-whatsapp">WhatsApp (com DDD)</Label>
              <Input
                id="mural-whatsapp"
                value={form.whatsapp}
                onChange={(event) => setField("whatsapp", maskPhoneBR(event.target.value))}
                inputMode="tel"
                autoComplete="tel"
                placeholder="(11) 99999-0000"
              />
              <FieldError message={errors["whatsapp"]} />
            </div>
            <div className="sm:col-span-2">
              <Label htmlFor="mural-descricao">Descrição da oferta</Label>
              <Textarea
                id="mural-descricao"
                value={form.descricao}
                onChange={(event) => setField("descricao", event.target.value)}
                rows={5}
                maxLength={2000}
                placeholder="Conte o que você oferece, para quem e como entrar em contato."
              />
              <FieldError message={errors["descricao"]} />
            </div>
          </div>

          <DialogFooter className="gap-2">
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
              Cancelar
            </Button>
            <Button type="submit" variant="hero" disabled={saving}>
              {saving ? (
                <Loader2 className="size-4 animate-spin" />
              ) : existingOffer ? (
                <Send className="size-4" />
              ) : (
                <Upload className="size-4" />
              )}
              {existingOffer ? "Salvar alterações" : "Publicar oferta"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
