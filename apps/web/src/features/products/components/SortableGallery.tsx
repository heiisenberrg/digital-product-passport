'use client';

import {
  type Announcements,
  closestCenter,
  DndContext,
  type DragEndEvent,
  type DragOverEvent,
  DragOverlay,
  type DragStartEvent,
  KeyboardSensor,
  MouseSensor,
  TouchSensor,
  type UniqueIdentifier,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import {
  arrayMove,
  rectSortingStrategy,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import CloseOutlined from '@mui/icons-material/CloseOutlined';
import KeyboardArrowDownOutlined from '@mui/icons-material/KeyboardArrowDownOutlined';
import KeyboardArrowUpOutlined from '@mui/icons-material/KeyboardArrowUpOutlined';
import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import IconButton from '@mui/material/IconButton';
import OutlinedInput from '@mui/material/OutlinedInput';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { type ReactNode, useState } from 'react';
import { visuallyHidden } from '@/components/a11y/visuallyHidden';
import { fileSrc, type ProductImage } from '../api';

const ALT_MAX = 200;

export interface SortableGalleryProps {
  /** The gallery in its current order. */
  images: ProductImage[];
  altOf: (image: ProductImage) => string;
  onAltChange: (imageId: string, text: string) => void;
  /** A new order from dragging, as image ids. */
  onReorder: (ids: string[]) => void;
  onMove: (index: number, direction: -1 | 1) => void;
  onRemove: (index: number) => void;
  busy: boolean;
  /** Each control's id, so the form can move focus to it. */
  controlId: (
    imageId: string,
    part: 'alt' | 'up' | 'down' | 'remove',
  ) => string;
}

/**
 * The gallery as cards that can be dragged into a new order: by mouse, by
 * touch (press and hold), or by keyboard (Space on a picture, the arrow keys,
 * Space again). Move up and Move down do the same one step at a time.
 */
export function SortableGallery({
  images,
  altOf,
  onAltChange,
  onReorder,
  onMove,
  onRemove,
  busy,
  controlId,
}: SortableGalleryProps) {
  const sensors = useSensors(
    // A few pixels first, so a click on the picture stays a click.
    useSensor(MouseSensor, { activationConstraint: { distance: 4 } }),
    // Press and hold, so a swipe still scrolls the page.
    useSensor(TouchSensor, {
      activationConstraint: { delay: 200, tolerance: 6 },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  );
  const [activeId, setActiveId] = useState<UniqueIdentifier | null>(null);
  const [overId, setOverId] = useState<UniqueIdentifier | null>(null);

  const ids = images.map((image) => image.id);
  const positionOf = (id: UniqueIdentifier | null | undefined) =>
    id == null ? 0 : ids.indexOf(String(id)) + 1;
  const nameOf = (id: UniqueIdentifier) => {
    const index = ids.indexOf(String(id));
    const image = images[index];
    return (image && altOf(image).trim()) || `Image ${index + 1}`;
  };
  const active = images.find((image) => image.id === activeId) ?? null;

  // The design's words, read out while a picture moves.
  const announcements: Announcements = {
    onDragStart: ({ active }) =>
      `${nameOf(active.id)} picked up. Drop it at position ${positionOf(active.id)}, or press Esc to cancel.`,
    onDragOver: ({ active, over }) =>
      over
        ? `${nameOf(active.id)} is over position ${positionOf(over.id)}.`
        : `${nameOf(active.id)} is no longer over a position.`,
    onDragEnd: ({ active, over }) =>
      over
        ? `${nameOf(active.id)} dropped at position ${positionOf(over.id)}. Save changes to keep the new order.`
        : `${nameOf(active.id)} dropped.`,
    onDragCancel: ({ active }) =>
      `Moving ${nameOf(active.id)} was cancelled. It stays at position ${positionOf(active.id)}.`,
  };

  const end = () => {
    setActiveId(null);
    setOverId(null);
  };
  const onDragStart = ({ active }: DragStartEvent) => {
    setActiveId(active.id);
    setOverId(active.id);
  };
  const onDragOver = ({ over }: DragOverEvent) => setOverId(over?.id ?? null);
  const onDragEnd = ({ active, over }: DragEndEvent) => {
    end();
    if (!over || over.id === active.id) return;
    onReorder(
      arrayMove(
        ids,
        ids.indexOf(String(active.id)),
        ids.indexOf(String(over.id)),
      ),
    );
  };

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragStart={onDragStart}
      onDragOver={onDragOver}
      onDragEnd={onDragEnd}
      onDragCancel={end}
      accessibility={{
        announcements,
        screenReaderInstructions: {
          draggable:
            'To move a picture, press Space or Enter, then the arrow keys. Press Space or Enter again to drop it, or Esc to cancel.',
        },
      }}
    >
      <SortableContext items={ids} strategy={rectSortingStrategy}>
        <Box
          component="ol"
          aria-label="Gallery order"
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
          {images.map((image, index) => (
            <SortableCard
              key={image.id}
              image={image}
              disabled={busy}
              dropHere={
                activeId === image.id
                  ? `Drop here · position ${positionOf(overId)}`
                  : null
              }
            >
              {(handle) => (
                <GalleryCard
                  image={image}
                  position={index + 1}
                  alt={altOf(image)}
                  handle={handle}
                  controls={
                    <CardControls
                      image={image}
                      index={index}
                      count={images.length}
                      alt={altOf(image)}
                      onAltChange={onAltChange}
                      onMove={onMove}
                      onRemove={onRemove}
                      busy={busy}
                      controlId={controlId}
                    />
                  }
                />
              )}
            </SortableCard>
          ))}
        </Box>
      </SortableContext>
      <DragOverlay>
        {active && (
          <GalleryCard
            image={active}
            position={positionOf(active.id)}
            alt={altOf(active)}
            lifted
            controls={
              <Typography
                sx={{
                  fontSize: 13,
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                {altOf(active) || 'No alt text'}
              </Typography>
            }
          />
        )}
      </DragOverlay>
      {active && (
        // dnd-kit reads the same words out; this is for the eyes.
        <Typography aria-hidden sx={{ fontSize: 13, color: 'text.secondary' }}>
          {nameOf(active.id)} picked up. Drop it at position{' '}
          {positionOf(overId)}, or press Esc to cancel.
        </Typography>
      )}
    </DndContext>
  );
}

/** What makes a card's picture the handle that picks it up. */
type Handle = Pick<
  ReturnType<typeof useSortable>,
  'attributes' | 'listeners' | 'setActivatorNodeRef'
>;

function SortableCard({
  image,
  disabled,
  dropHere,
  children,
}: {
  image: ProductImage;
  disabled: boolean;
  /** "Drop here · position 4" while this card is the one being moved. */
  dropHere: string | null;
  children: (handle: Handle) => ReactNode;
}) {
  const sortable = useSortable({ id: image.id, disabled });
  const { setNodeRef, transform, transition, isDragging } = sortable;
  return (
    <Box
      component="li"
      ref={setNodeRef}
      sx={{
        position: 'relative',
        transform: CSS.Translate.toString(transform),
        transition,
        borderRadius: '12px',
        ...(isDragging && {
          outline: '2px dashed',
          outlineColor: 'primary.main',
          outlineOffset: '-2px',
          bgcolor: 'dpp.blueTint',
        }),
      }}
    >
      {/* Kept in place (invisible) so the slot keeps its size. */}
      <Box sx={{ visibility: isDragging ? 'hidden' : 'visible' }}>
        {children(sortable)}
      </Box>
      {isDragging && dropHere && (
        <Typography
          aria-hidden
          sx={{
            position: 'absolute',
            left: 0,
            right: 0,
            bottom: 14,
            textAlign: 'center',
            fontSize: 13,
            fontWeight: 600,
            color: 'dpp.blueTintText',
          }}
        >
          {dropHere}
        </Typography>
      )}
    </Box>
  );
}

function GalleryCard({
  image,
  position,
  alt,
  handle,
  controls,
  lifted = false,
}: {
  image: ProductImage;
  position: number;
  alt: string;
  handle?: Handle;
  controls: ReactNode;
  /** The copy that follows the pointer while dragging. */
  lifted?: boolean;
}) {
  return (
    <Card
      variant="outlined"
      sx={{
        overflow: 'hidden',
        display: 'flex',
        flexDirection: 'column',
        ...(lifted && {
          transform: 'rotate(-2deg)',
          border: '2px solid',
          borderColor: 'primary.main',
          boxShadow: '0 12px 32px rgba(9, 7, 9, 0.18)',
          cursor: 'grabbing',
        }),
      }}
    >
      <Box
        ref={handle?.setActivatorNodeRef}
        {...handle?.attributes}
        {...handle?.listeners}
        aria-label={`Picture ${position}${alt.trim() ? `: ${alt.trim()}` : ''}`}
        sx={{
          display: 'block',
          cursor: handle ? 'grab' : undefined,
          // Room for the focus ring inside the card's clipped corners.
          '&:focus-visible': { outlineOffset: '-3px' },
        }}
      >
        <Box
          component="img"
          src={fileSrc(image.file.url)}
          alt=""
          draggable={false}
          sx={{
            width: '100%',
            aspectRatio: '1 / 1',
            objectFit: 'cover',
            bgcolor: 'dpp.neutral',
            display: 'block',
          }}
        />
      </Box>
      <Stack sx={{ p: 2.5, gap: 2 }}>{controls}</Stack>
    </Card>
  );
}

function CardControls({
  image,
  index,
  count,
  alt,
  onAltChange,
  onMove,
  onRemove,
  busy,
  controlId,
}: {
  image: ProductImage;
  index: number;
  count: number;
  alt: string;
  onAltChange: SortableGalleryProps['onAltChange'];
  onMove: SortableGalleryProps['onMove'];
  onRemove: SortableGalleryProps['onRemove'];
  busy: boolean;
  controlId: SortableGalleryProps['controlId'];
}) {
  const position = index + 1;
  const altId = controlId(image.id, 'alt');
  return (
    <>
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
        value={alt}
        onChange={(event) => onAltChange(image.id, event.target.value)}
        inputProps={{ maxLength: ALT_MAX }}
        sx={{ fontSize: 13 }}
      />
      <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 0.5 }}>
        <IconButton
          id={controlId(image.id, 'up')}
          size="small"
          aria-label={`Move image ${position} up`}
          disabled={index === 0}
          onClick={() => onMove(index, -1)}
        >
          <KeyboardArrowUpOutlined fontSize="small" />
        </IconButton>
        <IconButton
          id={controlId(image.id, 'down')}
          size="small"
          aria-label={`Move image ${position} down`}
          disabled={index === count - 1}
          onClick={() => onMove(index, 1)}
        >
          <KeyboardArrowDownOutlined fontSize="small" />
        </IconButton>
        <IconButton
          id={controlId(image.id, 'remove')}
          size="small"
          aria-label={`Remove image ${position}`}
          disabled={busy}
          onClick={() => onRemove(index)}
          sx={{ color: 'error.main' }}
        >
          <CloseOutlined fontSize="small" />
        </IconButton>
      </Box>
    </>
  );
}
