import { NextResponse } from 'next/server';
import { getClient, getStatuses } from '@/lib/mqttClient';

// GET returns a map of deviceId -> boolean
export async function GET() {
	try {
		// Ensure the client is initialized and subscribed
		getClient();
		return NextResponse.json({ statuses: getStatuses() });
	} catch (e: any) {
		console.error('Status error:', e);
		return NextResponse.json({ error: e?.message || 'Internal error' }, { status: 500 });
	}
}