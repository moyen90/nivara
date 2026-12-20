export function formatPoisha(amount: string): string {
  const poisha = BigInt(amount);
  const taka = poisha / 100n;
  const paisa = poisha % 100n;
  const formattedTaka = taka.toLocaleString('en-BD');
  return paisa === 0n
    ? `৳${formattedTaka}`
    : `৳${formattedTaka}.${paisa.toString().padStart(2, '0')}`;
}
