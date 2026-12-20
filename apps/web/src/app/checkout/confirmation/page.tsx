import { CheckoutConfirmation } from '@/components/checkout-confirmation';

export default async function CheckoutConfirmationPage({
  searchParams,
}: {
  searchParams: Promise<{ orderNumber?: string; result?: string }>;
}) {
  const params = await searchParams;
  return (
    <CheckoutConfirmation
      orderNumber={params.orderNumber ?? ''}
      result={params.result ?? ''}
    />
  );
}
