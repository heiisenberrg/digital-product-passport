import Box from '@mui/material/Box';
import { Fragment } from 'react';
import { highlightParts } from '@/lib/search/highlight';

/** The text, with what the search found marked. */
export function Highlight({
  text,
  query,
}: {
  text: string;
  query: string | undefined;
}) {
  if (!query) return text;
  return highlightParts(text, query).map((part, index) =>
    part.match ? (
      <Box
        component="mark"
        key={index}
        sx={{
          bgcolor: 'dpp.draftBg',
          color: 'inherit',
          borderRadius: '3px',
          px: '1px',
        }}
      >
        {part.text}
      </Box>
    ) : (
      <Fragment key={index}>{part.text}</Fragment>
    ),
  );
}
