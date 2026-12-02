/** Ícone de coroa (indicador de líder do quadro). */
export function Crown({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden>
      <path d="M2.5 7.5l4.6 4.2L12 4.4l4.9 7.3 4.6-4.2L19.8 19H4.2L2.5 7.5zM2 19.8h20v2H2v-2z" />
    </svg>
  );
}
