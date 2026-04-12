export default function Spinner({ className = "" }: { className?: string }) {
  return (
    <div
      className={`inline-block h-6 w-6 animate-spin rounded-full border-[3px] border-current border-t-transparent ${className}`}
      role="status"
      aria-label="Chargement"
    />
  );
}
