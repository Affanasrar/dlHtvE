import * as React from 'react';

import { cn } from '@/lib/utils';

export interface BadgeProps extends React.HTMLAttributes<HTMLDivElement> {
	variant?: 'default' | 'secondary' | 'success' | 'destructive' | 'outline';
}

export const Badge = React.forwardRef<HTMLDivElement, BadgeProps>(
	({ className, variant = 'default', ...props }, ref) => {
		const variants: Record<Required<BadgeProps>['variant'], string> = {
			default: 'bg-primary text-primary-foreground',
			secondary: 'bg-secondary text-secondary-foreground',
			success: 'bg-green-500 text-white',
			destructive: 'bg-destructive text-destructive-foreground',
			outline: 'border border-input text-foreground',
		};
		return (
			<div
				ref={ref}
				className={cn(
					'inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium',
					variants[variant],
					className
				)}
				{...props}
			/>
		);
	}
);

Badge.displayName = 'Badge';


