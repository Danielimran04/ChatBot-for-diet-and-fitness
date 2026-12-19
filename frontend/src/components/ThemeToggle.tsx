import { useTheme } from '../lib/theme';
import { Icon } from './Icon';

/** The sun / moon button. Used on the auth pages and in the chat sidebar. */
export function ThemeToggle({ className = 'iconbtn' }: { className?: string }) {
  const { dark, toggle } = useTheme();
  return (
    <button type="button" className={className} aria-label={dark ? 'Switch to light theme' : 'Switch to dark theme'} onClick={toggle}>
      <Icon name={dark ? 'sun' : 'moon'} size={18} />
    </button>
  );
}
