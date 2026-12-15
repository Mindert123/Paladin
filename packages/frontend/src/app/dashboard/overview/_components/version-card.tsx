import { BiPackage } from 'react-icons/bi';
import { formatDateTime, relativeTime } from '@aiostreams/ui/core/format';
import type { StatusResponse } from '@/context/status';
import { OverviewCard, Reading } from './overview-card';

export function VersionCard({ status }: { status: StatusResponse }) {
  const builtAt = Date.parse(status.buildTime);
  return (
    <OverviewCard icon={BiPackage} title="Version">
      <Reading
        label="Running"
        value={status.tag}
        hint={
          !Number.isNaN(builtAt) && (
            <span title={formatDateTime(status.buildTime)}>
              Built {relativeTime(builtAt)}
            </span>
          )
        }
      />
    </OverviewCard>
  );
}
