import { useStatus } from '@/context/status';

const link = 'text-[--brand] hover:underline';

/** Whose work this is and where its source is, which the licence asks for. */
export function Credits() {
  const { status } = useStatus();
  return (
    <div className="space-y-1 text-sm text-[--muted]">
      <p>
        Paladin {status?.tag || 'Unknown'}, a modified version of AIOStreams. ©{' '}
        {new Date().getFullYear()} Viren070.{' '}
        <a
          href="https://github.com/Mindert123/Paladin"
          target="_blank"
          rel="noopener noreferrer"
          className={link}
        >
          Source code
        </a>
      </p>
      <p>
        Parts of this interface come from{' '}
        <a
          href="https://seanime.rahim.app/"
          target="_blank"
          rel="noopener noreferrer"
          className={link}
        >
          Seanime
        </a>
      </p>
    </div>
  );
}
