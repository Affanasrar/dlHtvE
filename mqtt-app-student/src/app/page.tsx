'use client';

import * as React from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { Lightbulb, Fan, AirVent, Activity, Power } from 'lucide-react';

type Device = {
	id: string;
	name: string;
	icon: React.ReactNode;
};

const DEVICES: Device[] = [
	{ id: 'lamp1', name: 'Lamp 1', icon: <Lightbulb className="h-5 w-5" /> },
	{ id: 'fan1', name: 'Fan 1', icon: <Fan className="h-5 w-5" /> },
	{ id: 'ac1', name: 'AC 1', icon: <AirVent className="h-5 w-5" /> },
	{ id: 'plug1', name: 'Plug 1', icon: <Power className="h-5 w-5" /> },
];

type StatusMap = Record<string, boolean>;

export default function HomePage() {
	const [statuses, setStatuses] = React.useState<StatusMap>({});
	const [loading, setLoading] = React.useState<boolean>(true);

	React.useEffect(() => {
		let mounted = true;

		async function fetchStatus() {
			try {
				const res = await fetch('/api/mqtt/status', { cache: 'no-store' });
				const data = await res.json();
				if (mounted && data?.statuses) {
					setStatuses(data.statuses as StatusMap);
				}
			} catch {}
			finally {
				if (mounted) setLoading(false);
			}
		}

		fetchStatus();
		const id = setInterval(fetchStatus, 2000);
		return () => {
			mounted = false;
			clearInterval(id);
		};
	}, []);

	async function toggle(deviceId: string, nextOn: boolean) {
		setStatuses((prev) => ({ ...prev, [deviceId]: nextOn }));
		try {
			const res = await fetch('/api/mqtt/toggle', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ deviceId, on: nextOn }),
			});
			if (!res.ok) throw new Error(await res.text());
		} catch {
			setStatuses((prev) => ({ ...prev, [deviceId]: !nextOn }));
		}
	}

	return (
		<div className="min-h-dvh bg-gradient-to-b from-background to-muted/30 text-foreground">
			<header className="sticky top-0 z-10 border-b bg-background/80 backdrop-blur">
				<div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
					<div className="flex items-center gap-2">
						<Activity className="h-5 w-5 text-primary" />
						<span className="text-base font-semibold">IoT Control Panel</span>
					</div>
					<Badge variant="outline">AWS IoT MQTT</Badge>
				</div>
			</header>

			<main className="mx-auto max-w-6xl px-6 py-8">
				<div className="mb-6 flex items-center justify-between">
					<div>
						<h1 className="text-2xl font-semibold tracking-tight">Devices</h1>
						<p className="text-sm text-muted-foreground">
							Toggle devices on/off and monitor their status in real time.
						</p>
					</div>
				</div>

				<Separator className="mb-6" />

				<div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
					{DEVICES.map((d) => {
						const isOn = !!statuses[d.id];
						return (
							<Card key={d.id} className="transition hover:shadow-md">
								<CardHeader className="pb-2">
									<div className="flex items-center justify-between">
										<div className="flex items-center gap-2">
											<span className={"flex h-8 w-8 items-center justify-center rounded-full bg-primary/10 text-primary"}>
												{d.icon}
											</span>
											<div>
												<CardTitle className="text-base">{d.name}</CardTitle>
												<CardDescription className="mt-0.5">ID: {d.id}</CardDescription>
											</div>
										</div>
										<Badge variant={isOn ? 'success' : 'secondary'}>
											{isOn ? 'ON' : 'OFF'}
										</Badge>
									</div>
								</CardHeader>
								<CardContent className="space-y-4">
									<div className="flex items-center justify-between">
										<span className="text-sm text-muted-foreground">Power</span>
										<Switch
											checked={isOn}
											onClick={() => toggle(d.id, !isOn)}
											aria-label={`Toggle ${d.name}`}
										/>
									</div>
								</CardContent>
								<CardFooter className="justify-end gap-2">
									<Button variant="secondary" onClick={() => toggle(d.id, true)} disabled={isOn}>
										Turn ON
									</Button>
									<Button variant="secondary" onClick={() => toggle(d.id, false)} disabled={!isOn}>
										Turn OFF
									</Button>
								</CardFooter>
							</Card>
						);
					})}
				</div>

				{loading ? (
					<p className="mt-6 text-sm text-muted-foreground">Loading device statuses…</p>
				) : (
					<p className="mt-6 text-xs text-muted-foreground">
						Status updates reflect messages on …/status or …/state topics.
					</p>
				)}
			</main>

			<footer className="mt-6 border-t bg-background/60">
				<div className="mx-auto max-w-6xl px-6 py-4 text-xs text-muted-foreground">
					© {new Date().getFullYear()} IoT Demo
				</div>
			</footer>
		</div>
	);
}