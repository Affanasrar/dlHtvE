import { NextResponse } from 'next/server';
import { publishToggle } from '@/lib/mqttClient';

export async function POST(request: Request) {
	try {
		const { deviceId, on } = await request.json();

		if (typeof deviceId !== 'string' || deviceId.trim() === '') {
			return NextResponse.json({ error: 'deviceId is required' }, { status: 400 });
		}
		if (typeof on !== 'boolean') {
			return NextResponse.json({ error: 'on must be boolean' }, { status: 400 });
		}

		await publishToggle(deviceId, on);
		return NextResponse.json({ ok: true });
	} catch (e: any) {
		console.error('Toggle error:', e);
		return NextResponse.json({ error: e?.message || 'Internal error' }, { status: 500 });
	}
}