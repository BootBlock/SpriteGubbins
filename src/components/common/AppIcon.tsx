interface AppIconProps {
  /** The rendered size and any motion, as utilities. The icon is a finished tile, so it takes no frame. */
  readonly className: string;
}

/**
 * The app's own icon, wherever the interface shows it.
 *
 * Decoration beside the app's name in every place it appears, so it carries no text alternative of
 * its own: a name here would be read out twice. The 192-pixel file is the one the manifest already
 * names, so showing it costs a reader no further download.
 */
export function AppIcon({ className }: AppIconProps) {
  return <img src={`${import.meta.env.BASE_URL}icon-192.png`} alt="" className={`shrink-0 ${className}`} />;
}
