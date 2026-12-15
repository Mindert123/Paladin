import React from 'react';
import { Card } from '@aiostreams/ui/card';
import { cn } from '@aiostreams/ui/core/styling';
import type { IconType } from 'react-icons';

export function SettingsNavCard({ children }: { children: React.ReactNode }) {
  return <div className="pb-4">{children}</div>;
}

export function SettingsCard({
  title,
  description,
  children,
  className,
}: {
  title?: string;
  description?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <Card className={className}>
      {title && (
        <div className="border-b p-4">
          <h3 className="text-base font-medium text-white">{title}</h3>
          {description && (
            <p className="mt-0.5 text-sm text-[--muted]">{description}</p>
          )}
        </div>
      )}
      <div className="space-y-4 p-4">{children}</div>
    </Card>
  );
}

export function SettingsPageHeader({
  title,
  description,
  icon: Icon,
  size = 'lg',
}: {
  title: string;
  description: string;
  icon: IconType;
  /** `lg` is the tab page header; `md` is a slightly smaller in-card variant. */
  size?: 'md' | 'lg';
}) {
  const lg = size === 'lg';
  return (
    <div className="flex items-center gap-3">
      <div className="p-2 rounded-lg bg-[--subtle]">
        <Icon
          className={cn(
            'text-brand-600 dark:text-brand-400',
            lg ? 'text-2xl' : 'text-xl'
          )}
        />
      </div>
      <div>
        <h3 className={cn('font-semibold', lg ? 'text-xl' : 'text-lg')}>
          {title}
        </h3>
        <p className={cn('text-[--muted]', lg ? 'text-base' : 'text-sm')}>
          {description}
        </p>
      </div>
    </div>
  );
}
