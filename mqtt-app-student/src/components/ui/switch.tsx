import * as React from 'react';

import { cn } from '@/lib/utils';

export interface SwitchProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
	checked?: boolean;
}

export const Switch = React.forwardRef<HTMLButtonElement, SwitchProps>(
	({ className, checked = false, disabled, ...props }, ref) => {
		return (
			<button
				type="button"
				ref={ref}
				aria-pressed={checked}
				aria-label="Toggle"
				disabled={disabled}
				className={cn(
					'inline-flex h-6 w-11 items-center rounded-full transition-colors',
					checked ? 'bg-primary' : 'bg-muted',
					disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer',
					className
				)}
				{...props}
			>
				<span
					className={cn(
						'block h-5 w-5 rounded-full bg-background shadow transition-transform',
						checked ? 'translate-x-5' : 'translate-x-1'
					)}
				/>
			</button>
		);
	}
);

Switch.displayName = 'Switch';


