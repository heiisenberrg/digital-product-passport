'use client';

import AddOutlined from '@mui/icons-material/AddOutlined';
import CloseOutlined from '@mui/icons-material/CloseOutlined';
import KeyboardArrowDownOutlined from '@mui/icons-material/KeyboardArrowDownOutlined';
import KeyboardArrowUpOutlined from '@mui/icons-material/KeyboardArrowUpOutlined';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import IconButton from '@mui/material/IconButton';
import OutlinedInput from '@mui/material/OutlinedInput';
import Skeleton from '@mui/material/Skeleton';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import {
  type ChangeEvent,
  type FormEvent,
  useId,
  useRef,
  useState,
} from 'react';
import { visuallyHidden } from '@/components/a11y/visuallyHidden';
import { useToast } from '@/components/feedback/Toaster';
import { FormField } from '@/components/form/FormField';
import { useLeaveWarning } from '@/components/form/useLeaveWarning';
import { ApiError } from '@/lib/api/client';
import { formatFileSize } from '@/lib/format/number';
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

/** The API's limits (files/uploads.ts, images.schemas.ts). */
const ACCEPTED = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_BYTES = 5 * 1024 * 1024;
const GALLERY_MAX = 12;
const ALT_MAX = 200;

const HINT = { fontSize: 13, color: 'text.secondary' } as const;

/** The Images tab: the cover, then the gallery. */
export function ImagesSection({ product }: { product: Product }) {
  const images = useImages(product.id);
  if (images.isPending) {
    return (
      <Card
        role="status"
        aria-busy="true"
        aria-label="Loading"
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
            Try again
          </Button>
        }
      >
        Couldn’t load the images.
      </Alert>
    );
  }
  return <ImagesForm product={product} images={images.data} />;
}

interface Uploading {
  kind: ImageKind;
  /** Files finished so far, of `total`. */
  done: number;
  total: number;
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
  const upload = useUploadImage(product.id);
  const remove = useRemoveImage(product.id);
  const save = useSaveImageEdits(product.id);
  const uid = useId();
  const coverInput = useRef<HTMLInputElement>(null);
  const galleryInput = useRef<HTMLInputElement>(null);
  /** Alt text as edited, by image id. */
  const [alt, setAlt] = useState<Record<string, string>>({});
  /** The gallery's ids as reordered here, or null when not moved. */
  const [order, setOrder] = useState<string[] | null>(null);
  /** Why the files of the last choice weren't added. */
  const [rejected, setRejected] = useState<string[]>([]);
  const [uploading, setUploading] = useState<Uploading | null>(null);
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
  const busy = uploading !== null || remove.isPending || save.isPending;
  const room = GALLERY_MAX - images.gallery.length;
  useLeaveWarning(dirty || uploading !== null);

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
    const reasons: string[] = [];
    let accepted = files.filter((file) => {
      const error = fileError(file);
      if (error) reasons.push(error);
      return !error;
    });
    if (kind === 'gallery' && accepted.length > room) {
      for (const file of accepted.slice(Math.max(room, 0))) {
        reasons.push(
          `${file.name}: the gallery is full (${GALLERY_MAX} images).`,
        );
      }
      accepted = accepted.slice(0, Math.max(room, 0));
    }
    // Copies: React keeps what it is given, and later failures add to the list.
    setRejected([...reasons]);

    // One at a time: the gallery's order is the order they were chosen in.
    let added = 0;
    for (const [index, file] of accepted.entries()) {
      setUploading({ kind, done: index, total: accepted.length });
      try {
        await upload.mutateAsync({ file, kind });
        added += 1;
      } catch (error) {
        // A 400 or 422 names the file's error; its detail is generic.
        const reason =
          error instanceof ApiError
            ? (error.fieldError('file') ?? error.message)
            : 'It couldn’t be uploaded.';
        reasons.push(`${file.name}: ${reason}`);
        setRejected([...reasons]);
      }
    }
    setUploading(null);
    if (added > 0) {
      toast.success(
        kind === 'cover'
          ? 'Cover image saved.'
          : added === 1
            ? 'Image added.'
            : `${added} images added.`,
      );
    }
  };

  const onPick =
    (kind: ImageKind) => (event: ChangeEvent<HTMLInputElement>) => {
      const files = Array.from(event.target.files ?? []);
      // Cleared, so choosing the same file again still counts as a change.
      event.target.value = '';
      void choose(kind, files);
    };

  const removeImage = (image: ProductImage, what: string, then: string) => {
    remove.mutate(image.id, {
      onSuccess: () => {
        setAlt((edits) => {
          const rest = { ...edits };
          delete rest[image.id];
          return rest;
        });
        setAnnouncement(`${what} removed.`);
        toast.success(`${what} removed.`);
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
      'Image',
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
    setAnnouncement(`Moved image to position ${target + 1} of ${next.length}.`);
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
          toast.success('Changes saved.');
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
      <input
        ref={coverInput}
        type="file"
        accept={ACCEPTED.join(',')}
        hidden
        onChange={onPick('cover')}
      />
      <input
        ref={galleryInput}
        type="file"
        accept={ACCEPTED.join(',')}
        multiple
        hidden
        onChange={onPick('gallery')}
      />

      {rejected.length > 0 && (
        <Alert severity="error" onClose={() => setRejected([])}>
          <Stack sx={{ gap: 0.5 }}>
            <strong>
              {rejected.length === 1
                ? '1 file wasn’t added'
                : `${rejected.length} files weren’t added`}
            </strong>
            {rejected.map((reason, index) => (
              <span key={index}>{reason}</span>
            ))}
          </Stack>
        </Alert>
      )}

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
              No cover image yet
            </Typography>
            <Typography sx={{ fontSize: 13, color: 'inherit' }}>
              Needed to publish
            </Typography>
          </Box>
        )}
        <Stack sx={{ flex: '1 1 220px', minWidth: 0, gap: 3 }}>
          <Stack sx={{ gap: 1 }}>
            <Typography id={ids.coverTitle} variant="h3" component="h2">
              <NeededToPublish>Cover image</NeededToPublish>
            </Typography>
            <Typography sx={HINT}>
              Shown in the passport header and the product list. JPEG, PNG or
              WebP up to 5 MB.
            </Typography>
          </Stack>
          {cover && (
            <>
              <FormField id={ids.coverAlt} label="Alt text">
                <OutlinedInput
                  id={ids.coverAlt}
                  value={altOf(cover)}
                  onChange={(event) =>
                    setAlt((edits) => ({
                      ...edits,
                      [cover.id]: event.target.value,
                    }))
                  }
                  placeholder="What the picture shows"
                  inputProps={{ maxLength: ALT_MAX }}
                />
              </FormField>
              <Typography
                sx={{ ...HINT, fontSize: 12, overflowWrap: 'anywhere' }}
              >
                {cover.file.name} · {formatFileSize(cover.file.sizeBytes)}
              </Typography>
            </>
          )}
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2, mt: 'auto' }}>
            <Button
              id={ids.coverChoose}
              variant="outlined"
              color="inherit"
              disabled={busy}
              onClick={() => coverInput.current?.click()}
            >
              {uploading?.kind === 'cover'
                ? 'Uploading…'
                : cover
                  ? 'Replace'
                  : 'Choose image'}
            </Button>
            {cover && (
              <Button
                variant="outlined"
                color="error"
                aria-label="Remove cover image"
                disabled={busy}
                onClick={() =>
                  removeImage(cover, 'Cover image', ids.coverChoose)
                }
                sx={{ borderColor: 'dpp.dangerBorder' }}
              >
                Remove
              </Button>
            )}
          </Box>
        </Stack>
      </Card>

      <Card
        component="section"
        aria-labelledby={ids.galleryTitle}
        sx={{ p: 6, display: 'flex', flexDirection: 'column', gap: 4 }}
      >
        <Box
          sx={{
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 3,
          }}
        >
          <Stack sx={{ gap: 1 }}>
            <Typography id={ids.galleryTitle} variant="h3" component="h2">
              Gallery
            </Typography>
            <Typography sx={HINT}>
              Optional. JPEG, PNG or WebP up to 5 MB each.
            </Typography>
          </Stack>
          <Button
            id={ids.galleryChoose}
            variant="outlined"
            color="inherit"
            startIcon={<AddOutlined />}
            disabled={busy || room <= 0}
            onClick={() => galleryInput.current?.click()}
          >
            {uploading?.kind === 'gallery'
              ? `Uploading ${uploading.done + 1} of ${uploading.total}…`
              : 'Choose images'}
          </Button>
        </Box>

        {gallery.length > 0 ? (
          <Box
            component="ol"
            sx={{
              listStyle: 'none',
              m: 0,
              p: 0,
              display: 'grid',
              // Two across on phones: one column of squares runs very long.
              gridTemplateColumns: {
                xs: 'repeat(2, minmax(0, 1fr))',
                sm: 'repeat(auto-fill, minmax(170px, 1fr))',
              },
              gap: 3,
            }}
          >
            {gallery.map((image, index) => {
              const altId = ids.card(image.id, 'alt');
              const position = index + 1;
              return (
                <Card
                  key={image.id}
                  component="li"
                  variant="outlined"
                  sx={{
                    overflow: 'hidden',
                    display: 'flex',
                    flexDirection: 'column',
                  }}
                >
                  <Box
                    component="img"
                    src={fileSrc(image.file.url)}
                    alt={altOf(image)}
                    sx={{
                      width: '100%',
                      aspectRatio: '1 / 1',
                      objectFit: 'cover',
                      bgcolor: 'dpp.neutral',
                      display: 'block',
                    }}
                  />
                  <Stack sx={{ p: 2.5, gap: 2 }}>
                    <Box
                      component="label"
                      htmlFor={altId}
                      sx={{ fontSize: 12, color: 'text.secondary' }}
                    >
                      Alt text
                      <Box component="span" sx={visuallyHidden}>
                        {` for image ${position}`}
                      </Box>
                    </Box>
                    <OutlinedInput
                      id={altId}
                      size="small"
                      value={altOf(image)}
                      onChange={(event) =>
                        setAlt((edits) => ({
                          ...edits,
                          [image.id]: event.target.value,
                        }))
                      }
                      inputProps={{ maxLength: ALT_MAX }}
                      sx={{ fontSize: 13 }}
                    />
                    <Box
                      sx={{
                        display: 'flex',
                        justifyContent: 'flex-end',
                        gap: 0.5,
                      }}
                    >
                      <IconButton
                        id={ids.card(image.id, 'up')}
                        size="small"
                        aria-label={`Move image ${position} up`}
                        disabled={index === 0}
                        onClick={() => move(index, -1)}
                      >
                        <KeyboardArrowUpOutlined fontSize="small" />
                      </IconButton>
                      <IconButton
                        id={ids.card(image.id, 'down')}
                        size="small"
                        aria-label={`Move image ${position} down`}
                        disabled={index === gallery.length - 1}
                        onClick={() => move(index, 1)}
                      >
                        <KeyboardArrowDownOutlined fontSize="small" />
                      </IconButton>
                      <IconButton
                        id={ids.card(image.id, 'remove')}
                        size="small"
                        aria-label={`Remove image ${position}`}
                        disabled={busy}
                        onClick={() => removeFromGallery(index)}
                        sx={{ color: 'error.main' }}
                      >
                        <CloseOutlined fontSize="small" />
                      </IconButton>
                    </Box>
                  </Stack>
                </Card>
              );
            })}
          </Box>
        ) : (
          <Typography sx={{ fontSize: 14, color: 'text.secondary' }}>
            No gallery images yet.
          </Typography>
        )}
        {room <= 0 && (
          <Typography sx={HINT}>
            The gallery is full ({GALLERY_MAX} images). Remove one to add
            another.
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
        <Typography sx={HINT}>
          Uploads and removals are saved at once.
        </Typography>
        <Box
          sx={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            gap: 3,
          }}
        >
          {product.status === 'PUBLISHED' && (
            <Typography sx={HINT}>
              Saved changes go live when you publish again.
            </Typography>
          )}
          <Button
            type="submit"
            color="inverse"
            loading={save.isPending}
            disabled={!dirty || uploading !== null}
          >
            Save changes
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

/** Why a chosen file can't be uploaded, in the design's words, or null. */
function fileError(file: File): string | null {
  if (file.type === 'image/svg+xml' || /\.svg$/i.test(file.name)) {
    return `${file.name}: SVG isn’t accepted.`;
  }
  const accepted =
    ACCEPTED.includes(file.type) ||
    (file.type === '' && /\.(jpe?g|png|webp)$/i.test(file.name));
  if (!accepted) {
    return `${file.name}: only JPEG, PNG or WebP images are accepted.`;
  }
  if (file.size > MAX_BYTES) {
    return `${file.name} is ${formatFileSize(file.size)}; images can be up to 5 MB.`;
  }
  return null;
}
