'use client';

import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import OutlinedInput from '@mui/material/OutlinedInput';
import Skeleton from '@mui/material/Skeleton';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { type FormEvent, type ReactNode, useId, useState } from 'react';
import { visuallyHidden } from '@/components/a11y/visuallyHidden';
import { useToast } from '@/components/feedback/Toaster';
import { FormField } from '@/components/form/FormField';
import { useLeaveWarning } from '@/components/form/useLeaveWarning';
import { DropZone } from '@/components/upload/DropZone';
import { useUploadQueue } from '@/components/upload/useUploadQueue';
import { useFormats, useLocale, useMessages } from '@/i18n/I18nProvider';
import { fileError, IMAGE_RULE, refusalOf } from '@/lib/files/file-rules';
import {
  fileSrc,
  type ImageKind,
  type Product,
  type ProductImage,
  type ProductImages,
  useImages,
  useRemoveImage,
  useSaveImageEdits,
  useUploadImage,
} from '../api';
import { NeededToPublish } from './NeededToPublish';
import { SortableGallery } from './SortableGallery';

/** The API's limits (images.schemas.ts). */
const GALLERY_MAX = 12;
const ALT_MAX = 200;

const HINT = { fontSize: 13, color: 'text.secondary' } as const;

/** The Images tab: the cover, then the gallery. */
export function ImagesSection({ product }: { product: Product }) {
  const images = useImages(product.id);
  const t = useMessages();
  if (images.isPending) {
    return (
      <Card
        role="status"
        aria-busy="true"
        aria-label={t.common.loading}
        sx={{ p: 6, display: 'flex', flexWrap: 'wrap', gap: 6 }}
      >
        <Skeleton
          variant="rounded"
          sx={{ flex: '1 1 300px', height: 'auto', aspectRatio: '4 / 3' }}
        />
        <Stack sx={{ flex: '1 1 220px', gap: 3 }}>
          <Skeleton variant="rounded" width={160} height={18} />
          <Skeleton variant="rounded" height={44} />
        </Stack>
      </Card>
    );
  }
  if (images.isError) {
    return (
      <Alert
        severity="error"
        action={
          <Button
            color="inherit"
            size="small"
            onClick={() => void images.refetch()}
          >
            {t.common.retry}
          </Button>
        }
      >
        {t.editor.images.loadError}
      </Alert>
    );
  }
  return <ImagesForm product={product} images={images.data} />;
}

/**
 * Uploads and removals are saved at once (the file has to travel anyway);
 * alt text and the gallery order wait for "Save changes".
 */
function ImagesForm({
  product,
  images,
}: {
  product: Product;
  images: ProductImages;
}) {
  const toast = useToast();
  const t = useMessages();
  const locale = useLocale();
  const words = t.editor.images;
  const fmt = useFormats();
  const upload = useUploadImage(product.id);
  const remove = useRemoveImage(product.id);
  const save = useSaveImageEdits(product.id);
  const coverQueue = useUploadQueue();
  const galleryQueue = useUploadQueue();
  const uid = useId();
  /** Alt text as edited, by image id. */
  const [alt, setAlt] = useState<Record<string, string>>({});
  /** The gallery's ids as reordered here, or null when not moved. */
  const [order, setOrder] = useState<string[] | null>(null);
  /** Why the files last chosen for each area weren't added. */
  const [rejected, setRejected] = useState<Record<ImageKind, ReactNode[]>>({
    cover: [],
    gallery: [],
  });
  const [announcement, setAnnouncement] = useState('');

  const { cover } = images;
  const gallery = inOrder(images.gallery, order);
  const altOf = (image: ProductImage) => alt[image.id] ?? image.altText ?? '';
  const editedAlt = [cover, ...images.gallery].filter(
    (image): image is ProductImage =>
      image !== null &&
      alt[image.id] !== undefined &&
      alt[image.id]?.trim() !== (image.altText ?? ''),
  );
  const moved = gallery.some(
    (image, index) => image.id !== images.gallery[index]?.id,
  );
  const dirty = editedAlt.length > 0 || moved;
  const uploading = coverQueue.active || galleryQueue.active;
  const busy = uploading || remove.isPending || save.isPending;
  const room = GALLERY_MAX - images.gallery.length;
  useLeaveWarning(dirty || uploading);

  const ids = {
    coverTitle: `${uid}-cover-title`,
    coverAlt: `${uid}-cover-alt`,
    coverChoose: `${uid}-cover-choose`,
    galleryTitle: `${uid}-gallery-title`,
    galleryChoose: `${uid}-gallery-choose`,
    card: (imageId: string, part: 'alt' | 'up' | 'down' | 'remove') =>
      `${uid}-${imageId}-${part}`,
  };
  // After React has drawn the change, so the element exists.
  const focus = (id: string) =>
    requestAnimationFrame(() => document.getElementById(id)?.focus());

  const choose = async (kind: ImageKind, files: File[]) => {
    if (files.length === 0) return;
    const reasons: ReactNode[] = [];
    let accepted = files.filter((file) => {
      const error = fileError(file, IMAGE_RULE, locale);
      if (error) reasons.push(error);
      return !error;
    });
    const limit = kind === 'cover' ? 1 : Math.max(room, 0);
    for (const file of accepted.slice(limit)) {
      reasons.push(
        kind === 'cover'
          ? words.coverIsOne(file.name)
          : words.galleryFull(file.name, GALLERY_MAX),
      );
    }
    accepted = accepted.slice(0, limit);
    const show = () => setRejected((now) => ({ ...now, [kind]: [...reasons] }));
    show();

    const queue = kind === 'cover' ? coverQueue : galleryQueue;
    const result = await queue.start(accepted, (file, progress) =>
      upload.mutateAsync({ file, kind, progress }),
    );
    for (const { file, error } of result.failed) {
      reasons.push(refusalOf(file, IMAGE_RULE, error, locale));
    }
    show();
    const added = result.uploaded.length;
    if (added > 0) {
      const message = kind === 'cover' ? words.coverSaved : words.added(added);
      toast.success(message);
      setAnnouncement(message);
    }
  };

  const removeImage = (image: ProductImage, message: string, then: string) => {
    remove.mutate(image.id, {
      onSuccess: () => {
        setAlt((edits) => {
          const rest = { ...edits };
          delete rest[image.id];
          return rest;
        });
        setAnnouncement(message);
        toast.success(message);
        focus(then);
      },
      onError: (error) => toast.error(error),
    });
  };

  const removeFromGallery = (index: number) => {
    const image = gallery[index];
    if (!image) return;
    const neighbour = gallery[index + 1] ?? gallery[index - 1];
    removeImage(
      image,
      words.imageRemoved,
      neighbour ? ids.card(neighbour.id, 'remove') : ids.galleryChoose,
    );
  };

  const move = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    const image = gallery[index];
    const other = gallery[target];
    if (!image || !other) return;
    const next = gallery.map((item) => item.id);
    next[index] = other.id;
    next[target] = image.id;
    setOrder(next);
    setAnnouncement(words.moved(target + 1, next.length));
    // The same button, unless the image reached the end it was moving to.
    const atEnd = direction < 0 ? target === 0 : target === next.length - 1;
    const keep = direction < 0 ? 'up' : 'down';
    const flip = direction < 0 ? 'down' : 'up';
    focus(ids.card(image.id, atEnd ? flip : keep));
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    save.mutate(
      {
        altTexts: editedAlt.map((image) => ({
          imageId: image.id,
          altText: (alt[image.id] ?? '').trim() || null,
        })),
        order: moved ? gallery.map((image) => image.id) : null,
      },
      {
        onSuccess: () => {
          setAlt({});
          setOrder(null);
          toast.success(t.editor.changesSaved);
        },
        onError: (error) => toast.error(error),
      },
    );
  };

  return (
    <Box
      component="form"
      noValidate
      onSubmit={submit}
      sx={{ display: 'flex', flexDirection: 'column', gap: 5 }}
    >
      <Card
        component="section"
        aria-labelledby={ids.coverTitle}
        sx={{ p: 6, display: 'flex', flexWrap: 'wrap', gap: 6 }}
      >
        {cover ? (
          <Box
            component="img"
            src={fileSrc(cover.file.url)}
            alt={altOf(cover)}
            sx={{
              flex: '1 1 300px',
              minWidth: 0,
              aspectRatio: '4 / 3',
              objectFit: 'cover',
              borderRadius: '10px',
              bgcolor: 'dpp.neutral',
              display: 'block',
            }}
          />
        ) : (
          <Box
            sx={{
              flex: '1 1 300px',
              minWidth: 0,
              aspectRatio: '4 / 3',
              borderRadius: '10px',
              border: '2px dashed',
              borderColor: 'error.main',
              color: 'dpp.errorStrong',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 1,
              p: 4,
              textAlign: 'center',
            }}
          >
            <Typography
              sx={{ fontSize: 15, fontWeight: 600, color: 'inherit' }}
            >
              {words.noCover}
            </Typography>
            <Typography sx={{ fontSize: 13, color: 'inherit' }}>
              {words.neededToPublish}
            </Typography>
          </Box>
        )}
        <Stack sx={{ flex: '1 1 220px', minWidth: 0, gap: 3 }}>
          <Stack sx={{ gap: 1 }}>
            <Typography id={ids.coverTitle} variant="h3" component="h2">
              <NeededToPublish>{words.cover}</NeededToPublish>
            </Typography>
            <Typography sx={HINT}>{words.coverHint}</Typography>
          </Stack>
          {cover && (
            <>
              <FormField id={ids.coverAlt} label={words.altText}>
                <OutlinedInput
                  id={ids.coverAlt}
                  value={altOf(cover)}
                  onChange={(event) =>
                    setAlt((edits) => ({
                      ...edits,
                      [cover.id]: event.target.value,
                    }))
                  }
                  placeholder={words.altPlaceholder}
                  inputProps={{ maxLength: ALT_MAX }}
                />
              </FormField>
              <Typography
                sx={{ ...HINT, fontSize: 12, overflowWrap: 'anywhere' }}
              >
                {cover.file.name} · {fmt.fileSize(cover.file.sizeBytes)}
              </Typography>
            </>
          )}
          <DropZone
            rule={IMAGE_RULE}
            prompt={cover ? words.dragNewImage : words.dragImage}
            choose={t.editor.chooseFile}
            purpose={cover ? words.toReplaceCover : words.forCover}
            onFiles={(files) => void choose('cover', files)}
            uploads={coverQueue.rows}
            onCancel={coverQueue.cancel}
            rejections={rejected.cover}
            disabled={busy && !coverQueue.active}
            chooseId={ids.coverChoose}
          />
          {cover && (
            <Box>
              <Button
                variant="outlined"
                color="error"
                aria-label={words.removeCover}
                disabled={busy}
                onClick={() =>
                  removeImage(cover, words.coverRemoved, ids.coverChoose)
                }
                sx={{ borderColor: 'dpp.dangerBorder' }}
              >
                {t.common.remove}
              </Button>
            </Box>
          )}
        </Stack>
      </Card>

      <Card
        component="section"
        aria-labelledby={ids.galleryTitle}
        sx={{ p: 6, display: 'flex', flexDirection: 'column', gap: 4 }}
      >
        <Stack sx={{ gap: 1 }}>
          <Typography id={ids.galleryTitle} variant="h3" component="h2">
            {words.gallery}
          </Typography>
          <Typography sx={HINT}>
            {words.optional}{' '}
            {gallery.length > 1 ? words.dragToReorder : words.upTo(GALLERY_MAX)}
          </Typography>
        </Stack>

        {room > 0 ? (
          <DropZone
            rule={IMAGE_RULE}
            multiple={room > 1}
            prompt={room > 1 ? words.dragImages(room) : words.dragImage}
            choose={room > 1 ? words.chooseFiles : t.editor.chooseFile}
            purpose={words.forGallery}
            hint={words.galleryRule}
            onFiles={(files) => void choose('gallery', files)}
            uploads={galleryQueue.rows}
            onCancel={galleryQueue.cancel}
            rejections={rejected.gallery}
            disabled={busy && !galleryQueue.active}
            chooseId={ids.galleryChoose}
          />
        ) : (
          <Typography id={ids.galleryChoose} tabIndex={-1} sx={HINT}>
            {words.galleryIsFull(GALLERY_MAX)}
          </Typography>
        )}

        {gallery.length > 0 ? (
          <SortableGallery
            images={gallery}
            altOf={altOf}
            onAltChange={(imageId, text) =>
              setAlt((edits) => ({ ...edits, [imageId]: text }))
            }
            onReorder={setOrder}
            onMove={move}
            onRemove={removeFromGallery}
            busy={busy}
            controlId={ids.card}
          />
        ) : (
          <Typography sx={{ fontSize: 14, color: 'text.secondary' }}>
            {words.noGallery}
          </Typography>
        )}
      </Card>

      <Box
        sx={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 3,
        }}
      >
        <Typography sx={HINT}>{words.savedAtOnce}</Typography>
        <Box
          sx={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            gap: 3,
          }}
        >
          {product.status === 'PUBLISHED' && (
            <Typography sx={HINT}>{t.editor.liveOnPublish}</Typography>
          )}
          <Button
            type="submit"
            color="inverse"
            loading={save.isPending}
            disabled={!dirty || uploading}
          >
            {t.editor.saveChanges}
          </Button>
        </Box>
      </Box>

      <Box aria-live="polite" sx={visuallyHidden}>
        {announcement}
      </Box>
    </Box>
  );
}

/** The gallery in the order edited here; images added meanwhile go last. */
function inOrder(
  gallery: ProductImage[],
  order: string[] | null,
): ProductImage[] {
  if (!order) return gallery;
  const byId = new Map(gallery.map((image) => [image.id, image]));
  const kept = order.flatMap((id) => byId.get(id) ?? []);
  const added = gallery.filter((image) => !order.includes(image.id));
  return [...kept, ...added];
}
