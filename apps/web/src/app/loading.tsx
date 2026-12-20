import { Skeleton, SkeletonStatus } from '@/components/skeleton';

export default function Loading() {
  return (
    <main
      aria-busy="true"
      className="mx-auto min-h-[70vh] max-w-7xl px-6 py-12 sm:px-10 sm:py-16"
    >
      <SkeletonStatus label="Loading page" />
      <div className="border-b border-stone-300 pb-6">
        <Skeleton className="h-3 w-24" />
        <Skeleton className="mt-4 h-10 w-56 sm:h-12 sm:w-72" />
        <Skeleton className="mt-3 h-4 w-40" />
      </div>
      <div className="mt-8 grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }, (_, index) => (
          <div className="space-y-3" key={index}>
            <Skeleton className="aspect-[4/5] w-full" />
            <Skeleton className="h-4 w-3/4" />
            <Skeleton className="h-4 w-1/3" />
          </div>
        ))}
      </div>
    </main>
  );
}
