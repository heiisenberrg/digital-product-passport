import AddOutlined from '@mui/icons-material/AddOutlined';
import Button from '@mui/material/Button';
import NextLink from 'next/link';

/** To the New product page: "New product", or "Create your first product" in an empty state. */
export function NewProductButton({ label }: { label: string }) {
  return (
    <Button
      component={NextLink}
      href="/products/new"
      startIcon={<AddOutlined />}
    >
      {label}
    </Button>
  );
}
