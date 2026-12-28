import { useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  CheckCircle2,
  Image as ImageIcon,
  Loader2,
  Pencil,
  Plus,
  Trash2,
  Upload,
  Video,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { BannerImage, BannerVideo } from "@/components/banners/BannerCarousel";
import { useAdminBanners } from "@/hooks/use-banners";
import { supabase } from "@/integrations/supabase/client";
import {
  BANNER_DESKTOP_RATIO_LABEL,
  BANNER_MOBILE_RATIO_LABEL,
  BANNER_MOBILE_RECOMMENDED_HEIGHT,
  BANNER_MOBILE_RECOMMENDED_WIDTH,
  BANNER_RECOMMENDED_HEIGHT,
  BANNER_RECOMMENDED_WIDTH,
  MAX_BANNER_IMAGE_BYTES,
  adminBannersKey,
  bannersKey,
  evaluateBannerArtwork,
  isValidBannerImage,
  isValidBannerVideoFile,
  isValidBannerVideoResolution,
  uploadBannerImage,
  uploadBannerVideo,
  type Banner,
} from "@/lib/banners";

function normalizeLink(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  return /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
}

function readVideoSize(file: File): Promise<{ width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const video = document.createElement("video");
    video.preload = "metadata";
    video.onloadedmetadata = () => {
      resolve({ width: video.videoWidth, height: video.videoHeight });
      URL.revokeObjectURL(url);
    };
    video.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("unreadable"));
    };
    video.src = url;
  });
}

function readImageSize(file: File): Promise<{ width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      resolve({ width: img.naturalWidth, height: img.naturalHeight });
      URL.revokeObjectURL(url);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("unreadable"));
    };
    img.src = url;
  });
}

function ArtworkFeedback({
  info,
  context,
}: {
  info: { width: number; height: number } | null;
  context: "desktop" | "mobile";
}) {
  if (!info) return null;
  const result = evaluateBannerArtwork(info.width, info.height, {
    ratioLabel: context === "desktop" ? BANNER_DESKTOP_RATIO_LABEL : BANNER_MOBILE_RATIO_LABEL,
    recommendedWidth:
      context === "desktop" ? BANNER_RECOMMENDED_WIDTH : BANNER_MOBILE_RECOMMENDED_WIDTH,
    recommendedHeight:
      context === "desktop" ? BANNER_RECOMMENDED_HEIGHT : BANNER_MOBILE_RECOMMENDED_HEIGHT,
    context,
  });
  return (
    <p
      className={`flex items-start gap-1.5 text-xs ${
        result.ok ? "text-emerald-600 dark:text-emerald-400" : "text-amber-600 dark:text-amber-400"
      }`}
    >
      {result.ok ? (
        <CheckCircle2 className="mt-0.5 size-3.5 shrink-0" />
      ) : (
        <AlertTriangle className="mt-0.5 size-3.5 shrink-0" />
      )}
      <span>{result.message}</span>
    </p>
  );
}

function toOrder(value: string): number {
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
}

export function AdminBanners() {
  const queryClient = useQueryClient();
  const banners = useAdminBanners(true);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Banner | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadingMobile, setUploadingMobile] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const mobileFileRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLInputElement>(null);
  const [videoPath, setVideoPath] = useState("");
  const [uploadingVideo, setUploadingVideo] = useState(false);

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [linkUrl, setLinkUrl] = useState("");
  const [sortOrder, setSortOrder] = useState("0");
  const [imagePath, setImagePath] = useState("");
  const [mobileImagePath, setMobileImagePath] = useState("");
  const [imageInfo, setImageInfo] = useState<{ width: number; height: number } | null>(null);
  const [mobileImageInfo, setMobileImageInfo] = useState<{
    width: number;
    height: number;
  } | null>(null);
  const [active, setActive] = useState(true);

  function invalidate() {
    queryClient.invalidateQueries({ queryKey: adminBannersKey });
    queryClient.invalidateQueries({ queryKey: bannersKey });
  }

  function openNew() {
    setEditing(null);
    setTitle("");
    setDescription("");
    setLinkUrl("");
    setSortOrder("0");
    setImagePath("");
    setMobileImagePath("");
    setImageInfo(null);
    setMobileImageInfo(null);
    setVideoPath("");
    setActive(true);
    setOpen(true);
  }

  function openEdit(banner: Banner) {
    setEditing(banner);
    setTitle(banner.title || "");
    setDescription(banner.description || "");
    setLinkUrl(banner.link_url || "");
    setSortOrder(String(banner.sort_order ?? 0));
    setImagePath(banner.image_url || "");
    setMobileImagePath(banner.mobile_image_url || "");
    setImageInfo(null);
    setMobileImageInfo(null);
    setVideoPath(banner.video_url || "");
    setActive(banner.active);
    setOpen(true);
  }

  async function onUpload(file: File) {
    const problem = isValidBannerImage(file);
    if (problem) {
      toast.error(problem);
      return;
    }
    setUploading(true);
    try {
      try {
        setImageInfo(await readImageSize(file));
      } catch {
        setImageInfo(null);
      }
      const path = await uploadBannerImage(file);
      setImagePath(path);
      toast.success("Imagem para computador enviada.");
    } catch {
      toast.error("Falha no upload da imagem. Verifique o bucket 'capas' e as permissões.");
    } finally {
      setUploading(false);
    }
  }

  async function onUploadMobile(file: File) {
    const problem = isValidBannerImage(file);
    if (problem) {
      toast.error(problem);
      return;
    }
    setUploadingMobile(true);
    try {
      try {
        setMobileImageInfo(await readImageSize(file));
      } catch {
        setMobileImageInfo(null);
      }
      const path = await uploadBannerImage(file);
      setMobileImagePath(path);
      toast.success("Imagem para celular enviada.");
    } catch {
      toast.error(
        "Falha no upload da imagem do celular. Verifique o bucket 'capas' e as permissões.",
      );
    } finally {
      setUploadingMobile(false);
    }
  }

  async function onUploadVideo(file: File) {
    const problem = isValidBannerVideoFile(file);
    if (problem) {
      toast.error(problem);
      return;
    }
    try {
      const { width, height } = await readVideoSize(file);
      const sizeProblem = isValidBannerVideoResolution(width, height);
      if (sizeProblem) {
        toast.error(sizeProblem);
        return;
      }
    } catch {
      // Some formats (e.g. MOV) can't be inspected in every browser; let the upload continue.
    }
    setUploadingVideo(true);
    try {
      const path = await uploadBannerVideo(file);
      setVideoPath(path);
      toast.success("Vídeo enviado.");
    } catch (e) {
      const detail = e instanceof Error ? e.message : "";
      toast.error(
        detail ? `Falha no envio do vídeo: ${detail}` : "Falha no envio do vídeo. Tente novamente.",
      );
    } finally {
      setUploadingVideo(false);
    }
  }

  async function save() {
    if (!imagePath.trim() && !mobileImagePath.trim() && !videoPath.trim()) {
      toast.error("Envie ao menos uma imagem (computador ou celular) ou um vídeo para o banner.");
      return;
    }
    setSaving(true);
    const payload = {
      title: title.trim(),
      description,
      link_url: normalizeLink(linkUrl),
      sort_order: toOrder(sortOrder),
      image_url: imagePath.trim() || null,
      mobile_image_url: mobileImagePath.trim() || null,
      video_url: videoPath.trim() || null,
      active,
    };
    const query = editing
      ? supabase
          .from("banners")
          .update(payload as never)
          .eq("id", editing.id)
      : supabase.from("banners").insert(payload as never);
    const { error } = await query;
    setSaving(false);
    if (error) {
      const missingColumn = /mobile_image_url|schema cache/i.test(error.message || "");
      toast.error(
        missingColumn
          ? "Falta a coluna de imagem mobile no banco. Rode o script SQL sql/banners-mobile.sql no SQL Editor do Supabase e tente salvar novamente."
          : error.message
            ? `Erro ao salvar banner: ${error.message}`
            : "Erro ao salvar banner. Verifique se a tabela 'banners' existe.",
      );
      return;
    }
    toast.success(editing ? "Banner atualizado." : "Banner criado.");
    setOpen(false);
    invalidate();
  }

  async function remove(banner: Banner) {
    if (!confirm("Excluir este banner?")) return;
    const { error } = await supabase.from("banners").delete().eq("id", banner.id);
    if (error) {
      toast.error("Não foi possível excluir o banner.");
      return;
    }
    toast.success("Banner excluído.");
    invalidate();
  }

  async function toggleActive(banner: Banner) {
    const { error } = await supabase
      .from("banners")
      .update({ active: !banner.active })
      .eq("id", banner.id);
    if (error) {
      toast.error("Não foi possível alterar a visibilidade.");
      return;
    }
    invalidate();
  }

  return (
    <div>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-semibold">Banners</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Os banners aparecem no topo da aba Programas. Você pode enviar uma arte para o
            computador (proporção 16:5, ex.: 1920 × 600 px) e outra específica para o celular
            (proporção 4:3, ex.: 1200 × 900 px). Os banners ativos aparecem para todos os alunos.
          </p>
        </div>
        <Button onClick={openNew}>
          <Plus className="size-4" /> Novo banner
        </Button>
      </div>

      {banners.isLoading && <Skeleton className="mt-4 h-40 w-full rounded-2xl" />}
      {banners.isError && (
        <p className="mt-4 text-sm text-destructive">
          Não foi possível carregar banners (a tabela 'banners' pode não existir).
        </p>
      )}

      {banners.data && (
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          {banners.data.length === 0 && (
            <p className="text-muted-foreground">Nenhum banner cadastrado.</p>
          )}
          {banners.data.map((banner) => (
            <div
              key={banner.id}
              className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4 sm:flex-row"
            >
              <div className="flex shrink-0 items-start gap-2">
                <div className="w-40 space-y-1">
                  <div className="aspect-[16/5] w-full overflow-hidden rounded-lg border border-border/60 bg-surface-raised">
                    {banner.video_url ? (
                      <BannerVideo
                        value={banner.video_url}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <BannerImage
                        value={banner.image_url || banner.mobile_image_url}
                        alt={banner.title || "Banner no computador"}
                        className="h-full w-full object-cover"
                      />
                    )}
                  </div>
                  <p className="text-[10px] text-muted-foreground">Computador (16:5)</p>
                </div>
                <div className="w-20 space-y-1">
                  <div className="aspect-[4/3] w-full overflow-hidden rounded-lg border border-border/60 bg-surface-raised">
                    {banner.video_url ? (
                      <BannerVideo
                        value={banner.video_url}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <BannerImage
                        value={banner.mobile_image_url || banner.image_url}
                        alt={banner.title || "Banner no celular"}
                        className="h-full w-full object-cover"
                      />
                    )}
                  </div>
                  <p className="text-[10px] text-muted-foreground">Celular (4:3)</p>
                </div>
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant={banner.active ? "default" : "secondary"}>
                    {banner.active ? "Publicado" : "Rascunho"}
                  </Badge>
                  {banner.mobile_image_url && <Badge variant="outline">Arte mobile</Badge>}
                  <span className="text-xs text-muted-foreground">Ordem {banner.sort_order}</span>
                </div>
                <p className="mt-1 truncate font-semibold">{banner.title || "Banner sem título"}</p>
                {banner.description && (
                  <p className="line-clamp-2 text-sm text-muted-foreground">{banner.description}</p>
                )}
                {banner.link_url && (
                  <p className="mt-1 truncate text-xs text-primary">{banner.link_url}</p>
                )}
                <div className="mt-2 flex flex-wrap gap-1">
                  <Button size="sm" variant="outline" onClick={() => openEdit(banner)}>
                    <Pencil className="size-4" /> Editar
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => toggleActive(banner)}>
                    {banner.active ? "Despublicar" : "Publicar"}
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => remove(banner)}>
                    <Trash2 className="size-4" />
                  </Button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>{editing ? "Editar banner" : "Novo banner"}</DialogTitle>
          </DialogHeader>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <Label>Título (opcional)</Label>
              <Input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Ex.: Imersão de vendas"
              />
            </div>
            <div className="sm:col-span-2">
              <Label>Descrição (opcional)</Label>
              <Textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={3}
                placeholder="Informações ou chamada do evento divulgado no banner."
              />
            </div>
            <div className="sm:col-span-2">
              <Label>Link ao clicar (opcional)</Label>
              <Input
                value={linkUrl}
                onChange={(e) => setLinkUrl(e.target.value)}
                placeholder="https://... ou /eventos"
              />
              <p className="mt-1 text-xs text-muted-foreground">
                Use um endereço completo (https://) ou deixe em branco.
              </p>
            </div>
            <div>
              <Label>Ordem</Label>
              <Input
                type="number"
                min={0}
                value={sortOrder}
                onChange={(e) => setSortOrder(e.target.value)}
                inputMode="numeric"
              />
              <p className="mt-1 text-xs text-muted-foreground">Menor número aparece primeiro.</p>
            </div>
            <div className="flex items-center gap-2 self-start sm:mt-6">
              <Switch checked={active} onCheckedChange={setActive} />
              <Label>Publicado (visível na aba Programas)</Label>
            </div>

            <div className="sm:col-span-2 space-y-3 rounded-xl border border-border p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Label>Imagem para computador (desktop)</Label>
                <Badge variant="secondary">Proporção {BANNER_DESKTOP_RATIO_LABEL}</Badge>
              </div>
              <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
                <div className="aspect-[16/5] w-full overflow-hidden rounded-xl border border-border bg-surface-raised sm:max-w-[320px]">
                  <BannerImage
                    value={imagePath || mobileImagePath}
                    alt="Prévia do banner no computador"
                    className="h-full w-full object-cover"
                  />
                </div>
                <div className="flex-1 space-y-3">
                  <div className="flex flex-wrap gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => fileRef.current?.click()}
                      disabled={uploading}
                    >
                      {uploading ? (
                        <Loader2 className="size-4 animate-spin" />
                      ) : (
                        <Upload className="size-4" />
                      )}
                      {uploading
                        ? "Enviando..."
                        : imagePath
                          ? "Trocar imagem do computador"
                          : "Enviar imagem do computador"}
                    </Button>
                    {imagePath && !uploading && (
                      <Button
                        type="button"
                        variant="ghost"
                        onClick={() => {
                          setImagePath("");
                          setImageInfo(null);
                        }}
                      >
                        <X className="size-4" /> Remover
                      </Button>
                    )}
                  </div>
                  <input
                    ref={fileRef}
                    type="file"
                    accept="image/jpeg,image/png"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) void onUpload(file);
                      e.target.value = "";
                    }}
                  />
                  <ArtworkFeedback info={imageInfo} context="desktop" />
                  {!imagePath && !mobileImagePath && !videoPath && (
                    <p className="flex items-center gap-1 text-xs text-muted-foreground">
                      <ImageIcon className="size-3" /> Envie uma imagem ou um vídeo para o banner.
                    </p>
                  )}
                </div>
              </div>
              <div className="space-y-1.5 rounded-lg bg-muted/50 p-3 text-xs leading-relaxed text-muted-foreground">
                <p className="font-medium text-foreground">
                  Qual proporção usar: 16:5 (largura 16 para altura 5 — faixa horizontal larga).
                </p>
                <p>
                  Tamanho recomendado: {BANNER_RECOMMENDED_WIDTH} × {BANNER_RECOMMENDED_HEIGHT} px
                  (mínimo sugerido: 1280 × 400 px).
                </p>
                <p>Formatos: JPG ou PNG, até {MAX_BANNER_IMAGE_BYTES / (1024 * 1024)} MB.</p>
                <p>
                  Dica: evite colocar textos ou logos importantes encostados nas bordas. Na parte de
                  baixo pode aparecer o título e a descrição do banner por cima da arte.
                </p>
              </div>
            </div>

            <div className="sm:col-span-2 space-y-3 rounded-xl border border-primary/30 bg-primary/5 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Label>Imagem para celular (mobile) — opcional, recomendado</Label>
                <Badge>Proporção {BANNER_MOBILE_RATIO_LABEL}</Badge>
              </div>
              <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
                <div className="w-44 shrink-0 space-y-1.5">
                  <div className="aspect-[4/3] w-full overflow-hidden rounded-xl border border-border bg-surface-raised">
                    <BannerImage
                      value={mobileImagePath || imagePath}
                      alt="Prévia do banner no celular"
                      className="h-full w-full object-cover"
                    />
                  </div>
                  <p className="text-center text-[11px] text-muted-foreground">
                    {mobileImagePath ? "Arte própria do celular" : "Prévia usando imagem do PC"}
                  </p>
                </div>
                <div className="flex-1 space-y-3">
                  <div className="flex flex-wrap gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => mobileFileRef.current?.click()}
                      disabled={uploadingMobile}
                    >
                      {uploadingMobile ? (
                        <Loader2 className="size-4 animate-spin" />
                      ) : (
                        <Upload className="size-4" />
                      )}
                      {uploadingMobile
                        ? "Enviando..."
                        : mobileImagePath
                          ? "Trocar imagem do celular"
                          : "Enviar imagem do celular"}
                    </Button>
                    {mobileImagePath && !uploadingMobile && (
                      <Button
                        type="button"
                        variant="ghost"
                        onClick={() => {
                          setMobileImagePath("");
                          setMobileImageInfo(null);
                        }}
                      >
                        <X className="size-4" /> Remover imagem do celular
                      </Button>
                    )}
                  </div>
                  <input
                    ref={mobileFileRef}
                    type="file"
                    accept="image/jpeg,image/png"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) void onUploadMobile(file);
                      e.target.value = "";
                    }}
                  />
                  <ArtworkFeedback info={mobileImageInfo} context="mobile" />
                  <p className="text-xs text-muted-foreground">
                    {mobileImagePath
                      ? "No celular, esta arte será exibida em 4:3 inteira."
                      : "Sem arte específica do celular: no celular será usada a imagem do computador, cortando as laterais."}
                  </p>
                </div>
              </div>
              <div className="space-y-1.5 rounded-lg bg-background/80 p-3 text-xs leading-relaxed text-muted-foreground">
                <p className="font-medium text-foreground">
                  Qual proporção usar: {BANNER_MOBILE_RATIO_LABEL} (largura 4 para altura 3 —
                  formato mais quadrado, feito para a tela do celular).
                </p>
                <p>
                  Tamanho recomendado: {BANNER_MOBILE_RECOMMENDED_WIDTH} ×{" "}
                  {BANNER_MOBILE_RECOMMENDED_HEIGHT} px (mínimo sugerido: 800 × 600 px).
                </p>
                <p>
                  Por que enviar uma arte separada? A imagem do computador (16:5) é muito larga e
                  comprida: ao colocá-la no espaço 4:3 do celular, as laterais são cortadas e o
                  texto fica pequeno. Com uma arte em 4:3, tudo aparece completo e legível.
                </p>
                <p>
                  Deixe uma margem de segurança nas bordas para textos e logos, e lembre que a parte
                  inferior pode receber o título/descrição do banner por cima. Se você só enviar a
                  arte do celular, ela também aparece no computador como reserva.
                </p>
              </div>
            </div>

            <div className="sm:col-span-2 space-y-2 rounded-xl border border-border p-3">
              <Label>Vídeo do banner (opcional, até 4K)</Label>
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                <div className="aspect-[16/5] w-full max-w-xs overflow-hidden rounded-xl bg-surface-raised">
                  {videoPath ? (
                    <BannerVideo value={videoPath} className="h-full w-full object-cover" />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-muted-foreground">
                      <Video className="size-8" />
                    </div>
                  )}
                </div>
                <div className="flex-1 space-y-2">
                  <div className="flex flex-wrap gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => videoRef.current?.click()}
                      disabled={uploadingVideo}
                    >
                      {uploadingVideo ? (
                        <Loader2 className="size-4 animate-spin" />
                      ) : (
                        <Upload className="size-4" />
                      )}
                      {uploadingVideo ? "Enviando vídeo..." : "Enviar vídeo"}
                    </Button>
                    {videoPath && !uploadingVideo && (
                      <Button type="button" variant="ghost" onClick={() => setVideoPath("")}>
                        <X className="size-4" /> Remover vídeo
                      </Button>
                    )}
                  </div>
                  <input
                    ref={videoRef}
                    type="file"
                    accept="video/mp4,video/webm,video/quicktime"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) void onUploadVideo(file);
                      e.target.value = "";
                    }}
                  />
                  <p className="text-xs text-muted-foreground">
                    Formatos: MP4, WebM ou MOV. Resolução máxima 4K (3840 × 2160), até 2 GB.
                  </p>
                  <p className="text-xs text-muted-foreground">
                    O vídeo toca sem som e em repetição no lugar da imagem (16:5 no computador e 4:3
                    no celular, cortando as bordas se necessário). Arquivos grandes podem demorar
                    para enviar e carregar.
                  </p>
                </div>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>
              Cancelar
            </Button>
            <Button
              onClick={() => void save()}
              disabled={saving || uploading || uploadingMobile || uploadingVideo}
            >
              {saving ? "Salvando..." : "Salvar banner"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
